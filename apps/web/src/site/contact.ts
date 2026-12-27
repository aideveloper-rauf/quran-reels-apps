/** The public address of Quran Studio: info@ forwards to the team's mailbox (set up 18 Dec 2026). */
export const CONTACT_EMAIL: string = import.meta.env?.VITE_CONTACT_EMAIL || 'info@quranstudio.org';

/** A mail to us, written in the visitor's own email app. Nothing is sent from the site. */
export const mailTo = (subject: string, body = '') =>
  `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
