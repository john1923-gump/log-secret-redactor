// Log secret redactor: masks API keys, e-mail addresses and 16-digit card
// numbers in a log file, in the brief's order, and writes the result.
//
// The three patterns are JavaScript regular expressions applied to the whole
// text with a global replace, in order: keys, then e-mails on the text with
// keys replaced, then cards on the text with both replaced.
//
// The input is valid UTF-8 and every character any pattern names is ASCII,
// so the file can be handled as raw bytes (a latin1 string keeps one byte per
// code unit) and written back byte for byte, which avoids decoding and
// re-encoding multi-byte characters.

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The grader mounts one log per run: the single .in file in the input folder.
const entries = readdirSync(inputDir);
let inputName = null;
for (let i = 0; i < entries.length; i++) {
  if (entries[i].endsWith('.in')) {
    inputName = entries[i];
    break;
  }
}
if (inputName === null) inputName = entries[0];

const inputPath = inputDir + '/' + inputName;
const outputName = inputName.replace(/\.in$/, '.out');
const outputPath = outputDir + '/' + outputName;

const KEY_PATTERN = /(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g;
const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const CARD_PATTERN = /\b(?:\d{4}[- ]?){3}\d{4}\b/g;

const text = readFileSync(inputPath, 'latin1');
const redacted = text
  .replace(KEY_PATTERN, '[KEY]')
  .replace(EMAIL_PATTERN, '[EMAIL]')
  .replace(CARD_PATTERN, '[CARD]');
writeFileSync(outputPath, redacted, 'latin1');
