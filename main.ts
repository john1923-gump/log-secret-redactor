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

const KEY_PATTERN = /(?:sk|pk|mfk)_[\w-]{12,}/g;
const CARD_PATTERN = /\b(?:\d{4}[- ]?){3}\d{4}\b/g;

// Byte classes of the e-mail pattern: local part [A-Za-z0-9._%+-], domain
// [A-Za-z0-9.-], last part [A-Za-z].
function isLocalByte(code) {
  return (code >= 97 && code <= 122) || (code >= 65 && code <= 90) ||
    (code >= 48 && code <= 57) || code === 46 || code === 95 ||
    code === 37 || code === 43 || code === 45;
}

function isDomainByte(code) {
  return (code >= 97 && code <= 122) || (code >= 65 && code <= 90) ||
    (code >= 48 && code <= 57) || code === 46 || code === 45;
}

function isLetterByte(code) {
  return (code >= 97 && code <= 122) || (code >= 65 && code <= 90);
}

// Returns the same text as
//   text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL]')
// The regular expression backtracks over long words that hold no "@", which
// costs most of the run time on a log, so this walks from one "@" to the next
// instead. For each "@" it takes the longest run of local-part bytes just
// before it (never reaching back past the end of the previous match), then
// the longest run of domain bytes after it, then the right-most dot in that
// run with at least two letters straight after it; the dot needs at least one
// domain byte before it because the domain part requires one or more.
function replaceEmails(text) {
  const length = text.length;
  let pieces = null;
  let copiedTo = 0;
  let position = 0;
  for (;;) {
    const at = text.indexOf('@', position);
    if (at < 0) break;
    let start = at - 1;
    while (start >= position && isLocalByte(text.charCodeAt(start))) start--;
    start++;
    if (start === at) {
      position = at + 1;
      continue;
    }
    // One walk over the domain run: each dot with at least one domain byte
    // before it is followed through its letters; the right-most such dot that
    // is followed by two or more letters sets the end of the match.
    let matchEnd = -1;
    let i = at + 1;
    while (i < length && isDomainByte(text.charCodeAt(i))) {
      if (text.charCodeAt(i) === 46 && i > at + 1) {
        let j = i + 1;
        while (j < length && isLetterByte(text.charCodeAt(j))) j++;
        if (j - i >= 3) matchEnd = j;
        i = j;
      } else {
        i++;
      }
    }
    if (matchEnd < 0) {
      position = at + 1;
      continue;
    }
    if (pieces === null) pieces = [];
    if (start > copiedTo) pieces.push(text.slice(copiedTo, start));
    pieces.push('[EMAIL]');
    copiedTo = matchEnd;
    position = matchEnd;
  }
  if (pieces === null) return text;
  if (copiedTo < length) pieces.push(text.slice(copiedTo));
  return pieces.join('');
}

const text = readFileSync(inputPath, 'latin1');
const withoutKeys = text.replace(KEY_PATTERN, '[KEY]');
const withoutEmails = replaceEmails(withoutKeys);
const redacted = withoutEmails.replace(CARD_PATTERN, '[CARD]');
writeFileSync(outputPath, redacted, 'latin1');
