'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';
import { defaultFAQ, faqCategories, type FAQCategory } from '@/lib/public-data';

type FilterOption = 'Vše' | FAQCategory;

/** Interactive FAQ accordion with topic filters while preserving all items in SSR HTML for SEO. */
export function FAQSection() {
  const [activeCategory, setActiveCategory] = useState<FilterOption>('Vše');
  const filterOptions: FilterOption[] = ['Vše', ...faqCategories];

  function countFor(category: FilterOption) {
    if (category === 'Vše') return defaultFAQ.length;
    return defaultFAQ.filter(item => item.category === category).length;
  }

  return (
    <section id="otazky" className="page-section faq-new" aria-labelledby="faq-heading">
      <div className="faq-aside">
        <div className="section-heading">
          <h2 id="faq-heading">Časté otázky<span>.</span></h2>
          <p>
            Praktické odpovědi před první schůzkou — od odměňování přes revizi smluv až po průběh spolupráce.
          </p>
        </div>

        <div className="faq-categories" role="tablist" aria-label="Filtrovat otázky podle tématu">
          {filterOptions.map(category => {
            const active = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                className="faq-category-btn"
                aria-selected={active}
                data-active={active}
                onClick={() => {
                  setActiveCategory(category);
                  trackEvent('faq_filter', { category });
                }}
              >
                <span>{category}</span>
                <span className="faq-category-count">({countFor(category)})</span>
              </button>
            );
          })}
        </div>

        <div className="faq-contact-card">
          <strong>Nenašli jste odpověď?</strong>
          <p>Napište mi svou situaci — ozvu se s konkrétním postupem.</p>
          <a href="#kontakt" className="faq-contact-btn">
            Napsat nebo domluvit schůzku ↗
          </a>
        </div>
      </div>

      <div className="faq-list">
        {defaultFAQ.map(faq => {
          const isHidden = activeCategory !== 'Vše' && faq.category !== activeCategory;
          return (
            <details
              id={`otazka-${faq.id}`}
              key={faq.id}
              hidden={isHidden}
              aria-hidden={isHidden || undefined}
            >
              <summary>
                {faq.question}
                <span className="faq-toggle-icon" aria-hidden="true">
                  <Plus size={16} strokeWidth={2} />
                </span>
              </summary>
              <div className="faq-answer">
                <p>
                  {faq.answer}
                  {faq.source && (
                    <>
                      {' '}
                      <a href={faq.source.href} target="_blank" rel="noreferrer">
                        {faq.source.label} ↗
                      </a>
                    </>
                  )}
                </p>
                {faq.cta && (
                  <a
                    href={faq.cta.href}
                    className="faq-inline-cta"
                    onClick={() => {
                      if (faq.cta?.topic) {
                        window.dispatchEvent(new CustomEvent('appointment', { detail: { topic: faq.cta.topic } }));
                      }
                    }}
                  >
                    {faq.cta.label} ↗
                  </a>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
