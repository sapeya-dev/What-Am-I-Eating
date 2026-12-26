/**
 * Sanitizes plain speech text for SSML-based neural TTS providers (such as Edge TTS)
 * so product names containing "&", "<", ">", quotes, or control chars never break synthesis.
 */
export function sanitizeTtsTextForSsml(input: string): string {
  const cleaned = input
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned
    .replace(/&/g, ' and ')
    .replace(/[<>"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function selectEdgeVoiceForLanguage(language: 'en' | 'ta'): string {
  return language === 'ta' ? 'ta-IN-PallaviNeural' : 'en-US-AriaNeural';
}

/**
 * Truncates speech text cleanly at a sentence or word boundary so TTS providers
 * never reject long nutrition explanations with HTTP 400.
 */
export function truncateForTts(input: string, maxChars = 580): string {
  const clean = input.replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxChars) return clean;
  const slice = clean.slice(0, maxChars);
  const lastSentenceEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
    slice.lastIndexOf('। '),
  );
  if (lastSentenceEnd >= Math.floor(maxChars * 0.5)) {
    return slice.slice(0, lastSentenceEnd + 1).trim();
  }
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace >= Math.floor(maxChars * 0.5)) {
    return slice.slice(0, lastSpace).trim();
  }
  return slice.trim();
}

