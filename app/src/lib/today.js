import { storage } from "./storage.js";
import { todayKey } from "./srs.js";
import { HIRAGANA, KATAKANA, KANA_ROWS } from "../data/kana.js";
import { KANA_EXTRA } from "../data/kanaExtra.js";
import { LEARNED, progressStatus } from "./progressStatus.js";

// What the learner did today, for the "Today" plan: { date, lesson, reviewed }.
export function readToday() {
  const t = storage.getJSON("today", null);
  return t?.date === todayKey() ? t : { date: todayKey() };
}

export function markToday(patch) {
  const next = { ...readToday(), ...patch };
  storage.setJSON("today", next);
  return next;
}

// Which kana directions the learner practices: read (rec), write (rcl), or both.
export const kanaDirs = () => {
  const m = storage.get("kanaMode") || "mix";
  return m === "read" ? ["rec"] : m === "write" ? ["rcl"] : ["rec", "rcl"];
};

// Kana studied before and due again, across hiragana, katakana and the marks groups:
// what the kana review in the Today plan goes through.
export function kanaDue(progress, now = Date.now()) {
  const isDue = (key) => { const st = progress[key]; return !!st && st.due <= now; };
  const basic = [...HIRAGANA, ...KATAKANA].flatMap((item) => kanaDirs().filter((d) => isDue(`${item[0]}|${d}`)).map((dir) => ({ item, dir })));
  const extra = ["hiragana", "katakana"].flatMap((script) => KANA_EXTRA[script].flatMap((group) =>
    group.items.filter((it) => isDue(`x:${it.kana}|rec`)).map((it) => ({ group, it }))));
  return { basic, extra, count: basic.length + extra.length };
}

// A character has had its turn once it was answered on a few occasions (about two or
// three days of practice), even if it isn't learned yet: then the next row comes, and
// what is still shaky keeps coming back in the reviews mixed into those sessions —
// instead of one tricky character holding the learner on the same row for weeks.
const ENOUGH_TURNS = 3;
const turns = (progress, key) => Math.max(progress[`${key}|rec`]?.n ?? 0, progress[`${key}|rcl`]?.n ?? 0);

// The next kana step, in textbook order: hiragana rows → hiragana marks & sound
// changes → katakana rows → katakana marks. The first row or group whose characters
// haven't all had their turn; once all have, the first one not learned yet. Null once
// everything is learned.
export function nextKanaStep(progress) {
  const learned = (ch) => (progress[`${ch}|rec`]?.box ?? 0) >= LEARNED;
  const hadTurn = (ch) => learned(ch) || turns(progress, ch) >= ENOUGH_TURNS;
  const groupLearned = (g) => ["learned", "mastered"].includes(progressStatus(g.items, (it) => `x:${it.kana}|rec`, progress).state);
  const groupHadTurn = (g) => groupLearned(g) || g.items.every((it) => turns(progress, `x:${it.kana}`) >= ENOUGH_TURNS);
  return findKanaStep(hadTurn, groupHadTurn) ?? findKanaStep(learned, groupLearned);
}

function findKanaStep(done, groupDone) {
  for (const [set, chars] of [["hiragana", HIRAGANA], ["katakana", KATAKANA]]) {
    const row = KANA_ROWS.findIndex((r) => !chars.slice(r.start, r.start + r.len).every(([ch]) => done(ch)));
    if (row >= 0) {
      const r = KANA_ROWS[row];
      return { set, row, title: `${set === "hiragana" ? "Hiragana" : "Katakana"} · ${r.label} row`, sample: chars.slice(r.start, r.start + r.len).map(([ch]) => ch).join(" ") };
    }
    const group = KANA_EXTRA[set].find((g) => !groupDone(g));
    if (group) return { set, group: group.id, title: `${set === "hiragana" ? "Hiragana" : "Katakana"} · ${group.title}`, sample: group.items.slice(0, 4).map((it) => it.kana).join(" ") };
  }
  return null;
}
