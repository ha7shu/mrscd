import type { Context } from "grammy";
import { decodeDetailed, encodeDetailed, splitMessage, TELEGRAM_MESSAGE_LIMIT } from "../converter";

const CODE_OPEN = "<code>";
const CODE_CLOSE = "</code>";
const HTML_TAG_OVERHEAD = CODE_OPEN.length + CODE_CLOSE.length;

const HTML_SPECIAL_RE = /[&<>]/;
const GRAPHEME_SEGMENTER = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export const escapeHtml = (text: string): string =>
  HTML_SPECIAL_RE.test(text)
    ? text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    : text;

export const truncateText = (text: string, maxLength: number): string => {
  if (maxLength <= 0) return "";
  if (text.length <= maxLength) return text;

  const budget = maxLength - 1;
  let end = 0;
  for (const { segment, index } of GRAPHEME_SEGMENTER.segment(text)) {
    const nextEnd = index + segment.length;
    if (nextEnd > budget) break;
    end = nextEnd;
  }

  return `${text.slice(0, end)}…`;
};

export const extractCommandInput = (ctx: Context): string => {
  if (typeof ctx.match === "string") {
    const arg = ctx.match.trim();
    if (arg) {
      return arg;
    }
  }

  const reply = ctx.message?.reply_to_message;
  if (reply) {
    return (reply.text ?? reply.caption ?? "").trim();
  }

  return "";
};

const formatListNote = (label: string, items: string[]): string => {
  const MAX_DISPLAY = 10;
  const MAX_ITEM_LENGTH = 20;
  const shown = items
    .slice(0, MAX_DISPLAY)
    .map((item) => escapeHtml(truncateText(item, MAX_ITEM_LENGTH)));
  const extra = items.length > MAX_DISPLAY ? ` (+${items.length - MAX_DISPLAY} more)` : "";
  return `\n\n<i>${label}: ${shown.join(", ")}${extra}</i>`;
};

const splitForHtmlCode = (rawText: string, maxLength: number): string[] => {
  const roughChunks = splitMessage(rawText, maxLength);
  const result: string[] = [];

  for (const chunk of roughChunks) {
    if (escapeHtml(chunk).length <= maxLength) {
      result.push(chunk);
    } else {
      // Split further if HTML entity expansion pushed this chunk over the limit.
      let buffer = "";
      for (const char of chunk) {
        if (escapeHtml(buffer + char).length > maxLength && buffer.length > 0) {
          result.push(buffer);
          buffer = char;
        } else {
          buffer += char;
        }
      }
      if (buffer) {
        result.push(buffer);
      }
    }
  }

  return result;
};

const replyFormatted = async (
  ctx: Context,
  text: string,
  options: { monospace?: boolean; note?: string } = {},
): Promise<void> => {
  const { monospace = false, note = "" } = options;
  const overhead = (monospace ? HTML_TAG_OVERHEAD : 0) + note.length;
  const maxBodyLength = Math.max(1, TELEGRAM_MESSAGE_LIMIT - overhead);
  const chunks = splitForHtmlCode(text, maxBodyLength);

  for (let i = 0; i < chunks.length; i++) {
    const escaped = escapeHtml(chunks[i]);
    const body = monospace ? `${CODE_OPEN}${escaped}${CODE_CLOSE}` : escaped;
    const isLast = i === chunks.length - 1;
    await ctx.reply(isLast ? `${body}${note}` : body, {
      parse_mode: "HTML",
      ...(i === 0 && ctx.message
        ? {
            reply_parameters: {
              message_id: ctx.message.message_id,
              allow_sending_without_reply: true,
            },
          }
        : {}),
    });
  }
};

export const replyEncodedMorse = async (ctx: Context, input: string): Promise<void> => {
  const { output, unsupported } = encodeDetailed(input);
  if (!output) {
    const detail =
      unsupported.length > 0 ? formatListNote("Unsupported characters", unsupported) : "";
    await ctx.reply(`No supported characters found to convert to Morse code.${detail}`, {
      parse_mode: "HTML",
    });
    return;
  }

  const note =
    unsupported.length > 0 ? formatListNote("Skipped unsupported characters", unsupported) : "";
  await replyFormatted(ctx, output, { monospace: true, note });
};

export const replyDecodedText = async (ctx: Context, input: string): Promise<void> => {
  const { output, unrecognized } = decodeDetailed(input);
  if (!output) {
    await ctx.reply("No Morse code found to convert to text.");
    return;
  }

  const note =
    unrecognized.length > 0 ? formatListNote("Unrecognized tokens left as-is", unrecognized) : "";
  await replyFormatted(ctx, output, { note });
};
