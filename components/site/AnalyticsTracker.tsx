'use client';

import { useEffect, useRef } from 'react';
import { disableAnalytics, enableAnalytics, trackEvent } from '@/lib/analytics';
import { siteSections } from '@/lib/site-sections';
import { usePrivacyPreferences } from './PrivacyPreferences';

const SCROLL_MILESTONES = [25, 50, 75, 90] as const;

export function AnalyticsTracker() {
  const { preferences } = usePrivacyPreferences();
  const prevAllowed = useRef(false);

  useEffect(() => {
    if (!preferences.analytics) {
      if (prevAllowed.current) {
        disableAnalytics();
        prevAllowed.current = false;
      }
      return;
    }

    prevAllowed.current = true;
    enableAnalytics();
    trackEvent('page_view', { path: window.location.pathname || '/' });

    const reachedDepths = new Set<number>();
    const seenSections = new Set<string>();
    let scrollFrame = 0;

    const checkScrollDepth = () => {
      scrollFrame = 0;
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.round((window.scrollY / scrollable) * 100));
      for (const milestone of SCROLL_MILESTONES) {
        if (pct >= milestone && !reachedDepths.has(milestone)) {
          reachedDepths.add(milestone);
          trackEvent('scroll_depth', { percent: milestone });
        }
      }
    };

    const onScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(checkScrollDepth);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    checkScrollDepth();

    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.id;
          if (!id || seenSections.has(id)) continue;
          seenSections.add(id);
          trackEvent('section_view', { section: id });
        }
      },
      { threshold: 0.35 },
    );

    for (const section of siteSections) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }

    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      const bookingButton = target.closest('.contact-booking-trigger');
      if (bookingButton) {
        trackEvent('cta_click', { target: 'booking_open' });
        return;
      }

      const anchor = target.closest<HTMLAnchorElement>('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (href.startsWith('mailto:')) {
        trackEvent('cta_click', { target: 'email' });
      } else if (href.startsWith('tel:')) {
        trackEvent('cta_click', { target: 'phone' });
      } else if (href.includes('linkedin.com')) {
        trackEvent('cta_click', { target: 'linkedin' });
      } else if (
        anchor.classList.contains('hero-appointment')
        || anchor.classList.contains('quick-contact')
        || anchor.closest('.service-item')
        || href.endsWith('#rezervace')
      ) {
        trackEvent('cta_click', { target: 'appointment' });
      }
    };

    const onToggle = (event: Event) => {
      const details = event.target instanceof HTMLDetailsElement ? event.target : null;
      if (!details || !details.open || !details.id.startsWith('otazka-')) return;
      trackEvent('faq_toggle', { question_id: details.id.slice('otazka-'.length) });
    };

    document.addEventListener('click', onClick);
    document.addEventListener('toggle', onToggle, true);

    return () => {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
      document.removeEventListener('click', onClick);
      document.removeEventListener('toggle', onToggle, true);
    };
  }, [preferences.analytics]);

  return null;
}
