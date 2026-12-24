import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Context } from "grammy";
import {
  decode,
  decodeDetailed,
  encode,
  encodeDetailed,
  LETTER_SEPARATOR,
  looksLikeMorse,
  splitMessage,
  WORD_SEPARATOR,
} from "../src/converter";
import { escapeHtml, extractCommandInput, truncateText } from "../src/handlers/utils";

describe("encode / decode", () => {
  it("encodes and decodes simple words and spaces", () => {
    const encoded = encode("SOS hello world");
    assert.equal(
      encoded,
      [
        ["...", "---", "..."].join(LETTER_SEPARATOR),
        ["....", ".", ".-..", ".-..", "---"].join(LETTER_SEPARATOR),
        [".--", "---", ".-.", ".-..", "-.."].join(LETTER_SEPARATOR),
      ].join(WORD_SEPARATOR),
    );
    assert.equal(decode(encoded), "sos hello world");
  });

  it("uses distinct Morse codes for '=' and '-'", () => {
    assert.equal(encode("="), "-...-");
    assert.equal(encode("-"), "-....-");
    assert.notEqual(encode("="), encode("-"));
    assert.equal(decode("-...-"), "=");
    assert.equal(decode("-....-"), "-");
    assert.equal(decode(encode("a=b-c")), "a=b-c");
  });

  it("round-trips all supported letters, digits, and punctuation", () => {
    const sample = "abcdefghijklmnopqrstuvwxyz0123456789&'@)(:,=!.+-?\"/";
    const encoded = encode(sample);
    assert.equal(decode(encoded), sample);
  });

  it("round-trips slash surrounded by spaces", () => {
    assert.equal(decode(encode("a / b")), "a / b");
  });

  it("normalizes diacritics, curly quotes, and dashes on encode", () => {
    assert.equal(decode(encode("café naïve — ‘hi’ “yo”")), "cafe naive - 'hi' \"yo\"");
  });

  it("normalizes ASCII backtick consistently without requiring non-ASCII characters", () => {
    assert.equal(encode("`"), encode("'"));
    assert.equal(decode(encode("`hi`")), "'hi'");
  });

  it("strips zero-width spaces and BOM without splitting words", () => {
    assert.equal(encode("foo\u200Bbar"), encode("foobar"));
    assert.equal(encode("\uFEFFhi"), encode("hi"));
  });

  it("preserves newlines on encode and decode", () => {
    const encoded = encode("hi\nbye\n\nthere");
    assert.equal(decode(encoded), "hi\nbye\n\nthere");
  });

  it("skips unsupported characters and reports them instead of returning empty", () => {
    const result = encodeDetailed("hi 😊 😊 !");
    assert.equal(result.output, `....${LETTER_SEPARATOR}..${WORD_SEPARATOR}-.-.--`);
    assert.deepEqual(result.unsupported, ["😊"]);
  });

  it("returns empty output with unsupported list when nothing is encodable", () => {
    const result = encodeDetailed("🚀✨");
    assert.equal(result.output, "");
    assert.deepEqual(result.unsupported, ["🚀", "✨"]);
  });

  it("normalizes unicode dot/dash variants and glued separators on decode", () => {
    assert.equal(decode("···· · ·–·· ·–·· –––/·–– ––– ·–· ·–·· –··"), "hello world");
    assert.equal(decode("... ___ ..."), "sos");
    assert.equal(decode("... | ---"), "s o");
  });

  it("leaves unrecognized tokens intact and reports them", () => {
    const result = decodeDetailed(".... .. ..--..");
    assert.equal(result.output, "hi?");
    assert.deepEqual(result.unrecognized, []);

    const bad = decodeDetailed(".... .. ........ xyz");
    assert.equal(bad.output, "hi........xyz");
    assert.deepEqual(bad.unrecognized, ["........", "xyz"]);
  });

  it("does not collide with Object.prototype property names", () => {
    assert.equal(decode("constructor toString __proto__"), "constructortoString__proto__");
    const encoded = encodeDetailed("a");
    assert.deepEqual(encoded.unsupported, []);
  });
});

describe("looksLikeMorse", () => {
  it("recognizes valid Morse strings including unicode variants", () => {
    assert.equal(looksLikeMorse("... --- ..."), true);
    assert.equal(looksLikeMorse("··· ––– ···"), true);
    assert.equal(looksLikeMorse("."), true);
    assert.equal(looksLikeMorse("-"), true);
    assert.equal(looksLikeMorse(".- / -..."), true);
  });

  it("rejects empty strings, plain text, and separators only", () => {
    assert.equal(looksLikeMorse(""), false);
    assert.equal(looksLikeMorse("   "), false);
    assert.equal(looksLikeMorse("/ |"), false);
    assert.equal(looksLikeMorse("hello world"), false);
    assert.equal(looksLikeMorse("-hello"), false);
  });
});

describe("splitMessage", () => {
  it("returns single chunk when within limit", () => {
    assert.deepEqual(splitMessage("hello", 10), ["hello"]);
  });

  it("prefers splitting at newlines and spaces", () => {
    assert.deepEqual(splitMessage("line1\nline2\nline3", 11), ["line1\nline2", "line3"]);
    assert.deepEqual(splitMessage("aaa bbb ccc", 7), ["aaa bbb", "ccc"]);
  });

  it("hard-splits words longer than maxLength", () => {
    assert.deepEqual(splitMessage("abcdefghij", 4), ["abcd", "efgh", "ij"]);
  });

  it("does not split surrogate pairs when hard-splitting", () => {
    assert.deepEqual(splitMessage("a😊b", 2), ["a", "😊", "b"]);
    assert.deepEqual(splitMessage("😊a", 1), ["😊", "a"]);
  });

  it("throws on non-positive maxLength", () => {
    assert.throws(() => splitMessage("hello", 0), RangeError);
  });
});

describe("truncateText", () => {
  it("returns text unchanged when within limit", () => {
    assert.equal(truncateText("hello", 5), "hello");
    assert.equal(truncateText("hello", 0), "");
  });

  it("truncates without splitting surrogate pairs or ZWJ emoji sequences", () => {
    assert.equal(truncateText("a😊b", 3), "a…");
    assert.equal(truncateText("😊😊", 2), "…");
    assert.equal(truncateText("a👨‍👩‍👧b", 9), "a…");
    assert.equal(truncateText("a👨‍👩‍👧b", 10), "a👨‍👩‍👧b");
  });
});

describe("extractCommandInput", () => {
  const makeCtx = (match: string, reply?: { text?: string; caption?: string }): Context =>
    ({
      match,
      message: reply ? { reply_to_message: reply } : undefined,
    }) as unknown as Context;

  it("prefers explicit command arguments over reply_to_message", () => {
    assert.equal(extractCommandInput(makeCtx(" hello ", { text: "ignored" })), "hello");
    assert.equal(extractCommandInput(makeCtx("hello", {})), "hello");
  });

  it("falls back to reply_to_message text or caption when no argument is given", () => {
    assert.equal(extractCommandInput(makeCtx("   ", { text: " replied " })), "replied");
    assert.equal(extractCommandInput(makeCtx("", { caption: " captioned " })), "captioned");
    assert.equal(extractCommandInput(makeCtx("", {})), "");
  });
});

describe("escapeHtml", () => {
  it("escapes HTML special characters", () => {
    assert.equal(escapeHtml("<a & b>"), "&lt;a &amp; b&gt;");
  });
});
