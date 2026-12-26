import assert from 'node:assert/strict';
import test from 'node:test';
import {
  sanitizeTtsTextForSsml,
  selectEdgeVoiceForLanguage,
  truncateForTts,
} from './ttsSanitizer.ts';

test('sanitizes ampersands, angle brackets, quotes, and control chars safely for SSML', () => {
  assert.equal(
    sanitizeTtsTextForSsml('Idli & Sambar <fresh> "warm" \u0000\n  good!'),
    'Idli and Sambar fresh warm good!',
  );
  assert.equal(sanitizeTtsTextForSsml('  வணக்கம் & நன்றி  '), 'வணக்கம் and நன்றி');
  assert.equal(sanitizeTtsTextForSsml(''), '');
});

test('selects crisp neural voices for English and Tamil', () => {
  assert.equal(selectEdgeVoiceForLanguage('ta'), 'ta-IN-PallaviNeural');
  assert.equal(selectEdgeVoiceForLanguage('en'), 'en-US-AriaNeural');
});

test('truncates long TTS messages cleanly at sentence or word boundary', () => {
  assert.equal(truncateForTts('Short message.', 50), 'Short message.');
  assert.equal(
    truncateForTts('First sentence is clear. Second sentence has extra details here.', 38),
    'First sentence is clear.',
  );
  const longWordy = 'This food has very high added sugar and sodium content across the serving';
  const cut = truncateForTts(longWordy, 40);
  assert.ok(cut.length <= 40, `Expected <=40 chars, got ${cut.length}`);
  assert.ok(!cut.endsWith('sod'), `Should not split mid-word: ${cut}`);
});
