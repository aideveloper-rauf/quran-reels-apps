import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import {
  ARABIC_FONTS,
  ELEMENT_LIBRARY,
  FILTER_PRESETS,
  HIGHLIGHT_EFFECTS,
  LOOK_PRESETS,
  TEXT_STYLE_PRESETS,
  TRANSITION_PRESETS,
  TRANSLATION_FONTS,
} from '@quran-reels/scene';
import { getMysqlPool } from '../../database/mysql.js';
import { chatWithLlm, extractJsonObject } from '../../lib/llm.js';
import { requireAuth } from '../../middleware/auth.js';

/**
 * AI Design Assist: suggests a complete, valid visual design for a project.
 *
 * Uses the AI provider configured in Admin → AI / LLM; the model may only choose from the
 * engine's real option lists, and every value is re-validated here. If no provider is configured
 * or all fail, a built-in rule engine (Surah, revelation place and mood keywords) answers instead,
 * so the button always works. The Quran text itself is never generated or changed.
 */

export const designAiRouter = Router();

const THEMES = ['gold', 'emerald', 'teal', 'sapphire', 'ruby', 'amethyst'] as const;
const FRAMES = ['none', 'gold-thin', 'islamic-arch', 'double-line', 'ornate-corner', 'classic-frame', 'modern-minimal', 'glass-bezel', 'arabesque-gold', 'emerald-glow', 'royal-double', 'calligraphy-arch', 'mihrab-dome', 'octagon-star', 'crescent-crest', 'vintage-parchment', 'neon-teal', 'sapphire-edge', 'ruby-velvet', 'amethyst-royal', 'dotted-gold', 'dashed-safe'] as const;
const LAYOUTS = ['center', 'top', 'bottom', 'lower-third', 'cinematic'] as const;
const FOCUS = ['full', 'colors', 'typography', 'layout', 'motion', 'elements'] as const;
const DECOR_KEYS = ELEMENT_LIBRARY.filter((e) => e.category !== 'icon' && e.category !== 'shape').map((e) => e.key);
const HEX = /^#[0-9a-f]{6}$/i;

const RequestSchema = z.object({
  prompt: z.string().max(300).optional(),
  focus: z.enum(FOCUS).optional(),
  variation: z.number().int().min(0).max(1000).optional(),
  backgrounds: z
    .array(z.object({ id: z.string().max(64), name: z.string().max(80), category: z.string().max(32) }))
    .max(60)
    .optional(),
});

export interface DesignSuggestion {
  title: string;
  rationale: string;
  themeColor?: (typeof THEMES)[number];
  highlightEffect?: string;
  highlightColor?: string;
  arabicFont?: string;
  translationFont?: string;
  arabicColor?: string;
  translationColor?: string;
  textStylePreset?: string;
  transition?: string;
  transitionMs?: number;
  filter?: string;
  frameBorder?: string;
  vignette?: number;
  particles?: boolean;
  layoutPreset?: (typeof LAYOUTS)[number];
  backgroundId?: string;
  overlayColor?: string;
  overlayOpacity?: number;
  elements?: Array<{ assetKey: string; x: number; y: number; scale: number; color?: string }>;
}

const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined =>
  typeof v === 'string' ? allowed.find((a) => a.toLowerCase() === v.toLowerCase()) : undefined;
const clamp = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : undefined;
const hex = (v: unknown): string | undefined => (typeof v === 'string' && HEX.test(v) ? v : undefined);

/** Keeps only values the scene engine supports. */
function sanitize(raw: Record<string, unknown>, backgroundIds: string[]): DesignSuggestion {
  const elements = Array.isArray(raw.elements)
    ? raw.elements
        .map((e) => (e && typeof e === 'object' ? (e as Record<string, unknown>) : {}))
        .map((e) => ({
          assetKey: pick(e.assetKey, DECOR_KEYS),
          x: clamp(e.x, 5, 95) ?? 50,
          y: clamp(e.y, 4, 96) ?? 15,
          scale: clamp(e.scale, 0.3, 3) ?? 1,
          color: hex(e.color),
        }))
        .filter((e): e is { assetKey: string; x: number; y: number; scale: number; color: string | undefined } => Boolean(e.assetKey))
        .slice(0, 4)
    : undefined;
  return {
    title: typeof raw.title === 'string' ? raw.title.slice(0, 60) : 'AI design',
    rationale: typeof raw.rationale === 'string' ? raw.rationale.slice(0, 400) : '',
    themeColor: pick(raw.themeColor, THEMES),
    highlightEffect: pick(raw.highlightEffect, HIGHLIGHT_EFFECTS.map((h) => h.id)),
    highlightColor: hex(raw.highlightColor),
    arabicFont: pick(raw.arabicFont, ARABIC_FONTS.map((f) => f.family)),
    translationFont: pick(raw.translationFont, TRANSLATION_FONTS.map((f) => f.family)),
    arabicColor: hex(raw.arabicColor),
    translationColor: hex(raw.translationColor),
    textStylePreset: pick(raw.textStylePreset, TEXT_STYLE_PRESETS.map((t) => t.id)),
    transition: pick(raw.transition, TRANSITION_PRESETS.map((t) => t.id)),
    transitionMs: clamp(raw.transitionMs, 0, 2000),
    filter: pick(raw.filter, FILTER_PRESETS.map((f) => f.id)),
    frameBorder: pick(raw.frameBorder, FRAMES),
    vignette: clamp(raw.vignette, 0, 90),
    particles: typeof raw.particles === 'boolean' ? raw.particles : undefined,
    layoutPreset: pick(raw.layoutPreset, LAYOUTS),
    backgroundId: pick(raw.backgroundId, backgroundIds),
    overlayColor: hex(raw.overlayColor),
    overlayOpacity: clamp(raw.overlayOpacity, 0, 0.6),
    elements,
  };
}

/** Deterministic designer used when no AI provider answers. */
export function ruleBasedSuggestion(ctx: { surahNumber: number; surahName: string; revelation: string; prompt: string; variation: number; backgrounds: Array<{ id: string; category: string }> }): DesignSuggestion {
  const p = ctx.prompt.toLowerCase();
  const has = (...words: string[]) => words.some((w) => p.includes(w));
  type Mood = 'night' | 'calm' | 'majestic' | 'minimal' | 'ramadan' | 'nature' | 'classic';
  let mood: Mood;
  if (has('night', 'tahajjud', 'qiyam', 'moon', 'dark', 'star')) mood = 'night';
  else if (has('ramadan', 'eid', 'lantern', 'celebrat')) mood = 'ramadan';
  else if (has('minimal', 'clean', 'simple', 'modern')) mood = 'minimal';
  else if (has('nature', 'green', 'garden', 'water', 'jannah', 'paradise')) mood = 'nature';
  else if (has('calm', 'peace', 'mercy', 'rahma', 'hope', 'soft', 'gentle')) mood = 'calm';
  else if (has('majest', 'power', 'judg', 'warning', 'akhirah', 'epic', 'cinematic')) mood = 'majestic';
  else {
    const rotation: Mood[] = ctx.revelation === 'madinah' ? ['classic', 'calm', 'majestic', 'nature', 'minimal'] : ['night', 'majestic', 'calm', 'classic', 'nature'];
    mood = rotation[(ctx.surahNumber + ctx.variation) % rotation.length];
  }
  const bg = (cat: string) => {
    const list = ctx.backgrounds.filter((b) => b.category.toLowerCase() === cat);
    return list.length ? list[ctx.variation % list.length].id : undefined;
  };
  const base: Record<Mood, DesignSuggestion> = {
    night: { title: 'Night Recitation', rationale: 'Deep night tones with a soft moonlit glow keep the focus on the recitation, ideal for reflective or Makki Surahs.', themeColor: 'sapphire', highlightEffect: 'glow', highlightColor: '#9CC9FF', arabicFont: 'Amiri Quran', translationFont: 'Lora', arabicColor: '#F5F1E8', textStylePreset: 'night-sky', transition: 'blur', transitionMs: 600, filter: 'night', frameBorder: 'sapphire-edge', vignette: 60, particles: true, layoutPreset: 'center', backgroundId: bg('night'), elements: [{ assetKey: 'crescent-thin', x: 80, y: 12, scale: 0.8 }] },
    calm: { title: 'Serene Mercy', rationale: 'Gentle emerald and cream with slow crossfades for a calm, hopeful mood.', themeColor: 'emerald', highlightEffect: 'fill', highlightColor: '#34D399', arabicFont: 'Scheherazade New', translationFont: 'Poppins', arabicColor: '#FFFFFF', textStylePreset: 'soft-white', transition: 'crossfade', transitionMs: 700, filter: 'soft', frameBorder: 'emerald-glow', vignette: 40, particles: false, layoutPreset: 'center', backgroundId: bg('nature'), elements: [{ assetKey: 'divider-flourish', x: 50, y: 60, scale: 1 }] },
    majestic: { title: 'Majestic Gold', rationale: 'Rich gold calligraphy, cinematic grading and a royal frame give weight to powerful Ayahs.', themeColor: 'gold', highlightEffect: 'glow', highlightColor: '#FFD700', arabicFont: 'Aref Ruqaa', translationFont: 'Cormorant Garamond', arabicColor: '#FFF4D6', textStylePreset: 'gold-gradient', transition: 'zoom', transitionMs: 550, filter: 'cinematic', frameBorder: 'royal-double', vignette: 55, particles: true, layoutPreset: 'cinematic', backgroundId: bg('masjid'), elements: [{ assetKey: 'divider-ornate', x: 50, y: 30, scale: 1 }] },
    minimal: { title: 'Modern Minimal', rationale: 'Clean sans-serif translation, plenty of space and a thin frame suit modern social feeds.', themeColor: 'teal', highlightEffect: 'underline', highlightColor: '#2DD4BF', arabicFont: 'Noto Naskh Arabic', translationFont: 'Inter', arabicColor: '#FFFFFF', textStylePreset: 'classic', transition: 'slide-up', transitionMs: 400, filter: 'none', frameBorder: 'modern-minimal', vignette: 20, particles: false, layoutPreset: 'lower-third', backgroundId: bg('luxury') },
    ramadan: { title: 'Ramadan Nights', rationale: 'Warm lantern light, crescents and golden accents for Ramadan and Eid reels.', themeColor: 'gold', highlightEffect: 'glow', highlightColor: '#F4C95D', arabicFont: 'Amiri', translationFont: 'Playfair Display', arabicColor: '#FFF4D6', textStylePreset: 'gold-glow', transition: 'crossfade', transitionMs: 600, filter: 'golden-hour', frameBorder: 'crescent-crest', vignette: 50, particles: true, layoutPreset: 'center', backgroundId: bg('night'), elements: [{ assetKey: 'lantern-hanging', x: 16, y: 14, scale: 0.9 }, { assetKey: 'lantern-hanging', x: 84, y: 14, scale: 0.9 }] },
    nature: { title: 'Garden of Reflection', rationale: 'Natural greens and soft light evoke Jannah imagery while keeping text readable.', themeColor: 'emerald', highlightEffect: 'glow', highlightColor: '#A7F3D0', arabicFont: 'Lateef', translationFont: 'Merriweather', arabicColor: '#FFFFFF', textStylePreset: 'emerald-outline', transition: 'crossfade', transitionMs: 650, filter: 'vivid', frameBorder: 'gold-thin', vignette: 45, particles: false, layoutPreset: 'center', backgroundId: bg('nature') },
    classic: { title: 'Classic Madinah', rationale: 'Traditional Naskh with a gold arabesque frame: timeless and respectful.', themeColor: 'gold', highlightEffect: 'glow', highlightColor: '#D4AF6A', arabicFont: 'Amiri Quran', translationFont: 'Lora', arabicColor: '#F5F1E8', textStylePreset: 'classic', transition: 'crossfade', transitionMs: 500, filter: 'golden-hour', frameBorder: 'arabesque-gold', vignette: 45, particles: false, layoutPreset: 'center', backgroundId: bg('masjid'), elements: [{ assetKey: 'divider-ornate', x: 50, y: 60, scale: 0.9 }] },
  };
  const s = base[mood];
  return { ...s, rationale: `${s.rationale} (Built-in designer – add an AI provider in Admin → AI / LLM for fully custom suggestions.)` };
}

designAiRouter.post('/projects/:projectId/design/ai', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const parsed = RequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid AI design request.' } });
      return;
    }
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT p.id, p.title,
              (SELECT MIN(pv.surah_number) FROM project_verses pv WHERE pv.project_id = p.id) AS surah_number,
              (SELECT MIN(pv.ayah_number) FROM project_verses pv WHERE pv.project_id = p.id) AS ayah_start,
              (SELECT MAX(pv.ayah_number) FROM project_verses pv WHERE pv.project_id = p.id) AS ayah_end
       FROM projects p WHERE p.id = ? AND p.user_id = ?`,
      [req.params.projectId, req.authUser!.userId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }
    const surahNumber = Number(rows[0].surah_number ?? 1);
    const [srows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT name_transliteration, name_english, revelation_place FROM quran_surahs WHERE surah_number = ?',
      [surahNumber],
    );
    const surahName = String(srows[0]?.name_transliteration ?? `Surah ${surahNumber}`);
    const surahEnglish = String(srows[0]?.name_english ?? '');
    const revelation = String(srows[0]?.revelation_place ?? 'makkah');
    const { prompt = '', focus = 'full', variation = 0, backgrounds = [] } = parsed.data;
    const backgroundIds = backgrounds.map((b) => b.id);

    const system = [
      'You are an expert art director for short vertical Quran recitation videos (Instagram Reels, TikTok, YouTube Shorts).',
      'Design respectfully: readable Arabic, calm motion, no music imagery, no human or animal faces, nothing frivolous.',
      'Reply with ONE JSON object only, no prose. Use ONLY these values:',
      `themeColor: ${THEMES.join('|')}`,
      `highlightEffect: ${HIGHLIGHT_EFFECTS.map((h) => h.id).join('|')}`,
      `arabicFont: ${ARABIC_FONTS.map((f) => f.family).join('|')}`,
      `translationFont: ${TRANSLATION_FONTS.map((f) => f.family).join('|')}`,
      `textStylePreset: ${TEXT_STYLE_PRESETS.map((t) => t.id).join('|')}`,
      `transition: ${TRANSITION_PRESETS.map((t) => t.id).join('|')}; transitionMs: 200-1200`,
      `filter: ${FILTER_PRESETS.map((f) => f.id).join('|')}`,
      `frameBorder: ${FRAMES.join('|')}`,
      `layoutPreset: ${LAYOUTS.join('|')}`,
      backgroundIds.length ? `backgroundId: ${backgroundIds.join('|')}` : '',
      `elements (0-3 decorative items): [{assetKey: ${DECOR_KEYS.join('|')}, x: 5-95, y: 4-96 (percent), scale: 0.3-3, color: #RRGGBB}] – keep them away from the centre text area (y 30-75).`,
      'Colours: highlightColor, arabicColor, translationColor, overlayColor as #RRGGBB; overlayOpacity 0-0.6; vignette 0-90; particles true|false.',
      'Also return "title" (max 5 words) and "rationale" (one sentence explaining the choice).',
      `Looks for inspiration: ${LOOK_PRESETS.map((l) => `${l.id}(${l.arabicFont}, ${l.textStyle}, ${l.filter}, ${l.frameBorder})`).join('; ')}.`,
    ]
      .filter(Boolean)
      .join('\n');
    const user = [
      `Surah ${surahNumber} ${surahName} (${surahEnglish}), revealed in ${revelation}, Ayahs ${rows[0].ayah_start ?? 1}-${rows[0].ayah_end ?? 1}. Project: "${String(rows[0].title).slice(0, 80)}".`,
      `Focus: ${focus === 'full' ? 'a complete design' : `only the ${focus} (other fields may be omitted)`}.`,
      prompt ? `Creator's request: "${prompt}"` : 'No extra request: choose what best fits the Surah.',
      variation ? `Give a different variation from previous suggestions (variation #${variation}).` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const result = await chatWithLlm(pool, system, user);
      const json = extractJsonObject(result.text);
      if (!json) throw new Error('The AI reply was not valid JSON.');
      res.json({ suggestion: sanitize(json, backgroundIds), engine: 'ai', provider: result.provider, model: result.model });
    } catch (err) {
      res.json({
        suggestion: ruleBasedSuggestion({ surahNumber, surahName, revelation, prompt, variation, backgrounds }),
        engine: 'rules',
        note: err instanceof Error ? err.message.slice(0, 300) : 'AI provider unavailable.',
      });
    }
  } catch (err) {
    next(err);
  }
});
