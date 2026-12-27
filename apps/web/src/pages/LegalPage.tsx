import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CONTACT_EMAIL } from '../site/contact.ts';

export type LegalDoc = 'privacy' | 'terms' | 'content-policy' | 'sources';

const LAST_UPDATED = '2026-12-16';


const DOCS: Record<LegalDoc, { title: string; sections: Array<{ heading: string; body: string[] }> }> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        heading: 'What we collect',
        body: [
          'Account data: your email address, display name and a salted Argon2id hash of your password. We never store your password in plain text.',
          'Content you create: projects, selected verses, design settings, uploaded audio, images and video, and rendered exports.',
          'Daily newsletter: your email address, the language you use, and your approximate city and time zone (from your internet connection when you sign in or subscribe, or the city you choose), so the prayer times are right and it arrives in your morning. Every email has a link to change them or to unsubscribe.',
          'Community posts: the questions, discussions and answers you write in the Ummah section are public and shown with your display name, never with your email address. Your likes and reports are kept with your account; who reported something is not shown to the writer.',
          'Talks and nasheeds play in YouTube’s own player (privacy-enhanced mode). Nothing is loaded from YouTube until you press play; from then on Google’s privacy policy applies to the player.',
          'What you read and hear, your bookmarks, playlists, notes, memorization, goals, prayer and worship marks and profile photo are kept on your own device only. We do not receive them (apart from the anonymous visit counts described below); clearing the site’s data removes them, and you can save them to a file in the app settings.',
          'When you record your own recitation for practice, the recording stays in your browser, is never sent to us and is gone when you leave the screen. The Qibla compass and its camera view work on your device too: directions and pictures are not kept or sent. Reminders are a calendar file made on your device. The progress of children is kept on the device only.',
          'What you search for is sent to our server; words searched in the Quran and the hadith go on to QuranHub and Kalimat without your name. Voice search uses the speech service of your browser (for example Google or Apple).',
          'Technical data: IP address and timestamps for security, abuse prevention and audit logs.',
          'Visit counts: when a page opens we count the page address, the country (from Cloudflare), the kind of device and browser, and the website you came from. No IP address, account, cookie or lasting ID is kept with it: a visitor is recognised for one day only, and a visit only within one browser tab. Nothing is counted when your browser asks not to be tracked. Counts are kept for 400 days and are only used to see which pages help people.',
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
          'You can delete each community post and answer yourself. Deleting your account deletes all of them.',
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
        heading: 'Community',
        body: [
          'What members write in the Ummah section is their own opinion. It is not a fatwa, and it is not the view of Quran Studio.',
          'You are responsible for what you write. Moderators may hide or delete posts and stop an account from writing.',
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
  sources: {
    title: 'Content Sources & Authenticity',
    sections: [
      {
        heading: 'The Quran text',
        body: [
          'The Arabic text of the Quran shown on Quran Studio is the verified Tanzil Uthmani edition, stored unchanged in our database. Text from any other provider is checked against it before it is shown.',
          'Artificial intelligence is never used to write, rewrite, correct or complete Quranic text.',
          'The page layout of the reading mode follows the standard 604-page Madani mushaf, using Tanzil’s Quran metadata (Creative Commons Attribution 3.0).',
        ],
      },
      {
        heading: 'Recitations and highlighting',
        body: [
          'Recitation audio comes from established published sources, currently MP3Quran.net, which makes its recordings available to every visitor and developer. Each reciter is named as the source publishes them. Reciter photos: QuranHub by Qurani.ai.',
          'Words or ayahs are highlighted only when checked timing exists for that recording. Word timings are produced automatically, by MP3Quran.net and by our own synchronization engine, and can be slightly off. When it does not, the audio still plays and the page says that synchronization is unavailable — we never guess timings.',
        ],
      },
      {
        heading: 'Translations and tafsir',
        body: [
          'English word meanings come from GlobalQuran. Roots, grammar and the recordings of single words come from Qurani.ai (QuranHub). An analysis is shown only when its word has the same letters as ours. The explanations of the tajweed rules come from QuranHub; the example words are ours. The stories of the prophets are passages of the Quran, not retold. The division into juz, hizb and quarters comes from the Tanzil Project (CC BY 3.0).',
          'Every translation and tafsir is shown with the name of its translator or author. Translations convey meaning; they are not the Quran itself.',
        ],
      },
      {
        heading: 'Hadith, duas and adhkar',
        body: [
          'Each hadith, dua and dhikr shows its reference: book, number and, for hadith, the grading given by the source. We show the text exactly as the source publishes it and name the source next to it.',
          'Hadith collections with Arabic, English and Urdu come from HadithAPI. The Dua Library uses Hisn al-Muslim (text, translation and audio from HisnMuslim.com) and duas from the Quran with the Saheeh International meaning, recited by Mishary Rashid Alafasy (MP3Quran.net). Hadith of the day, some adhkar, the 99 Names, prayer times and the Islamic calendar come from UmmahAPI. Hadith search by meaning is provided by Kalimat.',
          'Hadith translations in Tamil, Urdu, Bengali, Indonesian, Turkish, French and Russian come from the public-domain hadith-api collection by Fawaz Ahmed, as do Muwatta Malik, the 40 Hadith of an-Nawawi and the 40 Hadith Qudsi. Because collections are numbered differently by different publishers, a translation is shown only when its Arabic matches the hadith on screen.',
          'Hadith explanations (with translations and lessons in more than 70 languages) are republished unchanged from HadeethEnc.com, the Encyclopedia of Translated Prophetic Hadiths, with credit, as its terms require. The courses under Learn are its topics; each lesson is one of its explained hadiths.',
        ],
      },
      {
        heading: 'News',
        body: [
          'News headlines and short excerpts come from the publishers’ public feeds and link to the full story on their sites. They are selected automatically by words about Islam and Muslims. We do not write, rewrite or check them, and the pictures are illustrations.',
        ],
      },
      {
        heading: 'Talks and nasheeds',
        body: [
          'Talks and nasheeds are listed from the public feeds of the speakers’ and artists’ own YouTube channels, with their titles, dates and view counts. The videos are not copied; they play in YouTube’s player. Listing a channel does not mean we agree with everything in it.',
        ],
      },
      {
        heading: 'Editorial policy',
        body: [
          'News, talks and learning content are chosen and checked by people. AI may help find or summarise material, but it never issues religious rulings, and every summary links to its sources. Nothing is published without human review.',
          'We do not show made-up figures: counts and statistics on the site come from real data, or they are not shown.',
        ],
      },
      {
        heading: 'Corrections, copyright and takedown',
        body: [
          'If you find a mistake, or you own material that appears here without permission, please contact us using the address below. We review every report and remove or correct content promptly.',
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
        heading: 'Community rules',
        body: [
          'Speak kindly. No insults, no hatred of any people or group, and no declaring others to be outside Islam.',
          'Give the source when you quote the Quran or a hadith, and say so when you are not sure.',
          'No advertising, no collecting of money, and no private details of yourself or others.',
          'For a ruling that concerns your life, ask a scholar you trust.',
        ],
      },
      {
        heading: 'Reporting',
        body: [
          'Every post and answer has a report button. What three different members report is hidden until a moderator has looked at it.',
          'Signed-in users can report integrity or abuse concerns; reports are reviewed by moderators and administrators.'],
      },
    ],
  },
};

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const content = DOCS[doc];

  useEffect(() => {
    document.title = `${content.title} — Quran Studio`;
  }, [content.title]);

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
