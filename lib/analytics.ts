'use client';

export type AnalyticsEventParams = Record<string, string | number | boolean>;
export type AnalyticsLogEntry = {
  name: string;
  params?: AnalyticsEventParams;
  at: number;
};

declare global {
  interface Window {
    [key: `ga-disable-${string}`]: boolean | undefined;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: IArguments[] };
    __mkAnalyticsLog?: AnalyticsLogEntry[];
  }
}

const rawGaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || '';
const rawClarityId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim() || '';

export const GA_MEASUREMENT_ID = /^G-[A-Z0-9]+$/i.test(rawGaId) ? rawGaId : null;
export const CLARITY_PROJECT_ID = /^[a-z0-9]+$/i.test(rawClarityId) ? rawClarityId : null;

let analyticsEnabled = false;
let gaConfigured = false;

function googleConsent(allowed: boolean) {
  return {
    analytics_storage: allowed ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  };
}

function clarityConsent(allowed: boolean) {
  window.clarity?.('consentv2', {
    analytics_Storage: allowed ? 'granted' : 'denied',
    ad_Storage: 'denied',
  });
}

function ensureGtag() {
  if (typeof window === 'undefined') return null;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params -- Match Google's command queue format.
      window.dataLayer?.push(arguments);
    };
  }
  return window.gtag;
}

function expireCookie(name: string) {
  if (typeof document === 'undefined' || typeof location === 'undefined') return;
  const hostParts = location.hostname.split('.');
  const domains = new Set<string>(['']);
  if (hostParts.length >= 2) {
    domains.add(location.hostname);
    for (let i = 1; i <= hostParts.length - 2; i++) {
      domains.add('.' + hostParts.slice(i).join('.'));
    }
    domains.add('.' + location.hostname);
  }
  const base = `${encodeURIComponent(name)}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; SameSite=Lax`;
  for (const domain of domains) {
    document.cookie = domain ? `${base}; Domain=${domain}` : base;
  }
}

function clearAnalyticsCookies() {
  if (typeof document === 'undefined') return;
  const names = new Set(['_ga', '_gid', '_gat', '_clck', '_clsk']);
  for (const part of document.cookie.split(';')) {
    const rawName = part.split('=')[0]?.trim();
    if (!rawName) continue;
    let decoded = rawName;
    try {
      decoded = decodeURIComponent(rawName);
    } catch { /* Keep raw name if malformed. */ }
    if (names.has(decoded) || decoded.startsWith('_ga_') || decoded.startsWith('_gat_')) {
      names.add(decoded);
    }
  }
  for (const name of names) {
    expireCookie(name);
  }
}

/** Enable first-party/vendor analytics only after explicit opt-in consent. */
export function enableAnalytics() {
  analyticsEnabled = true;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (GA_MEASUREMENT_ID) {
    window[`ga-disable-${GA_MEASUREMENT_ID}`] = false;
    const gtag = ensureGtag();
    if (gtag) {
      if (!gaConfigured) {
        gtag('consent', 'default', googleConsent(true));
        gtag('js', new Date());
        gtag('config', GA_MEASUREMENT_ID, {
          allow_google_signals: false,
          allow_ad_personalization_signals: false,
        });
        gaConfigured = true;
      } else {
        gtag('consent', 'update', googleConsent(true));
      }
    }
    if (!document.querySelector('script[data-mk-analytics="ga4"]')) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
      script.dataset.mkAnalytics = 'ga4';
      document.head.append(script);
    }
  }

  if (CLARITY_PROJECT_ID) {
    if (typeof window.clarity !== 'function') {
      const queueFn: NonNullable<Window['clarity']> = function clarity() {
        // eslint-disable-next-line prefer-rest-params -- Match the Clarity bootstrap queue format.
        (queueFn.q ??= []).push(arguments);
      };
      window.clarity = queueFn;
    }
    clarityConsent(true);
    if (!document.querySelector('script[data-mk-analytics="clarity"]')) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${encodeURIComponent(CLARITY_PROJECT_ID)}`;
      script.dataset.mkAnalytics = 'clarity';
      document.head.append(script);
    }
  }
}

/** Disable analytics tracking and clear analytics cookies on withdrawal. */
export function disableAnalytics() {
  analyticsEnabled = false;
  if (typeof window !== 'undefined') {
    if (GA_MEASUREMENT_ID) window[`ga-disable-${GA_MEASUREMENT_ID}`] = true;
    try {
      window.gtag?.('consent', 'update', googleConsent(false));
    } catch { /* Cookie deletion and reload still apply if the vendor fails. */ }
    try {
      clarityConsent(false);
    } catch { /* Cookie deletion and reload still apply if the vendor fails. */ }
    delete window.__mkAnalyticsLog;
  }
  clearAnalyticsCookies();
}

export function isAnalyticsEnabled() {
  return analyticsEnabled;
}

/** Emit a non-PII behavioral event only when analytics consent is active. */
export function trackEvent(name: string, params?: AnalyticsEventParams) {
  if (!analyticsEnabled || typeof window === 'undefined') return;
  const safeParams = params
    ? Object.fromEntries(
        Object.entries(params).filter(([, value]) =>
          typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean',
        ),
      )
    : undefined;
  try {
    window.gtag?.('event', name, safeParams);
  } catch { /* Never break UI interaction on third-party analytics error. */ }
  try {
    window.clarity?.('event', name);
  } catch { /* Never break UI interaction on third-party analytics error. */ }
  const log = (window.__mkAnalyticsLog = window.__mkAnalyticsLog || []);
  log.push({ name, ...(safeParams ? { params: safeParams } : {}), at: Date.now() });
  if (log.length > 100) log.splice(0, log.length - 100);
}
