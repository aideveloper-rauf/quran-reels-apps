/** The colour of the app screens, kept on this device. */
export const TONES = ['emerald', 'blue', 'purple', 'amber'] as const;
export type Tone = (typeof TONES)[number];
export const TONE_KEY = 'qs.tone';
export function currentTone(): Tone {
  try {
    const t = JSON.parse(localStorage.getItem(TONE_KEY) ?? '"emerald"') as Tone;
    return TONES.includes(t) ? t : 'emerald';
  } catch {
    return 'emerald';
  }
}
export function applyTone(tone: Tone = currentTone()) {
  document.documentElement.dataset.tone = tone;
}
