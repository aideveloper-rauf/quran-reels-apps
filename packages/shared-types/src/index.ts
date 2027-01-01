import { z } from 'zod';

export const ServiceCheckStatusSchema = z.enum(['ok', 'degraded', 'unconfigured', 'error']);
export type ServiceCheckStatus = z.infer<typeof ServiceCheckStatusSchema>;

export const HealthCheckResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  version: z.string(),
  timestamp: z.string(),
  checks: z.object({
    api: z.object({
      status: ServiceCheckStatusSchema,
      uptimeSeconds: z.number(),
    }),
    mysql: z.object({
      status: ServiceCheckStatusSchema,
      latencyMs: z.number().nullable(),
      version: z.string().nullable(),
      message: z.string(),
    }),
    objectStorage: z.object({
      status: ServiceCheckStatusSchema,
      provider: z.literal('s3-compatible'),
      bucketConfigured: z.boolean(),
      message: z.string(),
    }),
  }),
});
export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;

export const UploadIntentRequestSchema = z.object({
  fileName: z.string().min(1).max(255),
  mimeType: z.enum([
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'image/jpeg',
    'image/png',
    'image/webp',
    'audio/mpeg',
    'audio/wav',
    'audio/mp4',
    'audio/x-m4a',
    'audio/aac',
    'audio/webm',
    'audio/ogg',
  ]),
  sizeBytes: z.number().int().positive().max(75 * 1024 * 1024),
  assetType: z.enum(['video', 'image', 'audio']),
});
export type UploadIntentRequest = z.infer<typeof UploadIntentRequestSchema>;

export const UploadIntentResponseSchema = z.object({
  mediaId: z.string(),
  objectKey: z.string(),
  presignedPutUrl: z.string().min(1),
  expiresAt: z.string(),
  retentionNotice: z.string(),
});
export type UploadIntentResponse = z.infer<typeof UploadIntentResponseSchema>;

// --- Phase 1: Auth & Users ---
export const RegisterRequestSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  displayName: z.string().min(2).max(120),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const UserPreferencesUpdateSchema = z.object({
  uiLanguage: z.string().min(2).max(16).optional(),
  theme: z.enum(['dark', 'light', 'system']).optional(),
  defaultQuranEditionId: z.string().max(64).nullable().optional(),
});
export type UserPreferencesUpdate = z.infer<typeof UserPreferencesUpdateSchema>;

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  /** Effective permissions resolved from the user's roles (server authoritative). */
  permissions?: string[];
  emailVerified?: boolean;
  preferences: {
    uiLanguage: string;
    theme: 'dark' | 'light' | 'system';
    defaultQuranEditionId: string | null;
  };
}

export interface AuthResponse {
  accessToken: string;
  /** Omitted for browser clients, which receive it as an HttpOnly cookie instead. */
  refreshToken?: string;
  expiresInSeconds: number;
  user: UserProfile;
}

// --- Phase 1: Quran Library (Canonical Read-Only) ---
export interface QuranEdition {
  id: string;
  code: string;
  name: string;
  reading: string;
  scriptType: string;
  sourceName: string;
  licenseName: string;
  version: string;
  isApproved: boolean;
  isActive: boolean;
  isDemoSample: boolean;
}

export interface QuranSurah {
  surahNumber: number;
  nameArabic: string;
  nameTransliteration: string;
  nameEnglish: string;
  revelationPlace: 'makkah' | 'madinah';
  ayahCount: number;
}

export interface QuranWord {
  id: number;
  wordPosition: number;
  tokenCanonical: string;
}

export interface QuranAyah {
  id: number;
  editionId: string;
  surahNumber: number;
  ayahNumber: number;
  textCanonical: string;
  juzNumber: number | null;
  pageNumber: number | null;
  translationText: string | null;
  words: QuranWord[];
}

// --- Phase 2: Reciters, Recitations, Projects & Alignment ---
export interface Reciter {
  id: string;
  name: string;
  nameArabic: string | null;
  reading: string;
  style: string | null;
}

export interface Recitation {
  id: string;
  reciterId: string | null;
  reciterName: string | null;
  reciterNameArabic: string | null;
  style: string | null;
  surahNumber: number;
  ayahStart: number;
  ayahEnd: number;
  reading: string;
  durationMs: number;
  licenseType: string;
  attributionText: string | null;
  isUserUpload: boolean;
  hasAudioStream: boolean;
  /** Web-only extras for Qurani.ai reciters shown in the Recitation Library. */
  reciterImageUrl?: string | null;
  reciterCountry?: string | null;
  /** Qurani.ai edition id when this entry is a Qurani.ai reciter (prepared when chosen). */
  quraniReciter?: string | null;
  /** Ayah boundaries are exact (built from per-ayah files). */
  exactAyahTiming?: boolean;
}

export const DesignLayerSchema = z.object({
  id: z.string(),
  label: z.string(),
  visible: z.boolean(),
});

/** Pictures and videos of our own site, by address. Anything else a video uses is an uploaded file (mediaId). */
export const OWN_MEDIA_URL = /^(?:\/(?:images|templates|studio)\/(?!.*\.\.)[\w./-]+|https:\/\/audio\.quranstudio\.org\/backgrounds\/[a-z0-9-]+\.mp4)$/;
const ownUrl = z.string().max(255).regex(OWN_MEDIA_URL);

/** One line of a drawing: `d` is an SVG path in a space 100 wide. */
const DoodleStrokeSchema = z.object({
  d: z.string().max(12000).regex(/^[MLQ0-9 .,-]+$/),
  c: z.string().max(32),
  w: z.number().min(0.1).max(60),
  k: z.enum(['pen', 'marker', 'highlighter', 'neon']).default('pen'),
});

export const DesignElementSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum([
    'bismillah_banner',
    'surah_header',
    'arch_frame',
    'gold_divider',
    'progress_bar',
    'reciter_badge',
    'crescent_stars',
    'waveform_viz',
    'library',
    'text',
    'timer',
    'media',
    'doodle',
    'link',
  ]),
  label: z.string().min(1).max(80),
  enabled: z.boolean().default(true),
  xPct: z.number().min(-20).max(120).default(50),
  yPct: z.number().min(-20).max(120).default(20),
  scale: z.number().min(0.05).max(12).default(1),
  opacity: z.number().min(0).max(1).default(0.95),
  color: z.string().max(32).default('#D4AF6A'),
  /** Key into the shared ELEMENT_LIBRARY when type = 'library'. */
  assetKey: z.string().max(64).optional(),
  rotation: z.number().min(-360).max(360).optional(),
  flipX: z.boolean().optional(),
  z: z.number().min(-100).max(1000).optional(),
  startMs: z.number().min(0).nullable().optional(),
  endMs: z.number().min(0).nullable().optional(),
  animIn: z.string().max(32).optional(),
  /** Non-uniform resize from the side handles (multiplies the base width / height). */
  stretchX: z.number().min(0.1).max(10).optional(),
  stretchY: z.number().min(0.1).max(10).optional(),
  /** Locked layers cannot be selected / moved on the canvas (Layers panel). */
  locked: z.boolean().optional(),
  /** type 'text': the text (custom text, Du'a, caption) and its style (TextStyle fields). */
  text: z.string().max(500).optional(),
  textStyle: z.record(z.string(), z.unknown()).optional(),
  /** type 'timer': elapsed | remaining | ring | ayah-counter | bar; type 'link': pill | glass | plain | qr */
  variant: z.string().max(32).optional(),
  animOut: z.string().max(32).optional(),
  /** type 'media': an uploaded file or a picture of our site, laid over the video. */
  mediaId: z.string().max(64).optional(),
  url: ownUrl.optional(),
  mediaKind: z.enum(['image', 'video']).optional(),
  /** Height / width of the picture, video or drawing. */
  aspect: z.number().min(0.02).max(50).optional(),
  /** Width at scale 1, in design units (the short side of the video is 288). */
  baseWidth: z.number().min(1).max(600).optional(),
  shape: z.enum(['none', 'rounded', 'circle']).optional(),
  outline: z.string().max(32).nullable().optional(),
  trimMs: z.number().min(0).max(3_600_000).optional(),
  /** type 'doodle' */
  strokes: z.array(DoodleStrokeSchema).max(120).optional(),
  /** type 'link', variant 'qr': the squares of the QR code, `qrSize` squares wide. */
  qrPath: z.string().max(20000).regex(/^[Mhvz0-9 .,-]*$/).optional(),
  qrSize: z.number().min(10).max(200).optional(),
});
export type DesignElementItem = z.infer<typeof DesignElementSchema>;

export const DesignLayoutSchema = z.object({
  arabicX: z.number().min(-20).max(120).default(50),
  arabicY: z.number().min(-20).max(120).default(46),
  translationX: z.number().min(-20).max(120).default(50),
  translationY: z.number().min(-20).max(120).default(70),
  ayahBadgeX: z.number().min(-20).max(120).default(50),
  ayahBadgeY: z.number().min(-20).max(120).default(20),
  ayahBadgeScale: z.number().min(0.2).max(6).optional(),
  /** Shrink long Ayahs / translations so they never overlap the badge or each other (default on). */
  autoFitText: z.boolean().optional(),
  /** Built-in layers locked in the Layers panel ('arabic' | 'translation' | 'ayahBadge'). */
  lockedLayers: z.array(z.string().max(80)).max(200).optional(),
  /** Layer stacking order, bottom → top ('arabic', 'translation', 'ayahBadge', 'el:<id>', 'clip:<id>'). */
  layerOrder: z.array(z.string().max(80)).max(300).optional(),
  /** Frame overrides (apply to the selected frame style). */
  frameColor: z.string().max(32).optional(),
  frameWidth: z.number().min(0).max(20).optional(),
  frameRadius: z.number().min(0).max(200).optional(),
  frameInset: z.number().min(0).max(60).optional(),
  /** Colour tint over the background (under the text). */
  overlayColor: z.string().max(32).optional(),
  overlayOpacity: z.number().min(0).max(1).optional(),
  safeZoneGuides: z.boolean().default(false),
  vignetteIntensity: z.number().min(0).max(100).default(45),
  backgroundBlur: z.number().min(0).max(40).default(0),
  kenBurnsZoom: z.boolean().default(true),
  /** Arabic and translation apart (each in its own place) or together in one card. */
  textBlock: z.enum(['apart', 'card']).optional(),
  captionsX: z.number().min(-20).max(120).optional(),
  captionsY: z.number().min(-20).max(120).optional(),
  frameBorder: z
    .enum([
      'none',
      'gold-thin',
      'islamic-arch',
      'double-line',
      'ornate-corner',
      'classic-frame',
      'modern-minimal',
      'glass-bezel',
      'arabesque-gold',
      'emerald-glow',
      'royal-double',
      'calligraphy-arch',
      'mihrab-dome',
      'octagon-star',
      'crescent-crest',
      'vintage-parchment',
      'neon-teal',
      'sapphire-edge',
      'ruby-velvet',
      'amethyst-royal',
      'dotted-gold',
      'dashed-safe',
    ])
    .default('none'),
});

const TextPanelSchema = z.object({
  color: z.string().max(32),
  opacity: z.number().min(0).max(1),
  radius: z.number().min(0).max(80),
  padding: z.number().min(0).max(60),
});

export const DesignTypographySchema = z.object({
  // Any family from the shared scene FONT_CATALOG (validated again by the scene engine).
  arabicFontFamily: z.string().max(64).default('Amiri'),
  arabicFontSize: z.number().min(8).max(160).default(28),
  arabicLineHeight: z.number().min(1.2).max(2.8).default(1.85),
  arabicLetterSpacing: z.number().min(-2).max(8).default(0),
  arabicColor: z.string().max(32).default('#F5F1E8'),
  arabicStrokeWidth: z.number().min(0).max(6).default(0),
  arabicShadow: z.boolean().default(true),
  translationFontSize: z.number().min(6).max(90).default(13),
  translationColor: z.string().max(32).default('#D5DCE6'),
  highlightColor: z.string().max(32).default('#D4AF6A'),
  // Extended text styling (all optional; the scene engine supplies defaults)
  arabicFontWeight: z.number().min(100).max(900).optional(),
  arabicStrokeColor: z.string().max(32).optional(),
  arabicGlow: z.number().min(0).max(60).optional(),
  arabicGlowColor: z.string().max(32).optional(),
  arabicOpacity: z.number().min(0).max(1).optional(),
  arabicRotation: z.number().min(-360).max(360).optional(),
  arabicWidthPct: z.number().min(10).max(100).optional(),
  arabicStylePreset: z.string().max(32).optional(),
  arabicGradient: z.array(z.string().max(32)).length(2).nullable().optional(),
  arabicPanel: TextPanelSchema.nullable().optional(),
  translationFontFamily: z.string().max(64).optional(),
  translationFontWeight: z.number().min(100).max(900).optional(),
  translationItalic: z.boolean().optional(),
  translationLineHeight: z.number().min(0.8).max(4).optional(),
  translationLetterSpacing: z.number().min(-5).max(20).optional(),
  translationStrokeWidth: z.number().min(0).max(6).optional(),
  translationStrokeColor: z.string().max(32).optional(),
  translationShadow: z.boolean().optional(),
  translationGlow: z.number().min(0).max(60).optional(),
  translationGlowColor: z.string().max(32).optional(),
  translationOpacity: z.number().min(0).max(1).optional(),
  translationRotation: z.number().min(-360).max(360).optional(),
  translationWidthPct: z.number().min(10).max(100).optional(),
  translationAlign: z.enum(['left', 'center', 'right']).optional(),
  translationStylePreset: z.string().max(32).optional(),
  translationGradient: z.array(z.string().max(32)).length(2).nullable().optional(),
  translationPanel: TextPanelSchema.nullable().optional(),
  ayahBadgeColor: z.string().max(32).optional(),
  ayahBadgeTextColor: z.string().max(32).optional(),
});

/** One picture or video of the background. The last one stays until the video ends. */
export const BackgroundClipSchema = z.object({
  id: z.string().min(1).max(64),
  /** Which window of a split picture it plays in (0 = first). */
  pane: z.number().int().min(0).max(2).default(0),
  url: ownUrl.optional(),
  mediaId: z.string().max(64).optional(),
  kind: z.enum(['image', 'video']),
  label: z.string().max(80).optional(),
  durationMs: z.number().min(300).max(3_600_000),
  /** Where in the file it starts. */
  trimMs: z.number().min(0).max(3_600_000).optional(),
  speed: z.number().min(0.25).max(3).optional(),
  move: z.enum(['none', 'zoom-in', 'zoom-out', 'left', 'right']).optional(),
});
export type BackgroundClip = z.infer<typeof BackgroundClipSchema>;

export const BackgroundStageSchema = z.object({
  layout: z.enum(['full', 'two', 'three', 'two-top']).default('full'),
  transition: z.enum(['cut', 'fade', 'black', 'white', 'slide']).default('fade'),
  transitionMs: z.number().min(0).max(3000).default(700),
  /** Lengths are shared out evenly until one is changed by hand. */
  even: z.boolean().optional(),
  items: z.array(BackgroundClipSchema).max(36),
});
export type BackgroundStage = z.infer<typeof BackgroundStageSchema>;

export const AudioTrackSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(['audio', 'voice', 'sfx']),
  label: z.string().max(80),
  mediaId: z.string().max(64).optional(),
  url: ownUrl.optional(),
  startMs: z.number().min(0).max(3_600_000),
  endMs: z.number().min(0).max(3_600_000),
  trimMs: z.number().min(0).max(3_600_000).optional(),
  /** Length of the file, so it cannot be stretched past its end (unless it repeats). */
  fileMs: z.number().min(0).max(36_000_000).optional(),
  loop: z.boolean().optional(),
  volume: z.number().min(0).max(2).default(1),
  fadeInMs: z.number().min(0).max(10000).optional(),
  fadeOutMs: z.number().min(0).max(10000).optional(),
});
export type AudioTrackItem = z.infer<typeof AudioTrackSchema>;

export const CaptionCueSchema = z.object({
  id: z.string().min(1).max(64),
  startMs: z.number().min(0).max(3_600_000),
  endMs: z.number().min(0).max(3_600_000),
  text: z.string().max(300),
});
export type CaptionCue = z.infer<typeof CaptionCueSchema>;

export const ProjectDesignConfigSchema = z.object({
  themeColor: z.enum(['gold', 'emerald', 'teal', 'sapphire', 'ruby', 'amethyst']).default('gold'),
  quranTextStyle: z
    .enum(['uthmani-standard', 'uthmani-bold', 'classic-naskh'])
    .default('uthmani-standard'),
  translationStyle: z
    .enum(['clean-modern', 'italic-serif', 'minimal-subtle'])
    .default('clean-modern'),
  highlightEffect: z.enum(['glow', 'fill', 'underline', 'box', 'fade', 'scale']).default('glow'),
  animation: z.enum(['smooth-fade', 'gentle-slide', 'subtle-scale', 'none']).default('smooth-fade'),
  backgroundAudioEnabled: z.boolean().default(false),
  autoWordHighlight: z.boolean().default(true),
  showAyahNumber: z.boolean().default(true),
  useArabicCalligraphy: z.boolean().default(false),
  cinematicEffects: z.boolean().default(true),
  /** Shift the word highlight earlier (−) or later (+) than the synced timings, in ms. */
  highlightOffsetMs: z.number().min(-1000).max(1000).optional(),
  /** Ayah-to-Ayah transition (scene TRANSITION_PRESETS id) and its duration. */
  transition: z.string().max(32).optional(),
  transitionMs: z.number().min(0).max(3000).optional(),
  /** Ayah text entrance / exit animation (scene ANIMATION_PRESETS id); overrides the transition's. */
  textAnimIn: z.string().max(32).optional(),
  textAnimOut: z.string().max(32).optional(),
  /** Background colour grade (scene FILTER_PRESETS id). */
  filter: z.string().max(32).optional(),
  lookPreset: z.string().max(32).optional(),
  layers: z.array(DesignLayerSchema).optional(),
  elements: z.array(DesignElementSchema).optional(),
  layout: DesignLayoutSchema.optional(),
  typography: DesignTypographySchema.optional(),
  presetBackgroundUrl: z.string().max(255).nullable().optional(),
  /** A whole ayah at a time, a few words at a time, or every ayah on one page. */
  textMode: z.enum(['ayah', 'phrase', 'page']).optional(),
  phraseWords: z.number().int().min(1).max(12).optional(),
  /** The ayah number inside the text, at the end of the ayah (default), or as a sign of its own. */
  ayahNumberStyle: z.enum(['inline', 'badge']).optional(),
  /** "(1:7)" after the translation. */
  showReference: z.boolean().optional(),
  /** A hand that points at the word being recited. */
  pointer: z.boolean().optional(),
  clips: BackgroundStageSchema.nullable().optional(),
  audio: z.object({ recitationVolume: z.number().min(0).max(2).default(1), tracks: z.array(AudioTrackSchema).max(40).default([]) }).optional(),
  captions: z
    .object({
      enabled: z.boolean().default(true),
      cues: z.array(CaptionCueSchema).max(600).default([]),
      /** Made from the translation (follows the reciter and ayahs) or written by hand. */
      source: z.enum(['translation', 'typed']).optional(),
      style: z.record(z.string(), z.unknown()).default({}),
      /** Colour of the word being said; null = no word highlight. */
      activeColor: z.string().max(32).nullable().optional(),
      upper: z.boolean().optional(),
      anim: z.string().max(32).optional(),
    })
    .optional(),
  /** Fine colour changes on top of the filter; 0 = unchanged, -100…100. */
  adjust: z
    .object({
      brightness: z.number().min(-100).max(100).optional(),
      contrast: z.number().min(-100).max(100).optional(),
      saturation: z.number().min(-100).max(100).optional(),
      warmth: z.number().min(0).max(100).optional(),
      hue: z.number().min(-180).max(180).optional(),
    })
    .optional(),
  /** A moving effect over the background (scene FX_PRESETS id). */
  fx: z.object({ id: z.string().max(32), strength: z.number().min(0).max(1).default(0.7) }).nullable().optional(),
  stylePreset: z.string().max(32).optional(),
  particlesEnabled: z.boolean().optional(),
  audioVisualizerEnabled: z.boolean().optional(),
  branding: z
    .object({
      watermarkText: z.string().max(64).default(''),
      logoUrl: z.string().max(500000).optional(),
      logoScale: z.number().min(0.3).max(6).optional(),
      logoShape: z.enum(['circle', 'rounded', 'square', 'original']).optional(),
      logoOpacity: z.number().min(0).max(1).optional(),
      watermarkOpacity: z.number().min(0).max(1).optional(),
      watermarkPosition: z
        .enum(['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-right', 'bottom-center'])
        .default('bottom-center'),
      showChannelBadge: z.boolean().default(false),
    })
    .optional(),
});
export type ProjectDesignConfig = z.infer<typeof ProjectDesignConfigSchema>;

export const ProjectSetupSettingsSchema = z.object({
  description: z.string().max(300).default(''),
  creationMethod: z.enum(['scratch', 'template', 'recitation', 'quran']).default('scratch'),
  projectLanguage: z.string().min(2).max(16).default('en'),
  aspectRatio: z.enum(['9:16', '1:1', '16:9']).default('9:16'),
  resolution: z.enum(['720p', '1080p', '1440p', '2160p']).default('1080p'),
  fps: z.union([z.literal(24), z.literal(30), z.literal(60)]).default(30),
  outputFormat: z.literal('mp4').default('mp4'),
  videoCodec: z.literal('h264').default('h264'),
  audioCodec: z.literal('aac').default('aac'),
  audioMode: z.enum(['recitation_only', 'preserve_background_muted']).default('recitation_only'),
  arabicFont: z.enum(['Amiri']).default('Amiri'),
  showTranslation: z.boolean().default(true),
  highlightStyle: z.enum(['gold-glow', 'emerald-fill', 'subtle-underline']).default('gold-glow'),
  autosaveEnabled: z.boolean().default(true),
  /**
   * The recitation begins with the Isti'adha (A'udhu billahi min ash-shaytan ir-rajim). It is not
   * an Ayah: Auto Sync skips its audio, and the video shows it as an intro before Ayah 1.
   */
  istiadhaIntro: z.boolean().default(false),
  isFavorite: z.boolean().optional(),
  design: ProjectDesignConfigSchema.optional(),
});
export type ProjectSetupSettings = z.infer<typeof ProjectSetupSettingsSchema>;

export interface RendererCapabilities {
  aspectRatios: Array<'9:16' | '1:1' | '16:9'>;
  resolutions: Array<'720p' | '1080p' | '1440p' | '2160p'>;
  frameRates: Array<24 | 30 | 60>;
  minDurationSec: number;
  maxDurationSec: number;
  outputFormats: Array<'mp4'>;
  videoCodecs: Array<'h264'>;
  audioCodecs: Array<'aac'>;
  arabicFonts: string[];
}

export const CreateProjectRequestSchema = z.object({
  title: z.string().min(1).max(255),
  editionId: z.string().min(1).max(64),
  translationId: z.string().max(64).nullable().optional(),
  recitationId: z.string().max(36).nullable().optional(),
  templateId: z.string().max(64).nullable().optional(),
  backgroundMediaId: z.string().max(36).nullable().optional(),
  targetDurationSec: z.number().int().min(30).max(180).default(60),
  settings: ProjectSetupSettingsSchema.optional(),
  verses: z
    .array(
      z.object({
        surahNumber: z.number().int().min(1).max(114),
        ayahNumber: z.number().int().min(1).max(286),
      }),
    )
    .max(50)
    .default([]),
});
export type CreateProjectRequest = z.infer<typeof CreateProjectRequestSchema>;

/**
 * Partial update of project settings. Fields are optional WITHOUT defaults, so a PATCH of
 * one field never resets the others (zod 4 applies `.default()` even inside `.partial()`).
 */
export const ProjectSetupSettingsPatchSchema = z.object(
  Object.fromEntries(
    Object.entries(ProjectSetupSettingsSchema.shape).map(([key, field]) => [
      key,
      (field instanceof z.ZodDefault ? field.unwrap() : field).optional(),
    ]),
  ) as unknown as { [K in keyof typeof ProjectSetupSettingsSchema.shape]: z.ZodOptional<z.ZodType<z.output<(typeof ProjectSetupSettingsSchema.shape)[K]>>> },
);

export const UpdateProjectRequestSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  editionId: z.string().min(1).max(64).optional(),
  translationId: z.string().max(64).nullable().optional(),
  recitationId: z.string().max(36).nullable().optional(),
  templateId: z.string().max(64).nullable().optional(),
  backgroundMediaId: z.string().max(36).nullable().optional(),
  targetDurationSec: z.number().int().min(30).max(180).optional(),
  settings: ProjectSetupSettingsPatchSchema.optional(),
  verses: z
    .array(
      z.object({
        surahNumber: z.number().int().min(1).max(114),
        ayahNumber: z.number().int().min(1).max(286),
      }),
    )
    .max(100)
    .optional(),
});
export type UpdateProjectRequest = z.infer<typeof UpdateProjectRequestSchema>;

export type ProjectStatus =
  | 'draft'
  | 'uploading'
  | 'aligning'
  | 'verification_pending'
  | 'ready_to_render'
  | 'rendering'
  | 'completed'
  | 'failed'
  | 'expired';

export interface ProjectSummary {
  id: string;
  title: string;
  editionId: string;
  templateId: string | null;
  quranReference: string | null;
  surahNumber?: number | null;
  ayahStart?: number | null;
  ayahEnd?: number | null;
  reciterName?: string | null;
  hasAudio?: boolean;
  hasApprovedSync?: boolean;
  hasDesign?: boolean;
  isRendered?: boolean;
  isFavorite?: boolean;
  status: ProjectStatus;
  targetDurationSec: number;
  createdAt?: string;
  updatedAt: string;
}

export interface StudioSummaryStats {
  totalProjects: number;
  completedVideos: number;
  processingJobs: number;
  storageUsedBytes: number;
}

export type AlignmentStatus =
  | 'queued'
  | 'processing'
  | 'needs_review'
  | 'approved'
  | 'rejected'
  | 'failed';

export interface WordTimingEntry {
  wordId: number;
  wordPosition: number;
  tokenCanonical: string;
  surahNumber: number;
  ayahNumber: number;
  startMs: number;
  endMs: number;
  confidence: number;
  isManualOverride: boolean;
}

export interface AlignmentJobDetail {
  id: string;
  projectId: string;
  recitationId: string;
  modelVersion: string;
  reading: string;
  status: AlignmentStatus;
  overallConfidence: number | null;
  errorMessage: string | null;
  approvedAt: string | null;
  words: WordTimingEntry[];
  /** Phrases the reciter says again: the highlight goes back to these words. Not editable. */
  repeats?: Array<{ wordId: number; startMs: number; endMs: number }>;
}

export interface AlignmentRevisionItem {
  id: string;
  projectId: string;
  alignmentJobId: string;
  versionLabel: string;
  actionType: string;
  summary: string;
  ayahCount: number;
  wordCount: number;
  createdAt: string;
}

export interface SyncCanonicalAyah {
  surahNumber: number;
  surahNameArabic: string;
  surahNameTransliteration: string;
  ayahNumber: number;
  textCanonical: string;
  translationText: string | null;
  words: Array<{
    wordId: number;
    wordPosition: number;
    tokenCanonical: string;
  }>;
}

// --- STU-007: Video Editor & Final Export ---
export type EditorTrackType =
  | 'arabic_text'
  | 'translation_text'
  | 'ayah_numbers'
  | 'decorative_elements'
  | 'background_video'
  | 'background_image'
  | 'recitation_audio'
  | 'word_highlight_sync';

export interface EditorTrack {
  id: string;
  projectId: string;
  trackType: EditorTrackType;
  label: string;
  trackOrder: number;
  isVisible: boolean;
  isLocked: boolean;
  isMuted: boolean;
}

export interface EditorClip {
  id: string;
  trackId: string;
  projectId: string;
  assetId: string | null;
  label: string;
  startMs: number;
  endMs: number;
  sourceStartMs: number;
  sourceEndMs: number;
  properties: Record<string, unknown>;
}

export interface EditorRevisionItem {
  id: string;
  projectId: string;
  revisionNumber: number;
  summary: string;
  createdAt: string;
}

export type ExportValidationState = 'READY' | 'REVIEW_REQUIRED' | 'BLOCKED';

export interface ExportValidationResult {
  state: ExportValidationState;
  checks: VerificationCheckResult[];
  summaryMessage: string;
}

export const AlignmentCorrectionsSchema = z.object({
  approve: z.boolean().default(true),
  timings: z
    .array(
      z.object({
        wordId: z.number().int().positive(),
        startMs: z.number().int().min(0),
        endMs: z.number().int().positive(),
      }),
    )
    .min(1),
});
export type AlignmentCorrectionsRequest = z.infer<typeof AlignmentCorrectionsSchema>;

// --- Phase 3: Templates, Verification Gate, Rendering & Exports ---
export interface TemplateItem {
  id: string;
  version: string;
  category: string;
  name: string;
  aspectRatio: string;
  spec: Record<string, unknown>;
}

export interface VerificationCheckResult {
  code: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface VerificationReport {
  id: string;
  projectId: string;
  passed: boolean;
  summaryMessage: string;
  checks: VerificationCheckResult[];
  createdAt: string;
}

export type RenderJobStatus =
  | 'queued'
  | 'processing'
  | 'verifying'
  | 'completed'
  | 'failed'
  | 'expired';

export interface RenderJobStatusResponse {
  id: string;
  projectId: string;
  status: RenderJobStatus;
  progressPct: number;
  errorMessage: string | null;
  exportId: string | null;
  exportExpiresAt: string | null;
  updatedAt: string;
  /** While queued: how many videos are ahead of this one (0 = next). */
  queuePosition?: number | null;
  /** Whether a render engine has reported in recently. */
  renderEngineOnline?: boolean;
}

// --- Phase 4: Translations, Media Library & Exports ---
export interface TranslationItem {
  id: string;
  languageCode: string;
  name: string;
  translatorName: string;
  sourceName: string;
  licenseName: string;
  version: string;
}

export interface MediaAssetItem {
  id: string;
  assetType: 'video' | 'image' | 'audio';
  mimeType: string;
  sizeBytes: number;
  status: string;
  expiresAt: string;
  createdAt: string;
  /** Original upload name (display only). */
  fileName?: string | null;
  durationMs?: number | null;
  width?: number | null;
  height?: number | null;
  isFavorite?: boolean;
}

export interface ExportItem {
  id: string;
  projectId: string;
  projectTitle: string;
  sizeBytes: number;
  durationMs: number;
  verificationPassed: boolean;
  expiresAt: string;
  createdAt: string;
  isFavorite?: boolean;
}

/** One row of My Exports: a render job with its project context and (when done) its export. */
export interface RenderHistoryItem {
  jobId: string;
  projectId: string;
  projectTitle: string;
  status: RenderJobStatus;
  progressPct: number;
  errorMessage: string | null;
  surahNumber: number | null;
  surahName: string | null;
  ayahStart: number | null;
  ayahEnd: number | null;
  reciterName: string | null;
  aspectRatio: string;
  resolution: string;
  fps: number;
  templateId: string | null;
  exportId: string | null;
  sizeBytes: number | null;
  durationMs: number | null;
  exportExpiresAt: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Discover — Quran data from the free Qurani.ai (QuranHub) General APIs,
// always proxied, validated and cached by our backend (/api/v1/discover/*).
// ---------------------------------------------------------------------------

/** Attribution that must be shown wherever Discover content is displayed. */
export interface DiscoverSource {
  provider: 'qurani.ai' | 'mp3quran.net';
  providerName: string;
  providerUrl: string;
  editionIdentifier: string | null;
  editionName: string | null;
  cached: boolean;
  fetchedAt: string;
}

export interface DiscoverEdition {
  identifier: string;
  language: string;
  name: string;
  englishName: string;
  format: 'text' | 'audio' | string;
  /** quran | translation | tafsir | transliteration | surah | versebyverse | wordbyword | ... */
  type: string;
  direction: 'rtl' | 'ltr' | null;
  narratorIdentifier: string | null;
  imageUrl: string | null;
}

export interface DiscoverSurahRef {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
}

export interface DiscoverAyah {
  /** Global ayah number, 1–6236. */
  number: number;
  numberInSurah: number;
  surah: DiscoverSurahRef;
  /** Text exactly as returned by the provider for the requested edition. */
  text: string;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean;
  /** Per-ayah recitation (audio editions only), allow-listed CDN URLs. */
  audioUrl: string | null;
  audioUrlLow: string | null;
  /**
   * For Arabic Quran editions: our own canonical text for this ayah (if our DB has it)
   * and whether the provider text matches it after normalisation. Clients must prefer
   * `canonicalText` when present — Quranic Arabic is never shown from a third party
   * when we hold a verified edition.
   */
  canonicalText?: string | null;
  canonicalMatch?: boolean | null;
}

export type DiscoverPassageKind = 'surah' | 'juz' | 'hizb' | 'hizbQuarter' | 'page' | 'manzil' | 'ruku' | 'sajda';

export interface DiscoverPassage {
  kind: DiscoverPassageKind;
  number: number;
  edition: DiscoverEdition | null;
  /** Full-surah audio (surah passages with an audio edition only). */
  audioUrl: string | null;
  ayahs: DiscoverAyah[];
  source: DiscoverSource;
}

export interface DiscoverAyahResult {
  ayahs: Array<DiscoverAyah & { edition: DiscoverEdition }>;
  source: DiscoverSource;
}

export interface DiscoverSearchHit extends DiscoverAyah {
  relevanceScore: number | null;
}

export interface DiscoverSearchResult {
  keyword: string;
  normalizedKeyword: string;
  isArabic: boolean;
  exactSearch: boolean;
  searchType: string;
  count: number;
  limit: number;
  offset: number;
  hits: DiscoverSearchHit[];
  edition: DiscoverEdition | null;
  source: DiscoverSource;
}

export interface DiscoverTajweedRule {
  /** Rule class, e.g. ghunnah, qalqalah, idgham_*, ikhfa, madd_*, tafkheem, tarqeeq. */
  cls: string;
  span: string;
  /** 0-based UTF-16 index of `span` inside the word text (converted and verified by the API). */
  offset: number;
  /** Length of `span` in UTF-16 code units. */
  len: number;
}

export interface DiscoverTajweedWord {
  position: number;
  location: string;
  text: string;
  rules: DiscoverTajweedRule[];
}

export interface DiscoverTajweedResult {
  surahNumber: number;
  ayahNumber: number;
  words: DiscoverTajweedWord[];
  source: DiscoverSource;
}

export interface DiscoverReciter {
  /** Base identifier, e.g. ar.alafasy.hafs (shared by the surah and verse-by-verse editions). */
  identifier: string;
  name: string;
  englishName: string;
  imageUrl: string | null;
  description: { ar?: string; en?: string } | null;
  nationality: { ar?: string; en?: string; code?: string } | null;
  narratorIdentifier: string | null;
  recitationType: string | null;
  /** As advertised by the provider's edition list. */
  hasSurahAudio: boolean;
  hasVerseByVerseAudio: boolean;
  hasWordByWordAudio: boolean;
  /** Language of the recording: "ar" for Quran recitation; others are translation audio. */
  language: string;
  /** A Hafs Quran recitation in Arabic — what our verified text and the reel tools can use. */
  isQuranRecitation: boolean;
  /** Verified on the CDN: a file for every ayah of all 114 surahs (exact ayah timing). */
  perAyahAudio: boolean;
  /** Verified on the CDN: a whole-surah file for all 114 surahs. */
  wholeSurahAudio: boolean;
  /**
   * Set by the public edge site: ayah and word timings are prepared for this reciter, so
   * word-by-word highlighting works. False = audio plays, highlighting comes later.
   * Absent from the full API, where timings are computed on demand.
   */
  syncReady?: boolean;
  /** Set by the public edge site: ayah-by-ayah highlighting works for this recording. */
  ayahSync?: boolean;
}

export interface DiscoverAudioTrack {
  surahNumber: number;
  ayahNumber: number;
  globalNumber: number;
  url: string;
  urlLow: string | null;
}

export interface DiscoverAudioManifest {
  reciter: string;
  surahNumber: number;
  fromAyah: number;
  toAyah: number;
  /** Whole-surah file when available (useful for continuous listening). */
  surahAudioUrl: string | null;
  /** Our own copy of the same recording (Opus in WebM, same time line). Browsers without Opus use surahAudioUrl. */
  ownAudioUrl?: string | null;
  tracks: DiscoverAudioTrack[];
  /** Riwayah of the recording, e.g. "quran-hafs". */
  narration: string | null;
  /**
   * Set when the recording numbers this surah's ayahs differently from our verified Hafs text
   * (other riwayat use other counting schools). Only the whole-surah file is offered then.
   */
  numberingNotice: string | null;
  source: DiscoverSource;
}

/**
 * GET /api/v1/discover/timings — where each ayah starts/ends in a whole-surah recording.
 * "aligned": computed from the audio (pauses) against our verified words; "estimated": by ayah
 * length (the audio could not be analysed). Reciters with per-ayah files are played ayah by ayah
 * instead (exact) and do not need this.
 */
export interface DiscoverAyahTimings {
  reciter: string;
  surahNumber: number;
  method: 'exact' | 'aligned' | 'estimated';
  durationMs: number;
  ayahs: Array<{ ayah: number; startMs: number; endMs: number }>;
  /** The opening Bismillah recited before Ayah 1 (not an Ayah outside Al-Fatihah), when detected. */
  bismillah?: { startMs: number; endMs: number };
}

/**
 * GET /api/v1/discover/word-timings — each verified word's time in a whole-surah recording,
 * placed inside its ayah's bounds by our sync engine. wordId = quran_words.id of our edition.
 */
export interface DiscoverWordTimings {
  reciter: string;
  surahNumber: number;
  durationMs: number;
  ayahMethod: DiscoverAyahTimings['method'];
  method: 'aligned' | 'estimated';
  words: Array<{ wordId: number; ayah: number; position: number; startMs: number; endMs: number }>;
}

/** POST /api/v1/discover/recitations — a Qurani.ai reciter turned into a project recitation. */
export interface DiscoverRecitationImport {
  recitation: Recitation;
  /** True when an identical earlier import was reused. */
  reused: boolean;
  /** True when ayah boundaries are known, so Auto Sync uses them. */
  exactAyahTimings: boolean;
  /** True when the recording brought its own word times: Auto Sync is done at once. */
  measuredWords?: boolean;
}

/** A reciter who can be used for the chosen ayahs (GET /discover/studio-reciters). */
export interface StudioReciterOption {
  identifier: string;
  name: string;
  nameArabic: string;
  style: string;
  /** How long these ayahs take; null when only the word times are known. */
  durationMs: number | null;
  /** Word times are published: the sync is ready at once. */
  words: boolean;
  /** Longer than a video can be. */
  tooLong: boolean;
}

export interface DiscoverStatus {
  enabled: boolean;
  reason: string | null;
  provider: { name: string; url: string; termsUrl: string; baseUrl: string };
  circuitOpen: boolean;
  cache: { entries: number; bytes: number; hits: number; misses: number };
  /** Shared MySQL tier (content_cache): survives restarts, shared by all API processes. */
  persistentCache: { enabled: boolean; hits: number };
  lastError: string | null;
  lastLatencyMs: number | null;
}
