'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import { HCAPTCHA_SITE_KEY } from '@/lib/form-config';
import { siteConfig } from '@/lib/site-config';
import { usePrivacyPreferences } from './PrivacyPreferences';

type CaptchaAPI = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    hcaptcha?: CaptchaAPI;
    mkCaptchaLoaded?: () => void;
  }
}

let loading: Promise<CaptchaAPI> | undefined;

function loadCaptcha(): Promise<CaptchaAPI> {
  if (window.hcaptcha) return Promise.resolve(window.hcaptcha);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      loading = undefined;
      delete window.mkCaptchaLoaded;
      reject(new Error('captcha unavailable'));
    };
    window.mkCaptchaLoaded = () => {
      clearTimeout(timer);
      if (!window.hcaptcha) {
        fail();
        return;
      }
      resolve(window.hcaptcha);
      delete window.mkCaptchaLoaded;
    };
    script.src = 'https://js.hcaptcha.com/1/api.js?render=explicit&recaptchacompat=off&onload=mkCaptchaLoaded';
    script.async = true;
    script.addEventListener('error', fail, { once: true });
    const timer = setTimeout(fail, 15000);
    document.head.append(script);
  });
  return loading;
}

export function CaptchaGate({
  onToken,
  resetKey,
  attention = false,
}: {
  onToken: (token: string) => void;
  resetKey: number;
  attention?: boolean;
}) {
  const { preferences, allow } = usePrivacyPreferences();
  const gateRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const callback = useRef(onToken);
  const currentResetKey = useRef(resetKey);

  useEffect(() => {
    callback.current = onToken;
  }, [onToken]);
  useEffect(() => {
    currentResetKey.current = resetKey;
  }, [resetKey]);

  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [verifiedForKey, setVerifiedForKey] = useState<number | null>(null);
  const verified = verifiedForKey === resetKey;

  useEffect(() => {
    if (visible) return;
    const gate = gateRef.current;
    if (!gate) return;

    const check = () => {
      const rect = gate.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.bottom >= -200 && rect.top <= window.innerHeight + 200) {
        setVisible(true);
      }
    };

    const intersection = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) check();
      },
      { rootMargin: '200px' },
    );
    const resize = new ResizeObserver(check);

    intersection.observe(gate);
    resize.observe(gate);
    queueMicrotask(check);

    return () => {
      intersection.disconnect();
      resize.disconnect();
    };
  }, [visible]);

  useEffect(() => {
    if (!attention || !gateRef.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gateRef.current.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  }, [attention]);

  useEffect(() => {
    if (!preferences.captcha || !visible || !widgetRef.current) return;
    const container = widgetRef.current;
    let disposed = false;

    loadCaptcha()
      .then(api => {
        if (disposed || !widgetRef.current) return;
        container.innerHTML = '';
        const size = (container.clientWidth || 320) >= 316 ? 'normal' : 'compact';
        widgetId.current = api.render(container, {
          sitekey: HCAPTCHA_SITE_KEY,
          size,
          hl: 'cs',
          theme: 'light',
          callback: (token: string) => {
            setError(false);
            setVerifiedForKey(currentResetKey.current);
            callback.current(token);
          },
          'expired-callback': () => {
            setVerifiedForKey(null);
            callback.current('');
          },
          'chalexpired-callback': () => {
            setVerifiedForKey(null);
            callback.current('');
          },
          'error-callback': () => {
            setVerifiedForKey(null);
            callback.current('');
            setError(true);
          },
        });
      })
      .catch(() => {
        if (!disposed) {
          setVerifiedForKey(null);
          callback.current('');
          setError(true);
        }
      });

    return () => {
      disposed = true;
      if (widgetId.current !== null) {
        try {
          window.hcaptcha?.remove(widgetId.current);
        } catch {
          /* Widget may already be torn down on unmount or StrictMode remount. */
        }
      }
      widgetId.current = null;
      callback.current('');
    };
  }, [preferences.captcha, visible, retry]);

  useEffect(() => {
    if (widgetId.current !== null) {
      try {
        window.hcaptcha?.reset(widgetId.current);
      } catch {
        /* Safe fallback if widget is no longer attached. */
      }
    }
    callback.current('');
  }, [resetKey]);

  return (
    <div ref={gateRef} className="captcha-gate" data-attention={attention ? 'true' : undefined}>
      {!preferences.captcha && (
        <div className="external-permission">
          <div className="external-permission-header">
            <ShieldCheck size={18} aria-hidden="true" />
            <strong>Ochrana proti spamu (hCaptcha)</strong>
          </div>
          <p>
            Pro odeslání přes web je potřeba ochrana hCaptcha. Načte se až po vašem povolení.{' '}
            <a href="https://www.hcaptcha.com/privacy" target="_blank" rel="noreferrer">
              Soukromí hCaptcha
            </a>
            .
          </p>
          <div className="external-permission-actions">
            <button
              type="button"
              className="captcha-allow-button"
              onClick={() => {
                setVisible(true);
                allow('captcha');
              }}
            >
              Povolit hCaptcha
            </button>
            <a className="captcha-email-fallback" href={`mailto:${siteConfig.email}`}>
              Raději e-mailem
            </a>
          </div>
        </div>
      )}
      <div ref={widgetRef} className="captcha-widget" hidden={!preferences.captcha} aria-label="Ověření proti spamu" />
      {preferences.captcha && verified && (
        <p className="captcha-verified" role="status">
          <Check size={15} aria-hidden="true" />
          <span>Ověření dokončeno. Můžete odeslat.</span>
        </p>
      )}
      {error && (
        <p className="captcha-error" role="alert">
          Ochranu se nepodařilo načíst.{' '}
          <button
            type="button"
            onClick={() => {
              setError(false);
              setRetry(value => value + 1);
            }}
          >
            Zkusit znovu
          </button>{' '}
          nebo <a href={`mailto:${siteConfig.email}`}>napsat e-mailem</a>.
        </p>
      )}
      <noscript>
        <p>
          Pro ověření a odeslání formuláře zapněte JavaScript, nebo{' '}
          <a href={`mailto:${siteConfig.email}`}>napište přímo e-mailem</a>.
        </p>
      </noscript>
    </div>
  );
}
