import { Fragment, useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import WritePanel from "./WritePanel.jsx";
import WriteCard from "./WriteCard.jsx";
import VariantNote from "./VariantNote.jsx";
import SessionProgress from "./SessionProgress.jsx";
import TextSizeButton from "./TextSizeButton.jsx";
import { AskButton, kanaTopic, kanjiTopic } from "./AskTutor.jsx";
import { ExtraGroupList, KanaGroup } from "./KanaExtra.jsx";
import { makeExercise } from "../lib/kanaQuiz.js";
import { recCard } from "../lib/kanaReview.js";
import { kanaDue, markToday } from "../lib/today.js";
import { countsForProgress } from "../lib/progressStatus.js";
import { HIRAGANA, KATAKANA, KANA_ROWS } from "../data/kana.js";
import { KANJI } from "../data/kanji.js";
import { RTK_200, STAGE_SIZE } from "../data/rtk.js";
import { MASTER_BOX, SESSION_SIZE, shuffle, speak, stopSpeaking } from "../lib/srs.js";
import { storage } from "../lib/storage.js";
import { readingToKana } from "../lib/romaji.js";

// The kana review in the Today plan: short, about three minutes.
const KANA_REVIEW_SIZE = 12;

const SETS = {
  hiragana: { label: "Hiragana", source: HIRAGANA, kanjiLike: false },
  katakana: { label: "Katakana", source: KATAKANA, kanjiLike: false },
  kanji: { label: "Kanji", source: KANJI, kanjiLike: true },
  rtk: { label: "RTK 1–200", source: RTK_200, kanjiLike: true },
};


// Kanji readings in hiragana, with the romaji underneath when romaji is switched on.
function KanjiReading({ reading, showRomaji, className = "" }) {
  const halves = reading.split(/\s*\/\s*/);
  // Readings are stored as "on'yomi / kun'yomi"; a single part can be either kind, so it gets no label.
  if (halves.length !== 2) {
    const kana = readingToKana(reading);
    return (
      <div className={className}>
        <div className="text-stone-600">{kana ?? reading}</div>
        {showRomaji && kana && <div className="text-xs text-stone-400">{reading}</div>}
      </div>
    );
  }
  return (
    <div className={`flex items-start justify-center gap-3 ${className}`}>
      {halves.map((h, i) => {
        const kana = readingToKana(h);
        return (
          <Fragment key={i}>
            {i === 1 && <span className="text-stone-300">/</span>}
            <div className="flex flex-col items-center leading-tight">
              <span className="text-stone-600">{kana ?? h}</span>
              {showRomaji && kana && <span className="text-xs text-stone-400">{h}</span>}
              <span className="text-[10px] text-stone-400 mt-0.5">{i === 0 ? "on'yomi" : "kun'yomi"}</span>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}

// Short explanation of on'yomi and kun'yomi for the Kanji tab, collapsed by default.
function ReadingsInfo() {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full max-w-sm rounded-xl bg-white border border-stone-200 text-left">
      <button onClick={() => setOpen((o) => !o)} className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-stone-600">
        Why do kanji have two readings?
        <span className="text-stone-400">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="px-3 pb-3 flex flex-col gap-2 text-xs text-stone-600 leading-relaxed">
          <p>Kanji came from China, but Japanese already had its own words. So most kanji got two kinds of reading:</p>
          <p><b>On'yomi</b> (left of the slash) — the Chinese-derived reading, mostly used when kanji combine into words: <span className="whitespace-nowrap">水曜日 <i>sui</i>-youbi</span> (Wednesday).</p>
          <p><b>Kun'yomi</b> (right of the slash) — the native Japanese word, mostly used when the kanji stands alone or has hiragana attached: <span className="whitespace-nowrap">水 <i>mizu</i></span> (water), <span className="whitespace-nowrap">食べる <i>ta</i>beru</span> (to eat).</p>
          <p><b>Rule of thumb:</b> kanji on its own or with hiragana → right side. Two or more kanji together → left side. A few words are simply irregular, like 今日 (きょう).</p>
          <p className="text-stone-500">The speaker on a single kanji lets your phone's voice pick one reading, so you may hear either. In words and sentences the reading comes from context.</p>
        </div>
      )}
    </div>
  );
}

// Small colored chip that tells the learner what kind of card they're looking at.
function ModeChip({ kind }) {
  const styles = {
    read: "bg-sky-100 text-sky-600",
    write: "bg-violet-100 text-violet-600",
    new: "bg-amber-100 text-amber-700",
    hear: "bg-emerald-100 text-emerald-700",
    word: "bg-sky-100 text-sky-600",
  };
  const labels = { read: "READ", write: "WRITE", new: "NEW", hear: "LISTEN", word: "READ A WORD" };
  return <span className={`text-[10px] font-semibold tracking-widest px-2.5 py-1 rounded-full ${styles[kind]}`}>{labels[kind]}</span>;
}

export default function Study({ onAddCard, progress, recordResult, setIds, onImmersive, showRomaji, focus, onFocusDone }) {
  const [set, setSet] = useState(focus && setIds.includes(focus.set) ? focus.set : setIds[0]);
  const [view, setView] = useState("home");
  const [learnIdx, setLearnIdx] = useState(0);
  const [learnFlipped, setLearnFlipped] = useState(false);
  const [writeChar, setWriteChar] = useState(null);
  const [deck, setDeck] = useState([]);
  const [rIdx, setRIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState([]);
  const [picked, setPicked] = useState(null); // the chosen answer on a multiple-choice card
  const [kanaMode, setKanaMode] = useState(() => storage.get("kanaMode") || "mix");
  const [extraGroup, setExtraGroup] = useState(focus?.group ?? null); // open dakuten / yōon / … group
  const baselineKnown = useRef(new Set());

  const isKanji = SETS[set].kanjiLike;
  const source = SETS[set].source;
  const allDirs = isKanji ? ["rec"] : ["rec", "rcl"];
  const reviewDirs = isKanji ? ["rec"] : kanaMode === "read" ? ["rec"] : kanaMode === "write" ? ["rcl"] : ["rec", "rcl"];

  // Moving to another card (or leaving) silences the last one, so a sound that was
  // still loading doesn't play over the next card.
  useEffect(() => () => stopSpeaking(), [view, rIdx, learnIdx, set]);
  // A listening card plays its sound right away.
  useEffect(() => { const c = view === "review" && deck[rIdx]; if (c?.mc === "hear") speak(c.say); }, [view, rIdx, deck]);
  // A kana step from the Today plan counts as done once its session is finished.
  useEffect(() => {
    if (view !== "summary" || !focus) return;
    if (focus.review) markToday({ kanaReviewed: true });
    else if (focus.row != null) markToday({ kanaNew: true });
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hide the app header during sessions so everything fits without scrolling.
  useEffect(() => {
    onImmersive?.(view !== "home" || !!writeChar || !!extraGroup);
    return () => onImmersive?.(false);
  }, [view, writeChar, extraGroup, onImmersive]);

  const topicOf = ([ch, sound, reading]) => (isKanji ? kanjiTopic(ch, sound, reading) : kanaTopic(SETS[set].label.toLowerCase(), ch, sound));

  const changeKanaMode = (m) => { setKanaMode(m); storage.set("kanaMode", m); };

  // Opened from the Today plan: once the practice (or the group page) is closed,
  // go back to the plan instead of staying on the Kana tab.
  const sawFocusedPractice = useRef(false);
  useEffect(() => {
    if (!focus) return;
    if (view !== "home" || extraGroup) { sawFocusedPractice.current = true; return; }
    if (sawFocusedPractice.current) onFocusDone?.();
  }, [view, extraGroup]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sent here by the Today plan to practice a kana row: start that row right away,
  // together with the characters from earlier rows that are due for review — the plan
  // moves on to a new row after a few days, and what is still shaky comes back here.
  useEffect(() => {
    if (focus?.review) { startKanaReview(); return; }
    if (focus?.row == null) return;
    const r = KANA_ROWS[focus.row];
    const row = source.slice(r.start, r.start + r.len);
    const t = Date.now();
    const due = source.filter((it) => !row.includes(it) && reviewDirs.some((d) => { const st = progress[`${it[0]}|${d}`]; return st && st.due <= t; }));
    startReview([...row, ...due]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const boxOf = (ch, d) => progress[`${ch}|${d}`]?.box || 0;
  const statusOf = (ch) => {
    if (allDirs.every((d) => boxOf(ch, d) >= MASTER_BOX)) return "known";
    if (allDirs.some((d) => progress[`${ch}|${d}`])) return "learning";
    return "new";
  };
  const progressOf = (ch) => {
    if (!allDirs.some((d) => progress[`${ch}|${d}`])) return -1;
    return allDirs.reduce((a, d) => a + Math.min(boxOf(ch, d), MASTER_BOX) / MASTER_BOX, 0) / allDirs.length;
  };
  const tileClass = (ch) => {
    const p = progressOf(ch);
    if (p < 0) return "bg-white text-stone-300 border border-stone-200";
    if (p >= 1) return "bg-emerald-500 text-white";
    if (p >= 0.66) return "bg-emerald-300 text-emerald-900";
    if (p >= 0.34) return "bg-emerald-200 text-emerald-800";
    return "bg-emerald-100 text-emerald-700";
  };
  const knownCount = source.filter((it) => statusOf(it[0]) === "known").length;
  const now = Date.now();
  // Only what has been studied before can be due — new characters are not a backlog.
  const dueCount = source.reduce((acc, it) => acc + reviewDirs.filter((d) => { const st = progress[`${it[0]}|${d}`]; return st && st.due <= now; }).length, 0);

  const changeSet = (s) => { setSet(s); setView("home"); };
  const startLearn = (i) => { setLearnIdx(i); setLearnFlipped(false); setView("learn"); };

  // Every basic kana studied before (either script): wrong answers come from these.
  const studiedKana = () => new Set([...HIRAGANA, ...KATAKANA].filter(([c]) => ["rec", "rcl"].some((d) => progress[`${c}|${d}`])).map(([c]) => c));

  // Teach before testing: the first time a never-studied character appears in a
  // session, it becomes an intro card that shows the answer. Kana reading cards are
  // multiple choice (read it, hear it, or read it in a word); writing stays a drawing.
  const toCards = (list) => {
    const introduced = new Set();
    const studied = studiedKana();
    return list.map(({ item, dir, isNew }) => {
      if (isNew && !introduced.has(item[0])) { introduced.add(item[0]); return { item, dir, intro: true }; }
      if (isKanji || dir === "rcl") return { item, dir };
      studied.add(item[0]);
      return { ...recCard(item, progress[`${item[0]}|rec`]?.box ?? 0, studied), dir, gkey: `${item[0]}|rec` };
    });
  };

  const openDeck = (cards) => {
    baselineKnown.current = new Set(source.filter((it) => statusOf(it[0]) === "known").map((it) => it[0]));
    setDeck(cards);
    setRIdx(0); setFlipped(false); setPicked(null); setResults([]); setView("review");
  };

  const startReview = (subset) => {
    const pool0 = subset || source;
    const t = Date.now();
    const items = [];
    pool0.forEach((it) => reviewDirs.forEach((d) => { const st = progress[`${it[0]}|${d}`]; items.push({ item: it, dir: d, box: st?.box ?? 0, due: st?.due ?? 0, isNew: !st }); }));
    let pool = items.filter((x) => x.isNew || x.due <= t);
    if (!pool.length) pool = items.slice();
    const ordered = shuffle(pool).sort((a, b) => a.box - b.box).slice(0, SESSION_SIZE);
    // A few characters that aren't due mixed in, so a round isn't always the same
    // handful of shaky ones.
    const extra = isKanji ? [] : shuffle(items.filter((x) => !x.isNew && x.dir === "rec" && !ordered.some((o) => o.item === x.item))).slice(0, 3);
    openDeck(toCards([...ordered, ...shuffle(extra)]));
  };

  // The kana review of the Today plan: what is due across hiragana, katakana and the
  // marks groups, the least known first.
  const startKanaReview = () => {
    const { basic, extra } = kanaDue(progress);
    const boxOfKey = (k) => progress[k]?.box ?? 0;
    const all = shuffle([
      ...basic.map((b) => ({ ...b, box: boxOfKey(`${b.item[0]}|${b.dir}`) })),
      ...extra.map((x) => ({ ...x, box: boxOfKey(`x:${x.it.kana}|rec`) })),
    ]).sort((a, b) => a.box - b.box).slice(0, KANA_REVIEW_SIZE);
    const groupCard = ({ group, it }) => {
      const ex = makeExercise(group, it, it.noHear || Math.random() < 0.5 ? "read" : "hear");
      return { mc: ex.type, item: [it.kana, it.ro], key: ex.key, show: it.kana, say: it.kana, options: ex.options, gkey: `x:${it.kana}|rec` };
    };
    const basicCards = toCards(all.filter((x) => x.item));
    openDeck(shuffle([...basicCards, ...all.filter((x) => x.group).map(groupCard)]));
  };

  const advance = () => {
    setFlipped(false);
    setPicked(null);
    if (rIdx + 1 >= deck.length) { setView("summary"); return; }
    setRIdx(rIdx + 1);
  };

  // Correct answers count freely while a character is being learned; beyond that
  // only when it is due (the extra, not-due characters don't inflate the levels).
  const record = (got) => {
    const cur = deck[rIdx];
    const key = cur.gkey ?? `${cur.item[0]}|${cur.dir}`;
    if (countsForProgress(progress[key], got)) recordResult(key, got);
    setResults((r) => [...r, got]);
  };
  const grade = (got) => { record(got); advance(); };
  const answer = (opt) => {
    setPicked(opt);
    speak(deck[rIdx].say);
    record(!!opt.correct);
  };

  // Intro cards: mark every unseen direction of this character as "seen once".
  const finishIntro = () => {
    const cur = deck[rIdx];
    allDirs.filter((d) => !progress[`${cur.item[0]}|${d}`]).forEach((d) => recordResult(`${cur.item[0]}|${d}`, true));
    setResults((r) => [...r, null]);
    advance();
  };

  const redoMissed = () => {
    const missed = deck.filter((_, i) => results[i] === false);
    if (!missed.length) return;
    openDeck(shuffle(missed).map((c) => (c.mc ? { ...c, key: `${c.key}-again`, options: shuffle(c.options) } : { item: c.item, dir: c.dir })));
  };

  if (writeChar) return (<div className="flex flex-col items-center"><WritePanel char={writeChar} onClose={() => setWriteChar(null)} /></div>);
  if (extraGroup) return <KanaGroup script={set} groupId={extraGroup} progress={progress} recordResult={recordResult} showRomaji={showRomaji} onExit={() => setExtraGroup(null)} onFinished={() => { if (focus?.group) markToday({ kanaNew: true }); }} />;

  // ----- HOME / MAP -----
  if (view === "home") {
    const sections = isKanji
      ? Array.from({ length: Math.ceil(source.length / STAGE_SIZE) }, (_, s) => ({ label: `Stage ${s + 1}`, items: source.slice(s * STAGE_SIZE, (s + 1) * STAGE_SIZE) }))
      : KANA_ROWS.map((r) => ({ label: `${r.label} row`, items: source.slice(r.start, r.start + r.len) }));
    return (
      <div className="flex flex-col items-center gap-4">
        {setIds.length > 1 && (
          <div className="flex gap-2 flex-wrap justify-center">
            {setIds.map((s) => (
              <button key={s} onClick={() => changeSet(s)} className={`px-4 py-2 rounded-full text-sm font-medium transition ${set === s ? "bg-rose-500 text-white shadow" : "bg-white text-stone-600 border border-stone-200"}`}>{SETS[s].label}</button>
            ))}
          </div>
        )}
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-semibold text-emerald-500">{knownCount}</span>
          <span className="text-sm text-stone-400">of {source.length} known</span>
        </div>
        {isKanji && (
          <div className="text-[11px] text-stone-500 bg-stone-100 rounded-xl px-3 py-2 text-center max-w-sm -mt-1">Optional for now — Sentences and Kana come first. The Today plan tells you what to do.</div>
        )}
        {isKanji && <ReadingsInfo />}
        {set === "rtk" && (
          <div className="text-[11px] text-stone-400 text-center max-w-sm -mt-2">Ordered like “Remembering the Kanji” — each character builds on parts from earlier ones.</div>
        )}
        {!isKanji && (
          <div className="flex items-center gap-1 bg-stone-100 rounded-full p-1">
            {[["read", "Read"], ["write", "Write"], ["mix", "Mix"]].map(([id, label]) => (
              <button key={id} onClick={() => changeKanaMode(id)} className={`px-4 py-1.5 rounded-full text-xs font-medium transition ${kanaMode === id ? "bg-white text-rose-500 shadow-sm" : "text-stone-500"}`}>{label}</button>
            ))}
          </div>
        )}
        {dueCount > 0 ? (
          <button onClick={() => startReview()} className="w-full max-w-sm py-4 rounded-2xl bg-rose-500 text-white font-medium flex items-center justify-center gap-2 shadow active:scale-[0.99] transition">
            <Icon name="cards" size={20} /> Review <span className="text-rose-100 text-sm font-normal">· {dueCount} due</span>
          </button>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <span className="text-sm text-stone-500">Nothing to review right now</span>
            <button onClick={() => startReview()} className="text-xs text-rose-500 underline underline-offset-2 py-1">Practice anyway</button>
          </div>
        )}
        <div className="text-[11px] text-stone-400 -mt-2">Tap any character below to study it</div>
        <div className="w-full flex flex-col gap-3">
          {sections.map((sec) => (
            <div key={sec.label} className="w-full flex flex-col gap-1.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-xs font-medium text-stone-500">{sec.label}
                  <span className="text-stone-300 font-normal"> · {sec.items.filter((it) => statusOf(it[0]) === "known").length}/{sec.items.length} known</span>
                </span>
                <button onClick={() => startReview(sec.items)} className="text-[11px] font-medium text-rose-500 px-2 py-0.5 rounded-full bg-rose-50">Practice</button>
              </div>
              <div className="w-full grid gap-1.5" style={{ gridTemplateColumns: `repeat(${isKanji ? 10 : 5}, minmax(0,1fr))` }}>
                {sec.items.map((it) => (
                  <button key={it[0]} onClick={() => startLearn(source.indexOf(it))} className={`aspect-square ${isKanji ? "" : "max-h-14"} rounded-md flex items-center justify-center ${isKanji ? "text-sm" : "text-lg"} ${tileClass(it[0])}`}>{it[0]}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-stone-400">
          <span>new</span>
          <span className="flex gap-0.5">
            <span className="w-3 h-3 rounded-sm bg-white border border-stone-200" />
            <span className="w-3 h-3 rounded-sm bg-emerald-100" />
            <span className="w-3 h-3 rounded-sm bg-emerald-200" />
            <span className="w-3 h-3 rounded-sm bg-emerald-300" />
            <span className="w-3 h-3 rounded-sm bg-emerald-500" />
          </span>
          <span>known</span>
        </div>
        {!isKanji && <ExtraGroupList script={set} progress={progress} onOpen={setExtraGroup} />}
      </div>
    );
  }

  // ----- LEARN (tap a tile to browse) -----
  if (view === "learn") {
    const it = source[learnIdx];
    const [ch, sound, reading] = it;
    const goPrev = () => { setLearnFlipped(false); setLearnIdx((learnIdx - 1 + source.length) % source.length); };
    const goNext = () => { setLearnFlipped(false); setLearnIdx((learnIdx + 1) % source.length); };
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="sticky top-0 z-20 -my-2 py-2 bg-stone-50 w-full flex items-center justify-between max-w-sm">
          <button onClick={() => setView("home")} className="text-stone-400 text-sm flex items-center gap-1"><Icon name="back" size={16} /> Back</button>
          <span className="text-xs text-stone-400">{learnIdx + 1} of {source.length}</span>
          <TextSizeButton compact />
        </div>
        <button onClick={() => setLearnFlipped((f) => !f)} className="w-full max-w-sm aspect-[4/3] rounded-3xl bg-white border border-stone-200 shadow-sm flex flex-col items-center justify-center gap-2 active:scale-[0.99] transition select-none px-4 text-center">
          {!learnFlipped ? (<div className="text-8xl font-medium text-stone-800">{ch}</div>) : (
            <div>
              <div className="text-3xl font-medium text-rose-500">{sound}</div>
              {isKanji && <KanjiReading reading={reading} showRomaji={showRomaji} className="text-base mt-2" />}
            </div>
          )}
          <div className="text-xs text-stone-300 mt-1">tap to flip</div>
        </button>
        {learnFlipped && <VariantNote char={ch} />}
        <div className="flex gap-4 text-[11px] text-stone-400">
          {allDirs.map((d) => {
            const b = Math.min(boxOf(ch, d), MASTER_BOX);
            const label = d === "rec" ? (isKanji ? "recognition" : "read") : "write";
            return (
              <span key={d} className="flex items-center gap-1.5">{label}
                <span className="flex gap-0.5">{[0, 1, 2].map((k) => <span key={k} className={`w-1.5 h-1.5 rounded-full ${k < b ? "bg-emerald-400" : "bg-stone-200"}`} />)}</span>
              </span>
            );
          })}
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => speak(ch)} className="p-2 rounded-full bg-white border border-stone-200 text-stone-500" title="Hear it"><Icon name="volume" /></button>
          <button onClick={() => setWriteChar(ch)} className="p-2 rounded-full bg-white border border-stone-200 text-stone-500" title="Stroke order & writing"><Icon name="brush" /></button>
          {isKanji && (<button onClick={() => onAddCard({ word: ch, reading: readingToKana(reading) ?? reading, meaning: sound })} className="p-2 rounded-full bg-white border border-stone-200 text-stone-500" title="Save to My Words"><Icon name="plus" /></button>)}
          <AskButton topic={topicOf(it)} />
        </div>
        <div className="flex gap-3 w-full max-w-sm">
          <button onClick={goPrev} className="flex-1 py-3 rounded-2xl bg-stone-100 text-stone-600 font-medium">Previous</button>
          <button onClick={goNext} className="flex-1 py-3 rounded-2xl bg-stone-800 text-white font-medium flex items-center justify-center gap-2">Next <Icon name="arrow" size={16} /></button>
        </div>
      </div>
    );
  }

  // ----- REVIEW -----
  if (view === "review") {
    if (!deck.length) return null;
    const cur = deck[rIdx];
    const [ch, sound, reading] = cur.item;
    const isWrite = !isKanji && cur.dir === "rcl" && !cur.intro;
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="sticky top-0 z-20 -my-2 py-2 bg-stone-50 w-full flex items-center justify-between gap-3 max-w-sm">
          <button onClick={() => setView("home")} className="text-stone-400 text-sm flex items-center gap-1 shrink-0"><Icon name="back" size={16} /> Back</button>
          <SessionProgress current={rIdx} total={deck.length} />
        </div>
        {cur.intro ? (
          <>
            <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-amber-200 shadow-sm flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
              <ModeChip kind="new" />
              <div className="text-7xl font-medium text-stone-800 mt-1">{ch}</div>
              <div className="text-2xl font-medium text-rose-500">{sound}</div>
              {isKanji && <KanjiReading reading={reading} showRomaji={showRomaji} className="text-base" />}
              <div className="text-xs text-stone-400 mt-1">A new one — take it in, listen, then continue.</div>
            </div>
            <VariantNote char={ch} />
            <div className="flex items-center gap-3">
              <button onClick={() => speak(ch)} className="p-2 rounded-full bg-white border border-stone-200 text-stone-500" title="Hear it"><Icon name="volume" /></button>
              <button onClick={() => setWriteChar(ch)} className="p-2 rounded-full bg-white border border-stone-200 text-stone-500" title="Stroke order"><Icon name="brush" /></button>
              <AskButton topic={topicOf(cur.item)} />
            </div>
            <button onClick={finishIntro} className="w-full max-w-sm py-3 rounded-2xl bg-amber-400 text-white font-medium">Got it — continue</button>
          </>
        ) : cur.mc ? (
          <>
            <div className="flex flex-col items-center gap-1.5">
              <ModeChip kind={cur.mc} />
              <span className="text-sm text-stone-500">{cur.mc === "hear" ? "Which one did you hear?" : "How do you read this?"}</span>
            </div>
            {cur.mc === "hear" ? (
              <div className="flex items-center gap-3 py-2">
                <button onClick={() => speak(cur.say)} className="w-20 h-20 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center active:scale-95 transition" title="Play"><Icon name="volume" size={34} /></button>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className={`${cur.mc === "word" ? "text-5xl" : "text-7xl"} font-medium text-stone-800 py-2`}>{cur.show}</div>
                {picked && cur.en && <div className="text-sm text-stone-500">{cur.en}</div>}
              </div>
            )}
            <div className="w-full max-w-sm grid grid-cols-2 gap-2">
              {cur.options.map((o) => {
                const plain = "bg-white border-stone-200";
                const state = !picked ? plain : o.correct ? "bg-emerald-50 border-emerald-400" : o === picked ? "bg-red-50 border-red-300" : `${plain} opacity-40`;
                return (
                  <button key={o.label} disabled={!!picked} onClick={() => answer(o)} className={`py-3 rounded-2xl border-2 border-b-4 flex flex-col items-center transition ${state}`}>
                    <span className={`${cur.mc === "hear" ? "text-3xl" : "text-2xl"} text-stone-800`}>{o.label}</span>
                    {cur.mc === "hear" && picked && showRomaji && o.sub &&<span className="text-xs text-stone-400">{o.sub}</span>}
                  </button>
                );
              })}
            </div>
            {picked && (
              <>
                <div className="flex items-center gap-3">
                  <span className={`font-semibold flex items-center gap-1.5 ${picked.correct ? "text-emerald-700" : "text-rose-600"}`}>
                    <Icon name={picked.correct ? "check" : "x"} size={18} /> {picked.correct ? "Correct!" : `It's ${cur.item[0]} · ${cur.item[1]}`}
                  </span>
                  <button onClick={() => speak(cur.say)} className="p-2 rounded-full bg-white border border-stone-200 text-stone-500" title="Hear it"><Icon name="volume" /></button>
                  {!cur.gkey.startsWith("x:") && <AskButton topic={topicOf(cur.item)} />}
                </div>
                <button onClick={advance} className={`w-full max-w-sm py-3.5 rounded-2xl text-white font-medium ${picked.correct ? "bg-emerald-500" : "bg-rose-500"}`}>Continue</button>
              </>
            )}
          </>
        ) : isWrite ? (
          <>
            <div className="flex items-center gap-2">
              <ModeChip kind="write" />
              <span className="text-sm text-stone-500">Draw the <span className="font-semibold text-violet-600">{HIRAGANA.some(([c]) => c === ch) ? "hiragana" : "katakana"}</span> for <span className="text-lg font-medium text-stone-800">{sound}</span></span>
            </div>
            <WriteCard char={ch} revealed={flipped} />
            {!flipped && (<button onClick={() => setFlipped(true)} className="w-full max-w-sm py-3 rounded-2xl bg-stone-800 text-white font-medium">Show answer</button>)}
            {flipped && <VariantNote char={ch} />}
            {flipped && <AskButton topic={topicOf(cur.item)} label="Ask the tutor" />}
            {flipped && (
              <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
                <button onClick={() => grade(false)} className="py-3 rounded-2xl bg-stone-100 text-stone-600 font-medium flex items-center justify-center gap-2"><Icon name="x" /> Missed</button>
                <button onClick={() => grade(true)} className="py-3 rounded-2xl bg-emerald-500 text-white font-medium flex items-center justify-center gap-2"><Icon name="check" /> Got it</button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <ModeChip kind="read" />
              <span className="text-sm text-stone-500">{isKanji ? "What does it mean?" : "What sound is this?"}</span>
            </div>
            <button onClick={() => setFlipped(!flipped)} className="w-full max-w-sm aspect-[4/3] rounded-3xl bg-white border border-stone-200 shadow-sm flex flex-col items-center justify-center gap-2 active:scale-[0.99] transition">
              {!flipped ? (<div className="text-8xl font-medium text-stone-800">{ch}</div>) : (
                <div className="text-center">
                  <div className="text-4xl font-medium text-rose-500">{sound}</div>
                  {isKanji && <KanjiReading reading={reading} showRomaji={showRomaji} className="text-lg mt-2" />}
                </div>
              )}
              <div className="text-xs text-stone-300 mt-1">{flipped ? "" : "tap to reveal"}</div>
            </button>
            {flipped && <VariantNote char={ch} />}
            <div className="flex items-center gap-3">
              <button onClick={() => speak(ch)} className="p-2 rounded-full bg-white border border-stone-200 text-stone-500" title="Hear it"><Icon name="volume" /></button>
              <button onClick={() => setWriteChar(ch)} className="p-2 rounded-full bg-white border border-stone-200 text-stone-500" title="Stroke order"><Icon name="brush" /></button>
              {flipped && <AskButton topic={topicOf(cur.item)} />}
            </div>
            {flipped && (
              <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
                <button onClick={() => grade(false)} className="py-3 rounded-2xl bg-stone-100 text-stone-600 font-medium flex items-center justify-center gap-2"><Icon name="x" /> Missed</button>
                <button onClick={() => grade(true)} className="py-3 rounded-2xl bg-emerald-500 text-white font-medium flex items-center justify-center gap-2"><Icon name="check" /> Got it</button>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ----- SUMMARY -----
  const graded = results.map((r, i) => ({ r, card: deck[i] })).filter((x) => x.r !== null);
  const right = graded.filter((x) => x.r).length;
  const newSeen = results.filter((r) => r === null).length;
  const gained = source.filter((it) => statusOf(it[0]) === "known" && !baselineKnown.current.has(it[0])).length;
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center"><Icon name="check" size={28} /></div>
      <div className="text-lg font-semibold text-stone-800">Nice round</div>
      <div className="text-sm text-stone-500">
        {graded.length > 0 && `${right} of ${graded.length} right`}
        {newSeen > 0 && `${graded.length > 0 ? " · " : ""}${newSeen} new`}
        {gained > 0 && ` · ${gained} turned green`}
      </div>
      {graded.length > 0 && (
        <>
          <div className="grid gap-1.5 w-full max-w-sm" style={{ gridTemplateColumns: "repeat(10, minmax(0,1fr))" }}>
            {graded.map((x, i) => (<div key={i} className={`aspect-square rounded flex items-center justify-center text-sm ${x.r ? "bg-emerald-300 text-emerald-900" : "bg-red-200 text-red-900"}`}>{x.card ? x.card.item[0] : ""}</div>))}
          </div>
          <div className="flex gap-3 text-[11px] text-stone-400">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-300" /> got it</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-200" /> missed</span>
          </div>
        </>
      )}
      <div className="flex flex-col items-center gap-3 w-full max-w-sm">
        {results.some((r) => r === false) && (<button onClick={redoMissed} className="w-full py-3 rounded-2xl bg-rose-500 text-white text-sm font-medium">Redo the {results.filter((r) => r === false).length} you missed</button>)}
        <div className="flex gap-3">
          <button onClick={() => setView("home")} className="px-6 py-2.5 rounded-full border border-stone-200 text-stone-600 text-sm font-medium">Done</button>
          <button onClick={() => startReview()} className="px-6 py-2.5 rounded-full border border-stone-200 text-stone-600 text-sm font-medium">New round</button>
        </div>
      </div>
    </div>
  );
}
