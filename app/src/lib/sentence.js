// Helpers for sentence tokens: furigana parsing, text rendering, and answer checking.

import { tokensOf } from "../data/sentences.js";

const KANJI = /[㐀-䶿一-鿿々]/;

// "飲[の]みます" → [{ text: "飲", rt: "の" }, { text: "みます" }]
export function parseFurigana(src) {
  const segs = [];
  let plain = "";
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "[") {
      const close = src.indexOf("]", i);
      const rt = src.slice(i + 1, close);
      let k = plain.length;
      while (k > 0 && KANJI.test(plain[k - 1])) k--;
      if (k > 0) segs.push({ text: plain.slice(0, k) });
      segs.push({ text: plain.slice(k), rt });
      plain = "";
      i = close;
    } else plain += c;
  }
  if (plain) segs.push({ text: plain });
  return segs;
}

export const surface = (jp) => parseFurigana(jp).map((s) => s.text).join("");

// The sentence as normal Japanese text, e.g. for speech.
export const sentenceText = (tokens) => tokens.map((t) => surface(t.jp) + (t.comma ? "、" : "")).join("") + "。";

// Split a sentence into its movable phrases and its fixed ending.
// A phrase is a run of words closed by a phrase particle (は/が/を/に/で/も/と/から/まで),
// or a lone time word like 毎日. Words tied together stay in one phrase: の and the
// "and" と (`glue`) hold on to both neighbours, a describing word (`pre`) to the word
// after it. The ending is everything after the last phrase particle.
export function structure(tokens) {
  let last = -1;
  tokens.forEach((t, i) => { if (t.particle) last = i; });
  const tailStart = last + 1;
  const phrases = [];
  let cur = [];
  for (let i = 0; i < tailStart; i++) {
    cur.push(i);
    const t = tokens[i];
    const next = tokens[i + 1];
    const tied = t.glue || t.pre || next?.glue;
    if (t.particle || t.comma || (next && !next.particle && !tied && i + 1 < tailStart)) { phrases.push(cur); cur = []; }
  }
  if (cur.length) phrases.push(cur);
  const tail = tokens.map((_, i) => i).slice(tailStart);
  return { phrases, tail };
}

// Words whose kanji a speech engine might read the wrong way (明日 as あす,
// 家 as うち…) are spoken from their kana reading instead.
const SPEAK_KANA = new Set(["ashita", "kinou", "ie", "nan", "nani", "nihon", "doitsujin", "kyou", "nanji"]);
const reading = (jp) => parseFurigana(jp).map((s) => s.rt ?? s.text).join("");
const spoken = (t) => (SPEAK_KANA.has(t.id) ? reading(t.jp) : surface(t.jp)) + (t.comma ? "、" : "");

export const speechText = (tokens) => tokens.map(spoken).join("") + "。";

// Slow version: a short pause after each block — 私は、コーヒーを、飲みます。
export function slowSpeechText(tokens) {
  const { phrases, tail } = structure(tokens);
  return [...phrases, tail].filter((g) => g.length).map((g) => g.map((i) => spoken(tokens[i])).join("").replace(/、$/, "")).join("、") + "。";
}

// 私は is usually optional: a sentence about "I" is right with it and without it.
// Returns the same sentence the other way round — 私は taken out if it is there, put in
// (after はい / いいえ) if the English says "I" and nothing else is the topic — or null
// when that doesn't apply (私も, 私の, "you" questions, これは …).
// `me` says what the other version does: "without" or "with" 私は.
const ANSWER_WORDS = new Set(["hai", "iie"]);
const ME = tokensOf("watashi:T wa:T");
export function otherMe({ tokens, en }) {
  const at = tokens.findIndex((t, i) => t.id === "watashi" && tokens[i + 1]?.id === "wa");
  if (at >= 0) return { me: "without", at, tokens: tokens.filter((_, i) => i !== at && i !== at + 1) };
  if (!/\bI\b/.test(en) || tokens.some((t) => t.id === "wa" || t.id === "watashi")) return null;
  const start = ANSWER_WORDS.has(tokens[0].id) ? 1 : 0;
  return { me: "with", at: start, tokens: [...tokens.slice(0, start), ...ME, ...tokens.slice(start)] };
}

// Is `order` (token indices, in the learner's order) a correct sentence? Indices past
// the end are extra tiles that don't belong in the sentence.
// Phrases before the ending may come in any order, as long as each stays intact
// and the ending stays last — that's how Japanese word order works. 私は may be left
// out (`me` in the result), except in dictation (`strict`), where it was heard.
export function checkOrder(sentence, order, { strict = false } = {}) {
  const result = matchOrder(sentence.tokens, order, strict);
  if (result.correct || strict) return result;
  const other = otherMe(sentence);
  // Only leaving it out is possible here: there are no 私は tiles to add.
  if (other?.me !== "without" || order.some((i) => i === other.at || i === other.at + 1)) return result;
  const short = matchOrder(other.tokens, order.map((i) => (i > other.at ? i - 2 : i)), false);
  return short.correct ? { ...short, me: other.me } : result;
}

function matchOrder(tokens, order, strict) {
  const exact = order.every((idx, i) => idx === i) && order.length === tokens.length;
  if (exact) return { correct: true, exact: true };
  if (strict || order.length !== tokens.length || order.some((i) => i >= tokens.length)) return { correct: false };
  const { phrases, tail } = structure(tokens);
  const tailPart = order.slice(order.length - tail.length);
  if (!tail.every((idx, i) => tailPart[i] === idx)) return { correct: false };
  // Tokens can repeat (same word twice), so compare by word id, not index.
  const key = (idxs) => idxs.map((i) => tokens[i].id).join("|");
  const remaining = phrases.map(key);
  const prefix = order.slice(0, order.length - tail.length);
  let p = 0;
  while (p < prefix.length) {
    const hit = remaining.findIndex((k) => {
      const len = k.split("|").length;
      return key(prefix.slice(p, p + len)) === k;
    });
    if (hit < 0) return { correct: false };
    p += remaining[hit].split("|").length;
    remaining.splice(hit, 1);
  }
  return { correct: remaining.length === 0, exact: false };
}

// A typed answer ("Type it instead" in the Say it exercise). Each word may be written
// in kana or as in the app (kanji), katakana and hiragana count the same, spaces and
// punctuation are ignored, and — as with the tiles — the phrases before the ending may
// come in any order. 私は may be there or not.
const plain = (s) => s.normalize("NFKC")
  .replace(/[\s、。，．,.?？!！「」・]/g, "")
  .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

function reads(tokens, order, text) {
  let ends = new Set([0]);
  for (const i of order) {
    const forms = new Set([plain(reading(tokens[i].jp)), plain(surface(tokens[i].jp))]);
    const next = new Set();
    for (const at of ends) for (const f of forms) if (text.startsWith(f, at)) next.add(at + f.length);
    if (!next.size) return false;
    ends = next;
  }
  return ends.has(text.length);
}

const orders = (groups) => (groups.length <= 1 ? [groups]
  : groups.flatMap((g, i) => orders(groups.filter((_, j) => j !== i)).map((rest) => [g, ...rest])));

export function checkTyped(sentence, typed) {
  const text = plain(typed);
  const result = matchTyped(sentence.tokens, text);
  const other = !result.correct && otherMe(sentence);
  if (!other) return result;
  const second = matchTyped(other.tokens, text);
  return second.correct ? { ...second, me: other.me } : result;
}

function matchTyped(tokens, text) {
  if (reads(tokens, tokens.map((_, i) => i), text)) return { correct: true, exact: true };
  const { phrases, tail } = structure(tokens);
  // はい / いいえ always comes first.
  const lead = phrases.length && ANSWER_WORDS.has(tokens[0].id) ? phrases[0] : [];
  const filled = phrases.filter((g) => g.length && g !== lead);
  if (filled.length > 5) return { correct: false };
  const ok = orders(filled).some((o) => reads(tokens, [...lead, ...o.flat(), ...tail], text));
  return ok ? { correct: true, exact: false } : { correct: false };
}


// Lesson explanations mark Japanese examples worth hearing with braces:
// "… right before ください: {コーヒーを二[ふた]つください} — two coffees, please."
// → [{ text }, { text, example: true }, …]
export const noteParts = (note) =>
  note.split(/\{([^}]*)\}/).map((text, i) => ({ text, example: i % 2 === 1 })).filter((p) => p.text);
export const noteExamples = (note) => noteParts(note).filter((p) => p.example).map((p) => surface(p.text));
// Without the marks and readings, for the tutor.
export const plainNote = (note) => noteParts(note).map((p) => surface(p.text)).join("");
