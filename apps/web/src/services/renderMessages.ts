/** Render errors in plain language (technical details stay in the server logs). */
export function friendlyRenderError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('verification')) return 'The project needs a passing check before it can be exported. Run the check and try again.';
  if (m.includes('cancel')) return 'This export was cancelled.';
  if (m.includes('ffmpeg') || m.includes('browser') || m.includes('chrome') || m.includes('credentials') || m.includes('storage'))
    return 'The video could not be created because of a problem on our side. Please try again in a few minutes.';
  if (m.includes('audio') || m.includes('recitation')) return 'The recitation audio could not be loaded. Choose the recitation again and retry.';
  return 'The video could not be created. Please try again.';
}
