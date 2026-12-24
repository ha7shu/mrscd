import type { Bot } from "grammy";
import direct from "./direct";
import inline from "./inline";
import morse from "./morse";
import start from "./start";
import text from "./text";

export const addHandlers = (bot: Bot): void => {
  bot.use(start);
  bot.use(morse);
  bot.use(text);
  bot.use(inline);
  bot.use(direct);
};
