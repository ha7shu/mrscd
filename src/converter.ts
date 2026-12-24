export const LETTER_SEPARATOR = "  ";
export const WORD_SEPARATOR = "   /   ";
export const TELEGRAM_MESSAGE_LIMIT = 4096;

const CHAR_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  ["a", ".-"],
  ["b", "-..."],
  ["c", "-.-."],
  ["d", "-.."],
  ["e", "."],
  ["f", "..-."],
  ["g", "--."],
  ["h", "...."],
  ["i", ".."],
  ["j", ".---"],
  ["k", "-.-"],
  ["l", ".-.."],
  ["m", "--"],
  ["n", "-."],
  ["o", "---"],
  ["p", ".--."],
  ["q", "--.-"],
  ["r", ".-."],
  ["s", "..."],
  ["t", "-"],
  ["u", "..-"],
  ["v", "...-"],
  ["w", ".--"],
  ["x", "-..-"],
  ["y", "-.--"],
  ["z", "--.."],
  ["0", "-----"],
  ["1", ".----"],
  ["2", "..---"],
  ["3", "...--"],
  ["4", "....-"],
  ["5", "....."],
  ["6", "-...."],
  ["7", "--..."],
  ["8", "---.."],
  ["9", "----."],
  ["&", ".-..."],
  ["'", ".----."],
  ["@", ".--.-."],
  [")", "-.--.-"],
  ["(", "-.--."],
  [":", "---..."],
  [",", "--..--"],
  ["=", "-...-"],
  ["!", "-.-.--"],
  [".", ".-.-.-"],
  ["-", "-....-"],
  ["+", ".-.-."],
  ['"', ".-..-."],
  ["?", "..--.."],
  ["/", "-..-."],
];

const CHAR_TO_MORSE = new Map<string, string>(CHAR_ENTRIES);
const MORSE_TO_CHAR = new Map<string, string>(CHAR_ENTRIES.map(([char, code]) => [code, char]));
MORSE_TO_CHAR.set("/", " ");
MORSE_TO_CHAR.set("|", " ");

export interface EncodeResult {
  output: string;
  unsupported: string[];
}

export interface DecodeResult {
  output: string;
  unrecognized: string[];
}

const NEEDS_ENCODE_NORMALIZE_RE = /[^\x20-\x7E\t\n\r]|`/;
const NON_ASCII_RE = /[^\x20-\x7E\t\n\r]/;
const MORSE_SYMBOL_RE = /[.\-_·•⋅∙–—―−]/;
const MORSE_ONLY_RE = /^[.\-_/|\s·•⋅∙–—―−¦]+$/;
const INLINE_SPACE_RE = /[\t ]+/;
const LINE_BREAK_RE = /\r\n?|\n/;

const normalizeForEncode = (input: string): string => {
  if (!NEEDS_ENCODE_NORMALIZE_RE.test(input)) {
    return input.toLowerCase();
  }
  return input
    .replace(/[\u200B\uFEFF]/g, "")
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/[‘’‚‛`´]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[–—―−]/g, "-")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
};

const normalizeMorseInput = (input: string): string =>
  NON_ASCII_RE.test(input)
    ? input
        .replace(/[·•⋅∙]/g, ".")
        .replace(/[–—―−]/g, "-")
        .replace(/¦/g, "|")
    : input;

const normalizeLines = (lines: string[]): string =>
  lines
    .join("\n")
    .replace(/^\n+|\n+$/g, "")
    .replace(/\n{3,}/g, "\n\n");

export const encodeDetailed = (input: string): EncodeResult => {
  const unsupported: string[] = [];
  let seenUnsupported: Set<string> | null = null;
  const lines = normalizeForEncode(input).split(LINE_BREAK_RE);
  const encodedLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      encodedLines.push("");
      continue;
    }

    const words = trimmed.split(INLINE_SPACE_RE);
    const encodedWords: string[] = [];

    for (const word of words) {
      let encodedWord = "";
      for (const char of word) {
        const morse = CHAR_TO_MORSE.get(char);
        if (morse !== undefined) {
          encodedWord += encodedWord ? `${LETTER_SEPARATOR}${morse}` : morse;
        } else {
          if (seenUnsupported === null) {
            seenUnsupported = new Set<string>();
          }
          if (!seenUnsupported.has(char)) {
            seenUnsupported.add(char);
            unsupported.push(char);
          }
        }
      }
      if (encodedWord) {
        encodedWords.push(encodedWord);
      }
    }

    encodedLines.push(encodedWords.join(WORD_SEPARATOR));
  }

  return {
    output: normalizeLines(encodedLines),
    unsupported,
  };
};

export const encode = (input: string): string => encodeDetailed(input).output;

export const decodeDetailed = (input: string): DecodeResult => {
  const unrecognized: string[] = [];
  let seenUnrecognized: Set<string> | null = null;
  const lines = normalizeMorseInput(input).split(LINE_BREAK_RE);
  const decodedLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      decodedLines.push("");
      continue;
    }

    // Allow word separators glued to adjacent symbols, e.g. ".../---"
    const spacedLine = trimmed.replace(/([/|])/g, " $1 ");
    const tokens = spacedLine.split(INLINE_SPACE_RE);
    const words: string[] = [];
    let currentWord = "";

    for (const token of tokens) {
      if (!token) continue;
      const decoded = MORSE_TO_CHAR.get(token) ?? MORSE_TO_CHAR.get(token.replace(/_/g, "-"));
      if (decoded === " ") {
        if (currentWord) {
          words.push(currentWord);
          currentWord = "";
        }
      } else if (decoded !== undefined) {
        currentWord += decoded;
      } else {
        if (seenUnrecognized === null) {
          seenUnrecognized = new Set<string>();
        }
        if (!seenUnrecognized.has(token)) {
          seenUnrecognized.add(token);
          unrecognized.push(token);
        }
        currentWord += token;
      }
    }

    if (currentWord) {
      words.push(currentWord);
    }

    decodedLines.push(words.join(" "));
  }

  return {
    output: normalizeLines(decodedLines),
    unrecognized,
  };
};

export const decode = (input: string): string => decodeDetailed(input).output;

export const looksLikeMorse = (input: string): boolean => {
  const trimmed = input.trim();
  return trimmed.length > 0 && MORSE_SYMBOL_RE.test(trimmed) && MORSE_ONLY_RE.test(trimmed);
};

const isHighSurrogate = (code: number): boolean => code >= 0xd800 && code <= 0xdbff;
const isLowSurrogate = (code: number): boolean => code >= 0xdc00 && code <= 0xdfff;

const adjustSurrogateBoundary = (text: string, index: number): number => {
  if (
    index > 0 &&
    index < text.length &&
    isHighSurrogate(text.charCodeAt(index - 1)) &&
    isLowSurrogate(text.charCodeAt(index))
  ) {
    return index > 1 ? index - 1 : index + 1;
  }
  return index;
};

export const splitMessage = (text: string, maxLength = TELEGRAM_MESSAGE_LIMIT): string[] => {
  if (maxLength <= 0) {
    throw new RangeError("maxLength must be greater than 0");
  }
  if (text.length <= maxLength) {
    return [text];
  }

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf("\n", maxLength);
    if (splitAt <= 0) {
      splitAt = remaining.lastIndexOf(" ", maxLength);
    }
    if (splitAt <= 0) {
      splitAt = adjustSurrogateBoundary(remaining, maxLength);
    }

    const chunk = remaining.slice(0, splitAt).trimEnd();
    if (chunk) {
      chunks.push(chunk);
    }
    remaining = remaining.slice(splitAt).trimStart();
  }

  if (remaining) {
    chunks.push(remaining);
  }

  return chunks;
};
