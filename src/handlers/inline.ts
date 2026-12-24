import { createHash } from "node:crypto";
import { Composer } from "grammy";
import type { InlineQueryResultArticle } from "grammy/types";
import { decode, encode, looksLikeMorse, TELEGRAM_MESSAGE_LIMIT } from "../converter";
import { escapeHtml, truncateText } from "./utils";

const composer = new Composer();

const INLINE_CACHE_SECONDS = 300;
const DESCRIPTION_PREVIEW_LIMIT = 80;
const MORSE_PREFIXES = new Set(["m", "mrs", "morse"]);
const TEXT_PREFIXES = new Set(["t", "txt", "text"]);

const makeResultId = (kind: string, value: string): string =>
  createHash("sha256").update(`${kind}:${value}`).digest("hex").slice(0, 32);

const preview = (text: string): string =>
  truncateText(text.replace(/\s+/g, " ").trim(), DESCRIPTION_PREVIEW_LIMIT);

const buildMorseResult = (input: string): InlineQueryResultArticle | null => {
  const result = encode(input);
  if (!result) return null;

  const formatted = `<code>${escapeHtml(result)}</code>`;
  if (formatted.length > TELEGRAM_MESSAGE_LIMIT) return null;

  return {
    id: makeResultId("morse", result),
    type: "article",
    title: "Converted to Morse code",
    description: preview(result),
    input_message_content: {
      message_text: formatted,
      parse_mode: "HTML",
    },
  };
};

const buildTextResult = (input: string): InlineQueryResultArticle | null => {
  const result = decode(input);
  if (!result || result.length > TELEGRAM_MESSAGE_LIMIT) return null;

  return {
    id: makeResultId("text", result),
    type: "article",
    title: "Converted to text",
    description: preview(result),
    input_message_content: {
      message_text: result,
    },
  };
};

composer.on("inline_query", async (ctx) => {
  const rawQuery = ctx.inlineQuery.query.trim();
  if (!rawQuery) {
    await ctx.answerInlineQuery([], { cache_time: INLINE_CACHE_SECONDS });
    return;
  }

  const firstSpace = rawQuery.search(/\s/);
  const hasExplicitPrefix = firstSpace !== -1;
  const maybeMethod = hasExplicitPrefix ? rawQuery.slice(0, firstSpace).toLowerCase() : "";
  const rest = hasExplicitPrefix ? rawQuery.slice(firstSpace).trim() : "";

  const results: InlineQueryResultArticle[] = [];

  if (MORSE_PREFIXES.has(maybeMethod)) {
    const morse = rest ? buildMorseResult(rest) : null;
    if (morse) results.push(morse);
  } else if (TEXT_PREFIXES.has(maybeMethod)) {
    const text = rest ? buildTextResult(rest) : null;
    if (text) results.push(text);
  } else if (looksLikeMorse(rawQuery)) {
    const text = buildTextResult(rawQuery);
    const morse = buildMorseResult(rawQuery);
    if (text) results.push(text);
    if (morse) results.push(morse);
  } else {
    const morse = buildMorseResult(rawQuery);
    if (morse) results.push(morse);
  }

  await ctx.answerInlineQuery(results, { cache_time: INLINE_CACHE_SECONDS });
});

export default composer;
