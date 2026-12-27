/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** Comma-separated section keys (src/features.ts) to switch on before they are marked ready. */
  readonly VITE_LIVE_FEATURES?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  /** Page where people can give (https). Empty: the Sadaka page asks donors to write to us. */
  readonly VITE_SADAQAH_URL?: string;
  readonly VITE_SOCIAL_YOUTUBE_URL?: string;
  readonly VITE_SOCIAL_TIKTOK_URL?: string;
  readonly VITE_SOCIAL_INSTAGRAM_URL?: string;
  readonly VITE_SOCIAL_FACEBOOK_URL?: string;
  readonly VITE_SOCIAL_TELEGRAM_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Build id (vite.config.ts), compared with /version.json to notice a newer published version. */
declare const __BUILD_ID__: string;
