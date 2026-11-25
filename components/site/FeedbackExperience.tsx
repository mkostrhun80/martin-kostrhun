'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Check, LoaderCircle, Star } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';
import {
  CONTACT_ACTION,
  deliverFeedback,
  emptyFeedbackDraft,
  FEEDBACK_CONSENT_TEXT,
  validateFeedback,
  type FeedbackDraft,
} from '@/lib/email-contact';
import { formsReady } from '@/lib/form-config';
import { siteConfig } from '@/lib/site-config';
import { CaptchaGate } from './CaptchaGate';
import { usePrivacyPreferences } from './PrivacyPreferences';

const ratingDescriptions: Record<number, string> = {
  1: '1 z 5 — nespokojenost',
  2: '2 z 5 — spíše slabší',
  3: '3 z 5 — v pořádku',
  4: '4 z 5 — velmi dobré',
  5: '5 z 5 — výborné',
};

function buildFeedbackMailto(draft: FeedbackDraft) {
  const subject = encodeURIComponent('Zpětná vazba — Martin Kostrhun');
  const lines = [
    `Jméno: ${draft.name.trim()}`,
    `E-mail: ${draft.email.trim()}`,
    `Hodnocení: ${draft.rating} z 5`,
    '',
    'Zkušenost:',
    draft.message.trim(),
    '',
    draft.consent
      ? `Souhlas se zveřejněním: ANO (jméno pro zveřejnění: ${draft.displayName.trim()})`
      : 'Souhlas se zveřejněním: NE (pouze soukromá zpětná vazba)',
  ];
  return `mailto:${siteConfig.email}?subject=${subject}&body=${encodeURIComponent(lines.join('\n'))}`;
}

export function FeedbackExperience() {
  const { preferences } = usePrivacyPreferences();
  const [draft, setDraft] = useState<FeedbackDraft>({ ...emptyFeedbackDraft });
  const [errors, setErrors] = useState<ReturnType<typeof validateFeedback>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState('');
  const [fallbackHref, setFallbackHref] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [reset, setReset] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [captchaAttention, setCaptchaAttention] = useState(false);
  const inFlight = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    queueMicrotask(() => setHydrated(true));
  }, []);

  const update = <K extends keyof FeedbackDraft>(key: K, value: FeedbackDraft[K]) => {
    setDraft(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined }));
    setNotice('');
    setSent(false);
    setFallbackHref(null);
    setCaptchaAttention(false);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;

    const issues = validateFeedback(draft);
    setErrors(issues);
    setNotice('');
    setSent(false);
    setFallbackHref(null);
    setCaptchaAttention(false);

    const first = Object.keys(issues)[0];
    if (first) {
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }

    if (!formsReady) {
      const mailto = buildFeedbackMailto(draft);
      setFallbackHref(mailto);
      setNotice('Přímé odeslání přes web není v náhledu aktivní — otevřel jsem předvyplněný e-mail, případně použijte odkaz níže.');
      trackEvent('feedback_form_submit', { status: 'mailto_fallback', rating: Number(draft.rating) });
      const link = document.createElement('a');
      link.href = mailto;
      link.click();
      return;
    }

    if (draft.website) {
      setNotice('Zpětnou vazbu se nepodařilo odeslat. Zkuste to prosím znovu.');
      return;
    }

    if (!token) {
      setCaptchaAttention(true);
      setNotice('Nejprve prosím povolte a dokončete ověření hCaptcha výše.');
      if (!preferences.captcha) {
        requestAnimationFrame(() => form.current?.querySelector<HTMLButtonElement>('.captcha-allow-button')?.focus());
      }
      return;
    }

    inFlight.current = true;
    setBusy(true);
    try {
      const result = await deliverFeedback(draft, location.origin + location.pathname + '#zkusenosti', token);
      trackEvent('feedback_form_submit', { status: result, rating: Number(draft.rating), consent: draft.consent });
      if (result === 'sent') {
        setDraft({ ...emptyFeedbackDraft });
        setSent(true);
        setNotice('Děkuji. Zpětná vazba byla odeslána Martinovi e-mailem. Na webu se automaticky nezveřejní.');
      } else {
        setNotice('Přijetí zpětné vazby se nepodařilo potvrdit. Text zůstal vyplněný. Zkuste to později nebo napište přímo e-mailem.');
      }
    } catch {
      trackEvent('feedback_form_submit', { status: 'network_error', rating: Number(draft.rating) });
      setNotice('Odeslání se nepodařilo potvrdit. Text zůstal vyplněný. Zkuste to později nebo napište přímo e-mailem.');
    } finally {
      inFlight.current = false;
      setBusy(false);
      setToken('');
      setReset(value => value + 1);
    }
  }

  const error = (key: keyof FeedbackDraft) =>
    errors[key] ? (
      <span className="email-field-error" id={`feedback-${key}-error`}>
        {errors[key]}
      </span>
    ) : null;

  const field = (key: keyof FeedbackDraft) => ({
    id: `feedback-${key}`,
    name: key,
    disabled: busy,
    'aria-invalid': !!errors[key],
    'aria-describedby': errors[key] ? `feedback-${key}-error` : undefined,
  });

  return (
    <form
      data-clarity-mask="True"
      ref={form}
      id="zpetna-vazba"
      className="plain-form feedback-form"
      action={CONTACT_ACTION}
      method="POST"
      onSubmit={submit}
      noValidate
      aria-labelledby="feedback-heading"
      aria-busy={busy}
    >
      <h3 id="feedback-heading">Jak se vám se mnou spolupracovalo?</h3>
      <p>Zajímá mě, co vám spolupráce přinesla a co mohu zlepšit.</p>

      <div className="form-pair">
        <label htmlFor="feedback-name">
          Vaše jméno
          <input
            {...field('name')}
            required
            autoComplete="name"
            minLength={2}
            maxLength={100}
            placeholder="Jméno a příjmení"
            value={draft.name}
            onChange={event => update('name', event.target.value)}
          />
          {error('name')}
        </label>
        <label htmlFor="feedback-email">
          Soukromý e-mail
          <input
            {...field('email')}
            required
            type="email"
            autoComplete="email"
            maxLength={150}
            placeholder="vas@email.cz"
            value={draft.email}
            onChange={event => update('email', event.target.value)}
          />
          {error('email')}
        </label>
      </div>

      <fieldset
        className="rating-fieldset"
        aria-invalid={!!errors.rating}
        aria-describedby={errors.rating ? 'feedback-rating-error' : undefined}
      >
        <legend>Hodnocení spolupráce</legend>
        <div className="rating-stars-row">
          {[1, 2, 3, 4, 5].map(n => {
            const selected = Number(draft.rating) === n;
            const filled = Number(draft.rating) >= n;
            return (
              <label
                key={n}
                className="rating-option"
                data-selected={selected ? 'true' : undefined}
                data-filled={filled ? 'true' : undefined}
                title={ratingDescriptions[n]}
              >
                <input
                  type="radio"
                  name="rating"
                  value={n}
                  checked={selected}
                  disabled={busy}
                  aria-label={ratingDescriptions[n]}
                  onChange={() => update('rating', n)}
                />
                <Star size={16} fill={filled ? 'currentColor' : 'none'} strokeWidth={1.75} aria-hidden="true" />
                <span>{n}</span>
              </label>
            );
          })}
        </div>
        {error('rating')}
      </fieldset>

      <label htmlFor="feedback-message">
        Vaše zkušenost
        <textarea
          {...field('message')}
          required
          minLength={10}
          maxLength={3000}
          rows={5}
          placeholder="Co jsme spolu řešili a jak jste byl/a se spoluprací spokojený/á?"
          value={draft.message}
          onChange={event => update('message', event.target.value)}
        />
        {error('message')}
      </label>

      <label className="email-trap" aria-hidden="true">
        Webová stránka
        <input
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={draft.website}
          onChange={event => update('website', event.target.value)}
        />
      </label>

      <label className="consent-row">
        <input
          type="checkbox"
          name="consent"
          disabled={busy}
          checked={draft.consent}
          onChange={event => update('consent', event.target.checked)}
        />
        <span>{FEEDBACK_CONSENT_TEXT} (Dobrovolné.)</span>
      </label>

      {draft.consent && (
        <label htmlFor="feedback-displayName">
          Jméno pro zveřejnění
          <input
            {...field('displayName')}
            required
            minLength={2}
            maxLength={100}
            value={draft.displayName}
            onChange={event => update('displayName', event.target.value)}
            placeholder="Například Jana K. nebo anonymně"
          />
          {error('displayName')}
        </label>
      )}

      <p className="form-note">
        E-mail nezveřejňuji. Zkušenosti zveřejňuji ručně po ověření spolupráce a pouze s vaším souhlasem. Souhlas
        odvoláte na <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>. Neuvádějte čísla smluv ani citlivé
        údaje. <Link href="/dokumenty/osobni-udaje" prefetch={false}>Ochrana osobních údajů</Link>.
      </p>

      {formsReady ? (
        <CaptchaGate
          onToken={value => {
            setToken(value);
            if (value) setCaptchaAttention(false);
          }}
          resetKey={reset}
          attention={captchaAttention}
        />
      ) : (
        <p className="form-note">
          Zpětnou vazbu mi můžete poslat přes tlačítko níže nebo{' '}
          <a href={`mailto:${siteConfig.email}`}>přímo e-mailem</a>.
        </p>
      )}

      {notice && (
        <p className={sent ? 'feedback-sent' : 'form-error'} role={sent ? 'status' : 'alert'}>
          {sent && <Check size={16} aria-hidden="true" />}
          <span>
            {notice}
            {fallbackHref && (
              <>
                {' '}
                <a href={fallbackHref}>Otevřít předvyplněný e-mail</a>.
              </>
            )}
          </span>
        </p>
      )}

      <div className="feedback-form-footer">
        <button className="site-button" type="submit" disabled={!hydrated || busy}>
          {busy ? (
            <>
              <LoaderCircle className="email-spinner" size={16} aria-hidden="true" />
              Odesílám…
            </>
          ) : (
            'Odeslat zpětnou vazbu'
          )}
        </button>
      </div>

      <noscript>
        <p className="form-note">
          Pro odeslání bez JavaScriptu napište přímo na{' '}
          <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>.
        </p>
      </noscript>
    </form>
  );
}
