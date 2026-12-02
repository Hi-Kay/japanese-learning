import Icon from "./Icon.jsx";

// Today's short to-do list in two parts — Review (sentences, kana) and New (a concept,
// a kana step) — done one after another with a single button. After each part, its
// summary offers the next one.
// Once everything is done, `extra` is one more step for a day with more time (or null
// when more wouldn't help today). `onSkipLesson` drops the new concept for today, for a
// day of only reviewing.
export default function TodayPlan({ steps, extra, onStart, onSkipLesson }) {
  const current = steps.find((s) => !s.done);
  const skippable = steps.find((s) => s.skippable && !s.done);
  const anyDone = steps.some((s) => s.done && !s.skipped);
  // The whole plan's length, from each open step's estimate, in steps of 5 minutes.
  const minutes = Math.max(5, Math.round(steps.reduce((a, s) => a + (s.min ?? 0), 0) / 5) * 5);
  const groups = [["review", "Review"], ["new", "New"]].map(([id, label]) => ({ label, steps: steps.filter((s) => s.group === id) })).filter((g) => g.steps.length);
  return (
    <div className="w-full rounded-3xl bg-white border-2 border-rose-200 p-4 flex flex-col gap-3 shadow-sm">
      <div className="flex items-baseline justify-between px-1">
        <span className="text-[11px] font-semibold tracking-widest text-rose-400">TODAY</span>
        {current && <span className="text-[11px] text-stone-400">about {minutes} minutes{anyDone ? " left" : ""}</span>}
      </div>
      {groups.map((g) => (
        <div key={g.label} className="flex flex-col gap-2.5">
          <span className="text-[11px] font-medium text-stone-400 px-1 -mb-0.5">{g.label}</span>
          {g.steps.map((s) => (
            <div key={s.id} className="flex items-center gap-3">
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-semibold ${s.skipped ? "bg-stone-100 text-stone-400" : s.done ? "bg-emerald-500 text-white" : s === current ? "bg-rose-500 text-white" : "bg-rose-50 text-rose-500"}`}>
                {s.skipped ? "–" : s.done ? <Icon name="check" size={14} /> : steps.filter((x) => !x.skipped).indexOf(s) + 1}
              </span>
              <span className="flex-1 min-w-0 flex flex-col leading-tight">
                <span className={`text-sm font-medium truncate ${s.done ? "text-stone-400" : "text-stone-800"}`}>{s.title}</span>
                <span className="text-[11px] text-stone-400 truncate">{s.detail}</span>
              </span>
            </div>
          ))}
        </div>
      ))}
      {current ? (
        <button onClick={() => onStart(current)} className="w-full mt-1 py-3.5 rounded-2xl bg-rose-500 text-white font-medium active:scale-[0.98] transition">
          {anyDone ? `Continue · part ${steps.filter((x) => !x.skipped).indexOf(current) + 1} of ${steps.filter((x) => !x.skipped).length}` : current.resumes ? "Continue" : "Start"}
        </button>
      ) : null}
      {current && skippable && (
        <button onClick={onSkipLesson} className="text-xs text-stone-400 underline underline-offset-2 -mt-1 self-center py-1">Skip the new concept today</button>
      )}
      {current ? null : (
        <>
          <div className="text-sm text-emerald-700 bg-emerald-50 rounded-2xl px-3 py-2.5 text-center">
            Done for today — well done! Everything else is optional.
          </div>
          {extra ? (
            <button onClick={() => onStart(extra)} className="w-full py-3 px-3 rounded-2xl bg-white border-2 border-stone-200 flex flex-col items-center leading-tight active:scale-[0.98] transition">
              <span className="text-sm font-medium text-stone-700">Do another round</span>
              <span className="text-xs text-stone-400 truncate max-w-full">{extra.title}</span>
            </button>
          ) : (
            <div className="text-[11px] text-stone-400 text-center px-2">That's plenty for one day. It sticks best when you come back tomorrow.</div>
          )}
        </>
      )}
    </div>
  );
}
