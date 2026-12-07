import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export type LegalDoc = 'privacy' | 'terms' | 'content-policy';

const LAST_UPDATED = '2026-12-07';
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL ?? '';

const DOCS: Record<LegalDoc, { title: string; sections: Array<{ heading: string; body: string[] }> }> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        heading: 'What we collect',
        body: [
          'Account data: your email address, display name and a salted Argon2id hash of your password. We never store your password in plain text.',
          'Content you create: projects, selected verses, design settings, uploaded audio, images and video, and rendered exports.',
          'Technical data: IP address and timestamps for security, abuse prevention and audit logs.',
        ],
      },
      {
        heading: 'How we use it',
        body: [
          'To provide the studio: storing your projects, aligning recitations and rendering your videos.',
          'To keep the service secure: rate limiting, fraud and abuse prevention.',
          'We do not sell your personal data and we do not use your uploads to advertise to you.',
        ],
      },
      {
        heading: 'Storage and retention',
        body: [
          'Uploaded media and exports are kept in private object storage and are only reachable through short-lived signed links.',
          'Temporary uploads and exports expire automatically according to the platform retention policy.',
        ],
      },
      {
        heading: 'Your rights',
        body: [
          'You can download a copy of your account data and permanently delete your account at any time from Studio → Account & Settings.',
          'For any other privacy request, use the contact details below.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    sections: [
      {
        heading: 'Using the service',
        body: [
          'The platform is provided free of charge for creating respectful Quran recitation videos.',
          'You are responsible for the content you upload and must hold the rights to any recitation audio, images or video you use.',
        ],
      },
      {
        heading: 'Quran text integrity',
        body: [
          'Canonical Quranic Arabic text comes from verified, approved editions and is never generated, rewritten or altered by AI.',
          'You must not attempt to modify, misrepresent or mis-attribute Quranic text or translations.',
        ],
      },
      {
        heading: 'Accounts',
        body: [
          'Keep your credentials secure. We may suspend accounts that abuse the service, violate these terms or the content policy.',
        ],
      },
      {
        heading: 'Disclaimer',
        body: [
          'The service is provided “as is” without warranties. Always review generated videos before publishing them.',
        ],
      },
    ],
  },
  'content-policy': {
    title: 'Content Policy',
    sections: [
      {
        heading: 'Allowed',
        body: ['Respectful Quran recitation videos with verified text, properly attributed translations and licensed audio.'],
      },
      {
        heading: 'Not allowed',
        body: [
          'Altered, fabricated or mis-attributed Quranic text or translations.',
          'Mocking, hateful, sexual or violent imagery combined with Quranic content.',
          'Recitations or media you do not have permission to use.',
        ],
      },
      {
        heading: 'Reporting',
        body: ['Signed-in users can report integrity or abuse concerns; reports are reviewed by moderators and administrators.'],
      },
    ],
  },
};

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const content = DOCS[doc];

  useEffect(() => {
    document.title = `${content.title} — AI Quran Reels Creator`;
  }, [content.title]);

  return (
    <div className="min-h-screen bg-[#07111F] px-4 py-12 text-[#F5F1E8]">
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
