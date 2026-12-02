import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import Note from "./Note.jsx";
import Ruby from "./Ruby.jsx";
import SentenceView from "./SentenceView.jsx";
import SentenceSession from "./SentenceSession.jsx";
import TextSizeButton from "./TextSizeButton.jsx";
import { ALL_SENTENCES, LESSONS, ROLES, newWordsIn, particlesKnownBy } from "../data/sentences.js";
import { DIALOGUES } from "../data/dialogues.js";
import { parseFurigana, speechText, surface } from "../lib/sentence.js";
import { shuffle, speak } from "../lib/srs.js";
import { LEARNED, countsForProgress, progressStatus, statusLine, whenText } from "../lib/progressStatus.js";
import StatusIcon from "./StatusIcon.jsx";
import TodayPlan from "./TodayPlan.jsx";
import { kanaDue, markToday, nextKanaStep, readToday } from "../lib/today.js";
import { holdUpdateWhile } from "../lib/update.js";

const keyOf = (s) => `s:${s.id}`;
// Spoken from the kana: the voice misreads some counting words (一人, 十) on their own.
const readingOf = (jp) => parseFurigana(jp).map((x) => x.rt ?? x.text).join("");
const REVIEW_SIZE = 8;
// Everything that comes back in reviews: the lessons' sentences and the mini-dialogues.
const REVIEWABLE = [...ALL_SENTENCES, ...DIALOGUES];

const PARTICLE_CHARS = new Set(["は", "が", "を", "に", "で", "か", "の", "も", "と", "から", "まで"]);
const ALSO_FITS = { wa: ["mo"], ga: ["mo"], o: ["mo"], mo: ["wa", "ga", "o"], ni: ["kara", "made"], kara: ["ni"], made: ["ni"] };
const formulaTokens = (formula) => formula.map(([role, label]) => ({ jp: label, role, particle: PARTICLE_CHARS.has(label) }));

// A session left with Back ({ lessonIdx, state }), so it can be continued later —
// kept outside the component so switching tabs doesn't lose it.
let paused = null;
holdUpdateWhile(() => paused); // a reload for a new version would lose it

function shuffleApart(order) {
  if (order.length < 2) return order;
  let s;
  do { s = shuffle(order); } while (s.every((v, i) => v === order[i]));
  return s;
}

// `section` picks the home screen: "today" shows only the Today plan, "lessons" the
// list of all lessons (in the Library). Sessions work the same from either.
export default function Sentences({ section = "today", progress, recordResult, showRomaji, tutorApp, onImmersive, onGoKana }) {
  const [view, setView] = useState("home"); // home | intro | session | summary
  const [lessonIdx, setLessonIdx] = useState(null);
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [today, setToday] = useState(readToday);
  const [saved, setSaved] = useState(null);     // the paused session being continued
  const [dayRun, setDayRun] = useState(false);  // going through the Today plan, part by part
  const [justDid, setJustDid] = useState(null); // the Today part just finished: "review" | "lesson"

  useEffect(() => {
    onImmersive?.(view !== "home");
    return () => onImmersive?.(false);
  }, [view, onImmersive]);

  const boxOf = (s) => progress[keyOf(s)]?.box || 0;
  const started = (s) => !!progress[keyOf(s)];
  const statusOf = (l) => progressStatus(l.sentences, keyOf, progress);
  const lessonLearned = (l) => ["learned", "mastered"].includes(statusOf(l).state);
  const upNext = LESSONS.find((l) => !lessonLearned(l)) ?? LESSONS.at(-1);
  // The Today plan moves on to a new lesson once every sentence of the last one has
  // been met. An older sentence that slips (a mistake in a review) is picked up by the
  // review, instead of pulling the whole earlier lesson back into the lesson step.
  const lessonMet = (l) => l.sentences.every(started);
  const planNext = LESSONS.find((l) => !lessonMet(l));
  const startOfDay = new Date().setHours(0, 0, 0, 0);
  const practicedToday = (s) => (progress[keyOf(s)]?.seen ?? 0) >= startOfDay;
  const now = Date.now();
  const due = REVIEWABLE.filter((s) => started(s) && progress[keyOf(s)].due <= now)
    .sort((a, b) => progress[keyOf(a)].due - progress[keyOf(b)].due);
  const frontier = Math.max(upNext.index, ...ALL_SENTENCES.filter(started).map((s) => s.lesson));

  // Two extra tiles for build exercises, so the answer isn't just putting the given
  // words in order: a particle the sentence doesn't use, and a known word of the same
  // kind as one in the sentence (another verb form, another thing…). Topic and time
  // words are left out — 私は or 毎日 can often be added and still be right.
  const extraTiles = (s, particles) => {
    const used = new Set(s.tokens.map((t) => t.jp));
    const fits = (t) => !used.has(t.jp) && t.role !== "T" && t.role !== "M" && t.id !== "ka";
    const particle = shuffle(particles.filter((p) => p.id !== "wa" && fits(p)))[0];
    const roles = new Set(s.tokens.filter((t) => !t.particle).map((t) => t.role));
    const known = [...new Map(ALL_SENTENCES.filter((o) => o.lesson <= frontier)
      .flatMap((o) => o.tokens).filter((t) => !t.particle && fits(t)).map((t) => [t.id, t])).values()];
    const sameRole = known.filter((t) => roles.has(t.role));
    const word = shuffle(sameRole.length ? sameRole : known)[0];
    return [particle, word].filter(Boolean).map((t) => ({ ...t, role: "Q", comma: false }));
  };

  // Exercises get harder as a sentence settles in memory:
  // recognize it by ear → fill in its particle → build it → say it from memory.
  const makeItem = (s, type, particles) => {
    const it = { key: `${s.id}-${type}-${Math.random().toString(36).slice(2, 7)}`, sentence: s, type };
    if (type === "particle") {
      const blanks = s.tokens.map((t, i) => (t.particle ? i : -1)).filter((i) => i >= 0);
      if (!blanks.length || particles.length < 2) return makeItem(s, "build", particles);
      it.blank = blanks[Math.floor(Math.random() * blanks.length)];
      // Leave out particles that would also make a correct sentence in the same gap
      // (私は / 私も, 駅に / 駅まで), so there is one right answer.
      const alsoFits = ALSO_FITS[s.tokens[it.blank].id] ?? [];
      it.options = particles.filter((p) => !alsoFits.includes(p.id));
    }
    if (type === "build" || type === "dictation") {
      it.extra = extraTiles(s, particles);
      it.shuffled = shuffleApart([...s.tokens, ...it.extra].map((_, i) => i));
    }
    if (type === "dlisten") {
      // Wrong answers that could be answers too: statements from the same lesson first,
      // then other dialogues' answers.
      const others = [...shuffle(LESSONS[s.lesson].sentences), ...shuffle(DIALOGUES)].map((o) => o.en)
        .filter((en, i, a) => en !== s.en && !en.endsWith("?") && a.indexOf(en) === i).slice(0, 2);
      it.options = shuffle([s.en, ...others]);
    }
    if (type === "listen") {
      const pool = ALL_SENTENCES.filter((o) => o.lesson <= frontier && o.en !== s.en);
      const sameLesson = shuffle(pool.filter((o) => o.lesson === s.lesson));
      const others = [...sameLesson, ...shuffle(pool)].map((o) => o.en).filter((en, i, a) => a.indexOf(en) === i).slice(0, 2);
      it.options = shuffle([s.en, ...others]);
    }
    return it;
  };
  // A new sentence is heard and built in its first session; from the first review on
  // it has to be said from memory, with one round of building it by ear in between.
  // A dialogue is always answered aloud.
  const typeFor = (s) => (s.dialogue ? "reply" : ["listen", "particle", "say", "dictation"][boxOf(s)] ?? "say");
  // A dialogue met for the first time is heard as a whole, then answered.
  const dialogueItems = (d) => (started(d) ? [makeItem(d, "reply")] : [makeItem(d, "dlisten"), makeItem(d, "reply")]);

  const startLesson = (l) => {
    paused = null;
    setSaved(null);
    const particles = particlesKnownBy(Math.max(l.index, frontier));
    const fresh = l.sentences.filter((s) => !started(s));
    // Sentences met before: only the ones still being learned or due again, so
    // continuing a lesson doesn't repeat what is already known. "Practice again" on a
    // learned lesson (nothing left to learn) goes through all of it.
    const met = l.sentences.filter(started);
    const open = met.filter((s) => boxOf(s) < LEARNED || progress[keyOf(s)].due <= Date.now());
    const seen = fresh.length || open.length ? open : met;
    // Only this lesson's sentences, so the session stays on one pattern; reviews of
    // other lessons have their own step in the Today plan.
    // New sentences are met twice: first by ear, then built — receptive before productive.
    const first = shuffle(fresh.map((s) => makeItem(s, "listen", particles)));
    const second = shuffle([...fresh.map((s) => makeItem(s, "build", particles)), ...seen.map((s) => makeItem(s, typeFor(s), particles))]);
    // Practicing a learned lesson again ends with its dialogues.
    const talk = !fresh.length && lessonLearned(l) ? DIALOGUES.filter((d) => d.lesson === l.index).flatMap(dialogueItems) : [];
    setItems([...first, ...second, ...talk]);
    setLessonIdx(l.index);
    setView("session");
  };

  const startReview = (list = due) => {
    paused = null;
    setSaved(null);
    const particles = particlesKnownBy(frontier);
    // A review ends with one new dialogue, from a lesson that is already learned.
    const next = DIALOGUES.find((d) => !started(d) && lessonLearned(LESSONS[d.lesson]));
    setItems([...list.slice(0, REVIEW_SIZE).map((s) => makeItem(s, typeFor(s), particles)), ...(next ? dialogueItems(next) : [])]);
    setLessonIdx(null);
    setView("session");
  };

  // The paused session for a lesson (or for the review, with null), if there is one.
  const pausedFor = (li) => (paused && paused.lessonIdx === li ? paused.state : null);
  const resume = () => {
    setItems(paused.state.queue);
    setSaved(paused.state);
    setLessonIdx(paused.lessonIdx);
    setView("session");
  };
  const placeText = (st) => `${st.idx} of ${st.queue.length} done`;

  const nextReviewText = () => {
    const upcoming = REVIEWABLE.filter(started).map((x) => progress[keyOf(x)].due);
    if (!upcoming.length) return "";
    // Missed sentences are due again within minutes, but the plan has one review a day.
    const next = Math.min(...upcoming);
    const tomorrow = new Date().setHours(24, 0, 0, 0);
    return next < tomorrow ? "That's the review for today. The sentences you missed will come back for more practice." : `All caught up. Next review ${whenText(next)}.`;
  };

  const grade = (s, got) => {
    if (countsForProgress(progress[keyOf(s)], got)) recordResult(keyOf(s), got);
  };

  // ----- TODAY PLAN -----
  const anyStarted = ALL_SENTENCES.some(started);

  // The plan, in two parts: Review (sentences, then kana) and New (one concept, then
  // one kana step). Each step says roughly how many minutes it takes (`min`).
  const openReview = () => due.filter((x) => !practicedToday(x));
  // No new concept while the last one hasn't settled (not learned yet) or while more
  // than one review's worth of sentences is waiting: those come first.
  const prevConcept = planNext && planNext.index > 0 ? LESSONS[planNext.index - 1] : null;
  const holdNew = !!planNext && statusOf(planNext).state === "new" && !pausedFor(planNext.index)
    && ((prevConcept && prevConcept.sentences.some(started) && !lessonLearned(prevConcept)) || openReview().length > REVIEW_SIZE);
  const kanaReviewStep = (extra) => ({ id: "kanaReview", group: "review", short: "Kana review", min: 3,
    title: extra ? `Kana review: ${Math.min(kanaDue(progress).count, 12)} due` : "Kana", detail: `${Math.min(kanaDue(progress).count, 12)} due · about 3 min`,
    onClick: () => onGoKana?.({ review: true }) });

  function todaySteps() {
    // The concept step: today's concept until it's learned, otherwise the next one —
    // including a concept started on an earlier day and not finished yet.
    const lessonToday = today.lesson != null ? LESSONS[today.lesson] : null;
    let lessonStep;
    let planLesson = null;
    // Done once a concept session was finished today; sentences missed in it come back
    // in the next review rather than keeping this step open.
    if (lessonToday) {
      lessonStep = { id: "lesson", title: `Concept ${lessonToday.index + 1} ${lessonLearned(lessonToday) ? "learned" : "practiced"}`, detail: "One new concept a day is plenty", done: true };
    } else if (today.skipLesson) {
      // The learner chose to only review today: nothing new until tomorrow.
      lessonStep = { id: "lesson", title: "No new concept today", detail: "Skipped — it waits for tomorrow", done: true, skipped: true };
    } else if (!planNext) {
      lessonStep = { id: "lesson", title: "All concepts done", detail: "Reviews keep them fresh", done: true };
    } else if (holdNew) {
      lessonStep = { id: "lesson", title: "No new concept today", detail: openReview().length > REVIEW_SIZE ? "Reviews first — the new one waits" : `Concept ${prevConcept.index + 1} needs another review first`, done: true, skipped: true };
    } else {
      const l = planNext;
      const st = statusOf(l);
      planLesson = l.index;
      const place = pausedFor(l.index);
      lessonStep = { id: "lesson", short: l.title, skippable: anyStarted, min: 6, ...(place
        ? { title: `Continue: ${l.title}`, detail: `Concept ${l.index + 1} · ${placeText(place)}`, onClick: resume, resumes: true }
        : st.state === "new"
        ? { title: `New: ${l.title}`, detail: `Concept ${l.index + 1} · about 6 min`, onClick: () => { setLessonIdx(l.index); setView("intro"); } }
        : { title: `Finish: ${l.title}`, detail: `Concept ${l.index + 1} · ${st.learned} of ${st.total} learned`, onClick: () => startLesson(l) }) };
    }
    lessonStep.group = "new";

    const steps = [];
    // The review step shows what is actually open right now. Sentences of the concept
    // in the concept step, and sentences already practiced today (in a session or a
    // review), are left out, so nothing is done twice in one day. One review a day
    // is the plan: mistakes come back a minute later and anything over REVIEW_SIZE
    // stays due, but those wait for tomorrow's review instead of reopening this step.
    if (anyStarted) {
      const open = openReview().filter((x) => x.lesson !== planLesson);
      const n = Math.min(open.length, REVIEW_SIZE);
      const min = Math.max(2, Math.round(n / 2.5));
      const place = pausedFor(null);
      steps.push(place
        ? { id: "review", group: "review", short: "Review", title: "Sentences", detail: placeText(place), onClick: resume, resumes: true, min }
        : n && !today.reviewed
        ? { id: "review", group: "review", short: "Review", title: "Sentences", detail: `${n} ${n === 1 ? "sentence" : "sentences"} · about ${min} min`, onClick: () => startReview(open), min }
        : { id: "review", group: "review", title: "Sentences", detail: today.reviewed ? "Done for today" : "Nothing due right now", done: true });
    }
    // Kana that are due again, so what isn't sitting yet keeps coming back — also once
    // every row has been met.
    if (today.kanaReviewed) steps.push({ id: "kanaReview", group: "review", title: "Kana", detail: "Done for today", done: true });
    else if (kanaDue(progress).count) steps.push(kanaReviewStep(false));
    steps.push(lessonStep);
    const kana = nextKanaStep(progress);
    if (kana) {
      steps.push(today.kanaNew
        ? { id: "kana", group: "new", title: "Kana", detail: "New kana practiced today", done: true }
        : { id: "kana", group: "new", short: kana.title, title: `Kana: ${kana.title}`, detail: `${kana.sample} · about 3 min`, min: 3, onClick: () => onGoKana?.(kana) });
    }
    return steps;
  }

  // After the plan is done: one more step for a day with more time, chosen by the app.
  // Open reviews first (that's what makes things stick), then one more concept, then one
  // more kana step. At most one extra concept and one extra kana step a day — more new
  // material than that mostly comes back as a pile of reviews. Null: nothing useful left.
  function extraStep() {
    if (paused) {
      const l = paused.lessonIdx != null ? LESSONS[paused.lessonIdx] : null;
      return { title: l ? `Continue: ${l.title}` : "Continue the review", detail: placeText(paused.state), onClick: resume };
    }
    if (due.length) {
      const n = Math.min(due.length, REVIEW_SIZE);
      return { title: `Review: ${n} open ${n === 1 ? "sentence" : "sentences"}`, detail: `${n} ${n === 1 ? "sentence" : "sentences"} · about ${Math.max(1, Math.round(n / 3))} min`, onClick: () => startReview(due) };
    }
    if (kanaDue(progress).count) return kanaReviewStep(true);
    if (planNext && !holdNew && today.lesson != null && today.extraLesson == null) {
      const l = planNext;
      const isNew = statusOf(l).state === "new";
      return { title: `${isNew ? "New concept" : "Finish"}: ${l.title}`, detail: `Concept ${l.index + 1} · about 6 min`, onClick: () => (isNew ? (setLessonIdx(l.index), setView("intro")) : startLesson(l)) };
    }
    const kana = nextKanaStep(progress);
    if (kana && !today.extraKana) {
      return { title: `Kana: ${kana.title}`, detail: `${kana.sample} · about 3 min`, onClick: () => { setToday(markToday({ extraKana: true })); onGoKana?.(kana); } };
    }
    return null;
  }
  // ----- SESSION -----
  if (view === "session" && items.length) {
    return (
      <SentenceSession
        key={items[0].key}
        items={items}
        saved={saved}
        hasLesson={lessonIdx != null}
        showRomaji={showRomaji}
        tutorApp={tutorApp}
        onGrade={grade}
        onLeave={(where, state) => {
          paused = state ? { lessonIdx, state } : null;
          setView(where === "intro" ? "intro" : "home");
        }}
        onFinish={(firstTries) => {
          paused = null;
          setJustDid(lessonIdx != null ? "lesson" : "review");
          setSummary({ right: firstTries.filter(Boolean).length, total: firstTries.length });
          // The day's first finished lesson is the plan's lesson; a later one after that
          // is the extra lesson. Practicing an older lesson again changes neither.
          setToday(markToday(lessonIdx == null ? { reviewed: true }
            : today.lesson == null ? { lesson: lessonIdx }
            : lessonIdx > today.lesson ? { extraLesson: lessonIdx } : {}));
          setView("summary");
        }}
      />
    );
  }

  // ----- SUMMARY -----
  if (view === "summary" && summary) {
    const lesson = lessonIdx != null ? LESSONS[lessonIdx] : null;
    const nextLesson = lesson && lessonLearned(lesson) ? LESSONS[lesson.index + 1] : null;
    const st = lesson ? statusOf(lesson) : progressStatus(ALL_SENTENCES.filter(started), keyOf, progress);
    const title = !lesson ? "Review done"
      : st.state === "mastered" ? `Concept ${lesson.index + 1} mastered`
      : st.state === "learned" ? `Concept ${lesson.index + 1} learned` : `Concept ${lesson.index + 1} practiced`;
    const next = lesson ? null : nextReviewText();
    // Going through the Today plan: offer its next part (one new lesson a day, so not the next lesson).
    const nextPart = dayRun ? todaySteps().find((x) => !x.done && x.id !== justDid) : null;
    const dayDone = dayRun && !nextPart;
    return (
      <div className="flex flex-col items-center gap-4 text-center pt-8">
        <StatusIcon state={lesson ? st.state : "learned"} size="lg" />
        <div className="text-xl font-semibold text-stone-800">{title}</div>
        <div className="text-sm text-stone-500">{summary.right} of {summary.total} right on the first try</div>
        <div className="max-w-xs text-sm text-stone-600 bg-white border border-stone-200 rounded-2xl px-4 py-3">
          {!lesson ? next
            : st.state === "mastered" ? "You know these sentences. They'll come back in Review every few days so you keep them."
            : st.state === "learned" ? `Review it ${st.next === "now" ? "now" : st.next} — a quick review over the next days is what makes it stick. That's it for this concept today.`
            : `${st.total - st.learned === 1 ? "One sentence needs" : `${st.total - st.learned} sentences need`} one more round — practice again ${st.next === "now" ? "now" : st.next}.`}
        </div>
        {dayDone && <div className="text-sm font-medium text-emerald-700">That's everything for today — well done!</div>}
        <div className="flex flex-col gap-2 w-full max-w-sm mt-2">
          {nextPart && <button onClick={nextPart.onClick} className="py-3.5 rounded-2xl bg-rose-500 text-white font-medium">Next: {nextPart.short}</button>}
          {nextLesson && !dayRun && <button onClick={() => { setLessonIdx(nextLesson.index); setView("intro"); }} className="py-3.5 rounded-2xl bg-rose-500 text-white font-medium">Next: {nextLesson.title}</button>}
          {lesson && <button onClick={() => startLesson(lesson)} className={`py-3.5 rounded-2xl font-medium ${nextLesson || dayRun ? "bg-white border-2 border-stone-200 text-stone-600" : "bg-rose-500 text-white"}`}>Practice again</button>}
          <button onClick={() => { setDayRun(false); setView("home"); }} className="py-3 rounded-2xl text-stone-500 font-medium">{dayRun && !dayDone ? "Stop for now" : "Done"}</button>
        </div>
      </div>
    );
  }

  // ----- LESSON INTRO -----
  if (view === "intro" && lessonIdx != null) {
    const l = LESSONS[lessonIdx];
    const words = newWordsIn(l);
    const roles = [...new Set(l.sentences.flatMap((s) => s.tokens.map((t) => t.role)))].filter((r) => r !== "Q");
    // The ending as this lesson uses it (ください, verb-ます, です…), not a general description.
    const ending = l.formula.filter(([r, label]) => r === "V" && !/^[XY]$/.test(label)).map(([, label]) => label).join(" ");
    const hint = (r) => (r === "V" && ending ? `${ending} — always last` : ROLES[r].hint);
    const place = pausedFor(l.index);
    return (
      <div className="flex flex-col gap-5 pb-24">
        <div className="sticky top-0 z-10 -mx-4 px-4 py-2 -my-2 bg-stone-50 flex items-center justify-between">
          <button onClick={() => setView("home")} className="text-stone-400 text-sm flex items-center gap-1"><Icon name="back" size={16} /> Back</button>
          <TextSizeButton compact />
        </div>
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="text-xs text-stone-400">Concept {l.index + 1}</span>
          <h2 className="text-2xl font-semibold text-stone-800 -mt-2">{l.title}</h2>
          <SentenceView tokens={formulaTokens(l.formula)} gloss={false} size="lg" />
          <p className={`text-sm text-stone-600 max-w-sm ${l.note.includes("{") ? "leading-loose" : ""}`}><Note text={l.note} /></p>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
            {roles.map((r) => (
              <span key={r} className="flex items-center gap-1 text-[11px] text-stone-500"><span className={`w-2 h-2 rounded-full ${ROLES[r].dot}`} />{ROLES[r].name}: {hint(r)}</span>
            ))}
          </div>
        </div>
        {l.box && (
          <div className="flex flex-col gap-2.5 p-4 rounded-2xl bg-white border border-stone-200">
            <div className="text-sm font-semibold text-stone-800">{l.box.title}</div>
            <div className="flex flex-wrap gap-1.5">
              {l.box.items.map(([jp, ro, en]) => (
                <button key={ro} onClick={() => speak(readingOf(jp))} className="px-2.5 py-1 rounded-xl bg-stone-50 border border-stone-200 flex flex-col items-center leading-tight">
                  <span className="text-lg text-stone-800"><Ruby jp={jp} /></span>
                  <span className="text-[10px] text-stone-400">{showRomaji ? `${ro} · ` : ""}{en}</span>
                </button>
              ))}
            </div>
            {l.box.notes.map((n) => <p key={n} className={`text-sm text-stone-600 ${n.includes("{") ? "leading-loose" : "leading-relaxed"}`}><Note text={n} /></p>)}
          </div>
        )}
        {words.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="text-xs font-medium text-stone-500">New words · tap to hear</div>
            <div className="flex flex-wrap gap-1.5">
              {words.map((w) => (
                <button key={w.id} onClick={() => speak(surface(w.jp))} className="px-2.5 py-1 rounded-xl bg-white border border-stone-200 flex flex-col items-start leading-tight">
                  <span className="text-lg text-stone-800"><Ruby jp={w.jp} /></span>
                  <span className="text-[10px] text-stone-400">{showRomaji ? `${w.ro} · ` : ""}{w.en}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <div className="text-xs font-medium text-stone-500">Examples · tap to hear</div>
          {l.sentences.map((s) => (
            <button key={s.id} onClick={() => speak(speechText(s.tokens))} className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-white border border-stone-200 active:scale-[0.99] transition">
              <SentenceView tokens={s.tokens} showRomaji={showRomaji} size="sm" />
              <span className="text-xs text-stone-500">{s.en}</span>
            </button>
          ))}
        </div>
        <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-stone-50 via-stone-50 to-transparent pt-6">
          <div className="max-w-lg mx-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {place ? (
              <div className="flex flex-col gap-1">
                <button onClick={resume} className="w-full py-4 rounded-2xl bg-rose-500 text-white font-medium shadow">Continue practice · {placeText(place)}</button>
                <button onClick={() => startLesson(l)} className="py-1.5 text-sm text-stone-500">Start over</button>
              </div>
            ) : (
              <button onClick={() => startLesson(l)} className="w-full py-4 rounded-2xl bg-rose-500 text-white font-medium shadow">{l.sentences.some(started) ? "Practice again" : "Start learning"}</button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {section === "today" && <TodayPlan steps={todaySteps()} extra={extraStep()} onStart={(step) => { setDayRun(true); step.onClick(); }} onSkipLesson={() => setToday(markToday({ skipLesson: true }))} />}
      {section === "lessons" && <div className="flex flex-col gap-1.5">
        {LESSONS.map((l) => {
          const st = statusOf(l);
          const line = statusLine(st);
          return (
            <button key={l.id} onClick={() => { setLessonIdx(l.index); setView("intro"); }} className={`flex items-center gap-3 p-3 rounded-2xl bg-white border text-left ${l === upNext ? "border-rose-200" : "border-stone-200"}`}>
              <StatusIcon state={st.state} label={l.index + 1} />
              <span className="flex-1 min-w-0 flex flex-col">
                <span className="text-sm font-medium text-stone-800 truncate">{l.title}</span>
                <span className={`text-[11px] truncate ${st.dueNow && st.state !== "mastered" ? "text-rose-500 font-medium" : "text-stone-400"}`}>{line ?? l.gist}</span>
              </span>
            </button>
          );
        })}
      </div>}
    </div>
  );
}
