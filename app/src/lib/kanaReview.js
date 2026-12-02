import { HIRAGANA, KATAKANA } from "../data/kana.js";
import { LEXICON } from "../data/sentences.js";
import { parseFurigana, surface } from "./sentence.js";
import { shuffle } from "./srs.js";

// Exercises for the basic kana: the app checks the answer instead of the learner
// rating themself. Wrong answers are the characters people actually mix up.

const ROMAJI = Object.fromEntries([...HIRAGANA, ...KATAKANA]);

// Look-alikes, most confusable first.
const LOOKALIKES = {
  あ: "おめぬ", い: "りこ", う: "つらえ", え: "んうそ", お: "あわす",
  か: "やちな", き: "さちま", く: "へしつ", け: "はほに", こ: "いにて",
  さ: "ちきそ", し: "つもく", す: "むおま", せ: "さやち", そ: "てろん",
  た: "なにこ", ち: "さらろ", つ: "うして", て: "そつと", と: "てこく",
  な: "たはま", に: "こけた", ぬ: "めねあ", ね: "れわぬ", の: "めあお",
  は: "ほけま", ひ: "いふへ", ふ: "らうひ", へ: "くひし", ほ: "はけま",
  ま: "もほよ", み: "よめゆ", む: "すおな", め: "ぬのあ", も: "しまと",
  や: "かゆせ", ゆ: "よやい", よ: "まはゆ",
  ら: "うちろ", り: "いうけ", る: "ろらそ", れ: "わねぬ", ろ: "るらそ",
  わ: "れねぬ", を: "ちきと", ん: "えそし",
  ア: "マヤフ", イ: "トノヒ", ウ: "ワフク", エ: "ユコニ", オ: "ホキネ",
  カ: "ナヤク", キ: "オチテ", ク: "ケタワ", ケ: "クナチ", コ: "ユロエ",
  サ: "セヤナ", シ: "ツミン", ス: "ヌラフ", セ: "サヤヒ", ソ: "ンリツ",
  タ: "クヌケ", チ: "テキナ", ツ: "シソン", テ: "チラヲ", ト: "イヒホ",
  ナ: "メチオ", ニ: "ミエコ", ヌ: "スメヲ", ネ: "ホスオ", ノ: "メソリ",
  ハ: "ルソヘ", ヒ: "セトイ", フ: "ワヲス", ヘ: "ハノク", ホ: "オネト",
  マ: "アムヤ", ミ: "シニツ", ム: "マスア", メ: "ナヌノ", モ: "テヒニ",
  ヤ: "セカマ", ユ: "コエヨ", ヨ: "ユコヲ",
  ラ: "テフヲ", リ: "ソノル", ル: "レハリ", レ: "ルノヘ", ロ: "コヨユ",
  ワ: "ウフク", ヲ: "フラヨ", ン: "ソシツ",
};
// Characters that sound the same: never offered together when listening.
const SAME_SOUND = { お: "を", を: "お", オ: "ヲ", ヲ: "オ" };

const sameScript = (a, b) => HIRAGANA.some(([c]) => c === a) === HIRAGANA.some(([c]) => c === b);

// Up to three wrong answers for `ch`: look-alikes first (preferring ones already
// studied), then other studied characters of the same script.
function distractors(ch, studied) {
  const look = [...(LOOKALIKES[ch] ?? "")].filter((c) => c !== ch && ROMAJI[c]);
  const known = look.filter((c) => studied.has(c));
  const others = shuffle([...studied].filter((c) => c !== ch && sameScript(c, ch) && !look.includes(c)));
  const fill = shuffle([...HIRAGANA, ...KATAKANA].map(([c]) => c).filter((c) => c !== ch && sameScript(c, ch)));
  const out = [];
  for (const c of [...known, ...look, ...others, ...fill]) {
    if (out.length === 3) break;
    if (c === SAME_SOUND[ch] || out.includes(c)) continue;
    if (out.some((o) => ROMAJI[o] === ROMAJI[c]) || ROMAJI[c] === ROMAJI[ch]) continue;
    out.push(c);
  }
  return out;
}

const tag = () => Math.random().toString(36).slice(2, 7);

// See the kana → pick its sound.
export function readCard(item, studied) {
  const [ch, ro] = item;
  return { mc: "read", item, key: `${ch}-read-${tag()}`, show: ch, say: ch,
    options: shuffle([{ label: ro, correct: true }, ...distractors(ch, studied).map((c) => ({ label: ROMAJI[c] }))]) };
}

// Hear the sound → pick the kana.
export function hearCard(item, studied) {
  const [ch, ro] = item;
  return { mc: "hear", item, key: `${ch}-hear-${tag()}`, say: ch,
    options: shuffle([{ label: ch, sub: ro, correct: true }, ...distractors(ch, studied).map((c) => ({ label: c, sub: ROMAJI[c] }))]) };
}

// Words from the lessons that are written with basic kana only, by their kana reading.
const WORDS = Object.values(LEXICON)
  .filter((w) => !w.particle && !w.glue)
  .map((w) => {
    const kana = parseFurigana(w.jp).map((s) => s.rt ?? s.text).join("");
    return { kana, text: surface(w.jp), en: w.en };
  })
  .filter((w) => w.kana.length >= 2 && w.kana.length <= 5 && [...w.kana].every((c) => ROMAJI[c]))
  .filter((w, i, a) => a.findIndex((o) => o.kana === w.kana) === i);

const romajiOf = (kana) => [...kana].map((c) => ROMAJI[c]).join("");

// Read a short word that contains `item`: the wrong answers swap that character for
// a look-alike. Only words made entirely of studied characters. Null if none fits.
export function wordCard(item, studied) {
  const [ch] = item;
  const fits = WORDS.filter((w) => w.kana.includes(ch) && [...w.kana].every((c) => studied.has(c)));
  if (!fits.length) return null;
  const w = shuffle(fits)[0];
  const right = romajiOf(w.kana);
  const wrong = distractors(ch, studied)
    .map((c) => romajiOf(w.kana.replace(ch, c)))
    .filter((r, i, a) => r !== right && a.indexOf(r) === i)
    .slice(0, 3);
  if (wrong.length < 2) return null;
  return { mc: "word", item, key: `${ch}-word-${tag()}`, show: w.kana, say: w.text, en: w.en,
    options: shuffle([{ label: right, correct: true }, ...wrong.map((label) => ({ label }))]) };
}

// The exercise for one reading ("rec") review of `item`, by how well it is known:
// shaky characters are read; known ones are heard, or read inside a word.
export function recCard(item, box, studied) {
  const r = Math.random();
  if (box >= 2 && r < 0.4) return wordCard(item, studied) ?? hearCard(item, studied);
  if (box >= 1 && r < 0.7) return hearCard(item, studied);
  return readCard(item, studied);
}
