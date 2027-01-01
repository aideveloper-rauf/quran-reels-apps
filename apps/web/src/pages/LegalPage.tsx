import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { setPageSeo } from '../seo.ts';
import { CONTACT_EMAIL } from '../site/contact.ts';
import { DOCS, LAST_UPDATED, type LegalDoc } from './legalDocs.ts';

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const content = DOCS[doc];

  useEffect(() => {
    setPageSeo({ title: `${content.title} | Quran Studio`, description: `${content.title} of Quran Studio.`, path: doc === 'sources' ? '/content-sources' : `/${doc}` });
  }, [content.title, doc]);

  return (
    <div className="min-h-[70vh] bg-[#07111F] px-4 py-12 text-[#F5F1E8]">
      <article className="mx-auto max-w-3xl space-y-8">
        <Link to="/" className="text-sm font-medium text-[#D4AF6A] hover:underline">
          &larr; Back to Home
        </Link>
        <header>
          <h1 className="font-display text-3xl font-bold">{content.title}</h1>
          <p className="mt-2 text-xs text-[#AAB5C3]">Last updated: {LAST_UPDATED}</p>
        </header>
        {content.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-lg font-semibold text-[#D4AF6A]">{section.heading}</h2>
            {section.body.map((p) => (
              <p key={p} className="text-sm leading-relaxed text-[#D5DCE6]">
                {p}
              </p>
            ))}
          </section>
        ))}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-[#D4AF6A]">Contact</h2>
          <p className="text-sm leading-relaxed text-[#D5DCE6]">
            {CONTACT_EMAIL ? (
              <>
                Questions or requests:{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-[#D4AF6A] hover:underline">
                  {CONTACT_EMAIL}
                </a>
              </>
            ) : (
              'Contact the site administrator for any questions or requests.'
            )}
          </p>
        </section>
        <nav aria-label="Legal documents" className="flex flex-wrap gap-4 border-t border-[#D4AF6A]/15 pt-6 text-xs">
          <Link to="/privacy" className="text-[#AAB5C3] hover:text-[#D4AF6A]">Privacy Policy</Link>
          <Link to="/terms" className="text-[#AAB5C3] hover:text-[#D4AF6A]">Terms of Service</Link>
          <Link to="/content-policy" className="text-[#AAB5C3] hover:text-[#D4AF6A]">Content Policy</Link>
        </nav>
      </article>
    </div>
  );
}
