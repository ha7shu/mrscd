import { Composer, InlineKeyboard } from "grammy";
import { encode, WORD_SEPARATOR } from "../converter";

const composer = new Composer();
const HEY_MORSE = encode("hey");

const HELP_TEXT = [
  "Hey there! I can convert text to Morse code and vice-versa.",
  "",
  "<b>Commands:</b>",
  "/morse <i>text</i> — convert text to Morse code",
  "/text <i>morse</i> — convert Morse code to text",
  "/help — show this help message",
  "",
  "You can also reply to any text message or captioned media with /morse or /text.",
  "In private chat, you can send text or Morse code directly and I'll auto-detect it!",
  "",
  "<b>Inline mode:</b>",
  "Type <code>@mrscdbot</code> in any chat followed by text or Morse code (auto-detected), or use a prefix:",
  "<code>@mrscdbot [m|mrs|morse] text</code>",
  "<code>@mrscdbot [t|txt|text] morse</code>",
].join("\n");

const HELP_KEYBOARD = new InlineKeyboard()
  .url("Morse Code Chat", "https://t.me/MorseCodeChat")
  .row()
  .url("Source Code", "https://github.com/rojserbest/mrscd");

composer.command("start", async (ctx) => {
  if (ctx.chat.type === "private") {
    await ctx.reply(HELP_TEXT, {
      parse_mode: "HTML",
      reply_markup: HELP_KEYBOARD,
    });
    return;
  }

  const encodedName = encode(ctx.from?.first_name ?? "");
  const greeting = encodedName ? `${HEY_MORSE}${WORD_SEPARATOR}${encodedName}` : HEY_MORSE;
  await ctx.reply(`<code>${greeting}</code>`, { parse_mode: "HTML" });
});

composer.command("help", async (ctx) => {
  await ctx.reply(HELP_TEXT, {
    parse_mode: "HTML",
    reply_markup: HELP_KEYBOARD,
  });
});

export default composer;
