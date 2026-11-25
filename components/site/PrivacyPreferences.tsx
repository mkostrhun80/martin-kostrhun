'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { disableAnalytics } from '@/lib/analytics';
import {
  deniedPreferences,
  hasStoredPreferences,
  preferenceRecord,
  PRIVACY_KEY,
  readPreferences,
  type Preferences,
} from '@/lib/privacy-preferences';
import { AnalyticsTracker } from './AnalyticsTracker';

const Context = createContext<{ preferences: Preferences; allow: (service: keyof Preferences) => void; settings: () => void }>({
  preferences: deniedPreferences,
  allow: () => {},
  settings: () => {},
});

export function PrivacyPreferences({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(deniedPreferences);
  const [draft, setDraft] = useState<Preferences>(deniedPreferences);
  const [open, setOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [decided, setDecided] = useState(false);
  const [introReady, setIntroReady] = useState(false);

  useEffect(() => {
    const ready = () => setIntroReady(true);
    queueMicrotask(() => {
      try {
        const raw = localStorage.getItem(PRIVACY_KEY);
        setPreferences(readPreferences(raw));
        setDecided(hasStoredPreferences(raw));
      } catch {
        /* Consent remains in memory if storage is blocked. */
      }
      setHydrated(true);
      if (document.documentElement.dataset.homeIntro !== 'pending') {
        setIntroReady(true);
      }
    });
    const changed = (event: StorageEvent) => {
      if (event.key !== PRIVACY_KEY) return;
      if (readPreferences(event.oldValue).analytics && !readPreferences(event.newValue).analytics) {
        disableAnalytics();
      }
      location.reload();
    };
    addEventListener('storage', changed);
    addEventListener('home-intro-ready', ready);
    return () => {
      removeEventListener('storage', changed);
      removeEventListener('home-intro-ready', ready);
    };
  }, []);

  const save = (next: Preferences) => {
    try {
      localStorage.setItem(PRIVACY_KEY, preferenceRecord(next));
    } catch {
      /* This visit still respects the choice. */
    }
    const withdrewCaptcha = preferences.captcha && !next.captcha;
    const withdrewAnalytics = preferences.analytics && !next.analytics;
    if (withdrewAnalytics) disableAnalytics();
    setPreferences(next);
    setDecided(true);
    setOpen(false);
    // A downloaded third-party script cannot be un-executed. Reload without it on withdrawal.
    if (withdrewCaptcha || withdrewAnalytics) location.reload();
  };

  const settings = () => {
    setDraft({ ...preferences });
    setOpen(true);
  };

  return (
    <Context.Provider value={{ preferences, allow: service => save({ ...preferences, [service]: true }), settings }}>
      {children}
      <AnalyticsTracker />
      {hydrated && introReady && !decided && !open && (
        <aside className="cookie-banner" role="region" aria-label="Souhlas s cookies">
          <div className="cookie-banner-copy">
            <strong>Cookies a měření návštěvnosti</strong>
            <p>
              Používám pouze technické úložiště pro chod webu. S vaším souhlasem měřím návštěvnost a chování na stránce
              pro její zlepšování a ukládám předvolbu externích služeb.{' '}
              <Link href="/dokumenty/cookies" prefetch={false}>Zásady cookies</Link>.
            </p>
          </div>
          <div className="cookie-banner-actions">
            <button type="button" className="cookie-btn-primary" onClick={() => save({ analytics: true, calendar: true, captcha: true })}>
              Přijmout vše
            </button>
            <button type="button" className="cookie-btn-secondary" onClick={() => save({ ...deniedPreferences })}>
              Odmítnout vše
            </button>
            <button type="button" className="cookie-btn-tertiary" onClick={settings}>
              Nastavení
            </button>
          </div>
        </aside>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="privacy-dialog">
          <DialogTitle>Nastavení soukromí</DialogTitle>
          <DialogDescription>
            Web funguje i bez volitelných cookies a externích služeb. Můžete mi napsat přímo e-mailem, nebo níže povolit měření návštěvnosti a doplňkové služby.
          </DialogDescription>
          <label className="privacy-choice">
            <input
              type="checkbox"
              checked={draft.analytics}
              onChange={event => setDraft(value => ({ ...value, analytics: event.target.checked }))}
            />
            <span>
              <strong>Analytické cookies a chování na webu</strong>
              <small>Google Analytics měří návštěvnost. Microsoft Clarity pomáhá vyhodnotit kliknutí a posun stránky pomocí map a záznamů relací s maskovanými formuláři.</small>
            </span>
          </label>
          <label className="privacy-choice">
            <input
              type="checkbox"
              checked={draft.calendar}
              onChange={event => setDraft(value => ({ ...value, calendar: event.target.checked }))}
            />
            <span>
              <strong>Rezervace Cal.com</strong>
              <small>Načte externí kalendář po otevření rezervace; poskytovatel může ukládat údaje v prohlížeči.</small>
            </span>
          </label>
          <label className="privacy-choice">
            <input
              type="checkbox"
              checked={draft.captcha}
              onChange={event => setDraft(value => ({ ...value, captcha: event.target.checked }))}
            />
            <span>
              <strong>Ochrana formulářů hCaptcha</strong>
              <small>Ověří, že zprávu neposílá automat. Připojí prohlížeč ke službě hCaptcha a může používat její úložiště.</small>
            </span>
          </label>
          <p className="form-note">
            Volbu si pamatuji v tomto prohlížeči. Vypnutí již povolené analytiky nebo hCaptcha obnoví stránku; rozepsanou zprávu si předem zkopírujte.{' '}
            <Link href="/dokumenty/cookies" prefetch={false}>Cookies a úložiště</Link>.
          </p>
          <div className="privacy-actions">
            <button type="button" onClick={() => save({ analytics: true, calendar: true, captcha: true })}>
              Přijmout vše
            </button>
            <button type="button" onClick={() => save({ ...deniedPreferences })}>
              Odmítnout vše
            </button>
            <button type="button" onClick={() => save(draft)}>
              Uložit nastavení
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </Context.Provider>
  );
}
export const usePrivacyPreferences = () => useContext(Context);
export function PrivacySettingsButton() {
  const { settings } = usePrivacyPreferences();
  return (
    <button type="button" className="privacy-settings-link" onClick={settings}>
      Nastavení soukromí
    </button>
  );
}
