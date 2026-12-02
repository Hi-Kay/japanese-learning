# 日本語 — Japanese Learning

A small, installable web app (PWA) for learning Japanese from scratch — with a focus
on being able to say and understand simple sentences. It covers the core sentence
patterns, everyday vocabulary, the two kana alphabets, and the first few hundred kanji,
with spaced repetition, listening practice, and handwriting practice.

**Live app: https://hi-kay.github.io/japanese-learning/**

Open it on a phone and use *Add to Home Screen* to install it like a native app. It
works offline and needs no account. Only the optional AI Tutor goes online (see below).

---

## What's inside

The app has three tabs: **Today** (the daily plan), **Library** (everything to browse
or practice freely) and **Tutor**. Romaji, text size and voice sit behind **Settings**.
The Library has four sections:

| Section | Content |
| --- | --- |
| **Kana** | Hiragana (46) and Katakana (46) in gojūon rows of five, plus dakuten (が), handakuten (ぱ), yōon (きゃ), sokuon (っ) and chōon (long vowels) |
| **Kanji** | Kanji N5 (180 characters) and RTK 1–200, grouped into stages of 20 — optional |
| **Words** | 8 vocabulary categories (175 words/phrases) plus your own saved words — optional |
| **Concepts** | 23 concepts, one core sentence pattern each (137 sentences, ~100 useful words) |

The **Tutor** is an AI tutor (Claude or Mistral, with your own key) you can write or
speak to — see [AI Tutor](#ai-tutor).

Concepts, in order: X is Y (は…です) · Questions & "not" (か, じゃないです) ·
Asking for things (をください) · Saying how many (一つ, 二つ) · Doing things (を + verb) · Topic + object + verb ·
Not doing (ません) · Going somewhere (に) · Where it happens (で) · There is / I have
(があります) · Likes (が好きです) · Wanting (たいです) · The past (ました) · Whose it is (の) ·
"Me too" (も) · "And" and "with" (と) · What it's like (〜いです) · Describing a thing
(おいしい寿司) · Clock times (〜時に) · From / until (から, まで) · Suggesting (ましょう,
ませんか).

Vocabulary categories: Greetings & Basics, Numbers, Days & Time, Survival Phrases,
Common Verbs, Adjectives, Food & Restaurant, Travel & Directions.

## The learning method

The app opens with the **Today plan** — about 10–15 minutes, in two parts. **Review**:
the sentences that are due (at most 8), then the kana that are due (at most 12).
**New**: one new concept (or finish the current one), then one small kana step. A new
concept waits while the last one isn't learned yet or more than one review's worth of
sentences is open. Then "Done for today". On a day with more time, **Do another round**
then suggests one more step at a time — open reviews first, then one more concept, then
one more kana step — and says so
when more wouldn't help. One button runs the parts in order; after each part its summary shows the score
and offers the next one. Everything else is optional.

During an exercise, **Back** offers the previous exercise, the lesson's explanation, or
home — your place is kept, so you can continue where you left off. After each answer,
**Ask why** opens a short chat with the AI tutor about that sentence (needs a tutor key).

The Sentences section is built on a few well-supported principles:

- **Patterns, not word lists.** A small number of sentence patterns carry most everyday
  Japanese. Each lesson teaches one, reusing a small controlled vocabulary of useful
  words, so every sentence is understandable except the one new thing (research on
  formulaic sequences / "chunks" links them to fluency).
- **See the structure.** Every sentence is shown as colored blocks — topic, object,
  place, time, ending — with the hiragana above each kanji and the English meaning
  under each word. Japanese becomes: *blocks tagged by particles, verb last*.
- **Teach, then test.** Each lesson opens with the pattern, the new words, and all
  example sentences with audio — before any exercise.
- **Recognize before you produce.** Exercises get harder as a sentence settles in:
  *listen and pick the meaning* → *build it from tiles* (with two extra tiles that don't
  belong) in the first session, then from the first review on *say it*: you see the
  English, say the Japanese out loud from memory, then look at the answer, hear it, and
  rate yourself ("Yes" / "Not yet"). One review in between is *build it from audio
  alone* (a form of dictation, which trains hearing individual words). A missed
  sentence comes back with *pick the missing particle*.
- **Retrieval + spacing.** Every answer is checked automatically and feeds the same
  spaced-repetition scheduler; practice testing and distributed practice are the two
  techniques rated "high utility" in Dunlosky et al.'s 2013 review. Re-practicing on
  the same day doesn't count as remembering — a sentence is *mastered* only once
  you've recalled it again days later.
- **Mistakes come back.** A wrong answer returns at the end of the session.
- **Listen and repeat.** Every answer plays the correct sentence (with a slow
  option) and prompts you to say it aloud — a light form of shadowing.
- **Word order is flexible, and the app knows it.** In build exercises, any
  grammatical ordering of the blocks before the verb is accepted (and pointed out),
  which is itself one of the most useful things to internalize about Japanese.

## How the other tabs teach

- **Introduction before testing.** A character you've never seen appears first as a
  `NEW` card showing the character together with its sound/meaning — it's only
  quizzed after you've met it.
- **Labeled exercises.** Every test card is marked `READ` (see the character, recall
  the sound) or `WRITE` (hear the sound, draw the character), so the two kinds of
  practice are clearly different on purpose.
- **Read / Write / Mix.** For kana you can practice one direction only, or both.
- **Kana are checked, not self-rated.** Reading cards are multiple choice with the
  characters people actually confuse (ぬ/め, シ/ツ, ソ/ン): see a kana and pick its sound,
  hear a sound and pick the kana, or read a short word from the concepts. Writing stays
  a drawing you compare yourself. A few characters that aren't due are mixed into each
  round, so it isn't always the same handful.
- **Marks & sound changes.** Dakuten, handakuten, yōon, sokuon and chōon each get a
  short explanation, then auto-graded *read* and *listen* questions whose wrong answers
  are the real mix-ups (が vs か, ぱ vs ば, きゃ vs きや, きって vs きて, ビール vs ビル).
  Sokuon and chōon are taught with minimal pairs — word pairs where only the small っ
  or the long vowel changes the meaning — which you can tap to hear side by side.
- **Small chunks.** Kana are grouped by gojūon row, kanji into stages of 20, each
  with its own *Practice* button and progress count.
- **Spaced repetition.** A Leitner box system schedules each item: a miss comes back
  after a minute; once an item is *learned* (answered correctly in practice), reviews
  follow a daily rhythm — tomorrow, in 3 days (*mastered*), 10 days, a month — and are
  due from the start of that day, so one review a day clears them.
- **Writing practice.** The stroke-order animation plays inside the practice box and
  you trace on top of it; write-from-memory cards let you draw blind, then reveal the
  real character over your strokes to compare.
- **Listening practice.** In Words, a *Listen* round plays audio first and you recall
  the word before revealing it.
- **Hiragana readings.** Kanji readings (and words written with kanji) are shown in
  hiragana; a *Romaji on/off* switch in the header controls the romaji helper line
  everywhere in the app.
- **One progress signal.** During a session: a progress bar and "N left". Your score
  appears once, on the summary screen, with a *Redo the ones you missed* option.
- **Daily streak** to keep the habit going.

## Other features

- **Add your own words** with a built-in offline dictionary (485 common words) that
  fills in the rest in either direction — type `dog` and get 犬 / いぬ · inu, or type
  犬 (or いぬ) and get the English.
- **Save to My Words** from any kanji or vocabulary card.
- **Audio** for every sentence, lesson word, kana and vocabulary item is pre-recorded
  with a neural Japanese voice, so it sounds the same on every device and works offline.
  Only the Tutor's answers and single kanji use the device's built-in voice.
- Works **offline** after the first visit; stroke diagrams are cached once viewed.

## AI Tutor

An optional AI agent working on the app's own data. It runs on **Claude or Mistral** —
whichever you have a key for. Create one at
[console.anthropic.com](https://console.anthropic.com) or
[console.mistral.ai](https://console.mistral.ai/api-keys), set a spending limit, and
paste it in the Tutor tab; pick the provider there too, and switch at any time, even
in the middle of a chat. Either way it uses that provider's cheap tier (Claude Haiku or
Mistral Small), so a practice session typically costs well under one cent.

The agent loop, the tools and their schemas are the same for both. Everything that
differs between the two APIs lives in one file,
[`app/src/lib/providers.js`](app/src/lib/providers.js); the terminal version does the
same port in [`agent/PORTING.md`](agent/PORTING.md), which lists the six differences
side by side.

- **Speaking drill — "Say it in Japanese":** you get an English sentence from lessons
  you've practised (the ones you struggle with first), say it in Japanese, and the tutor
  checks it and reads the correct version aloud.
- **Speak or type:** the 🎤 button uses the browser's speech recognition (Safari or
  Chrome), with a 日本語 / English switch. Spoken Japanese is corrected and the right
  sentence is read aloud so you can repeat it.
- **Uses your data through tools:** looks words up in the built-in dictionary, saves
  words and sentences straight into My Words, and reads your progress to focus on
  what you get wrong. Small chips show which tools it used.
- **Drill results are saved** as separate *speaking* progress (same five boxes as the
  rest of the app): sentences you say wrong come back first in the next drill.
- **Memory between chats:** the tutor keeps up to 15 short notes about you ("mixes up
  これ and ここ") that are added to its instructions at the start of every chat. Tap
  *Tutor remembers…* to read or delete them.
- Readings appear above kanji, as everywhere in the app.

How it works: [app/src/lib/tutor.js](app/src/lib/tutor.js) is a plain agent loop with
no framework — the model picks a tool, the app runs it, the result goes back, repeat.
The same idea as a terminal script is in [agent/](agent/).

## Repo layout

```
.
├── app/                     # the application (Vite + React + Tailwind)
│   ├── src/
│   │   ├── components/      # UI: Sentences + exercises, Study, Vocabulary, WritePanel…
│   │   ├── data/            # sentence lessons, kana, kanji, RTK 200, vocabulary, dictionary
│   │   └── lib/             # SRS, sentence checking, furigana, romaji→kana, storage…
│   ├── public/              # app icons
│   └── vite.config.js       # build + PWA manifest/service worker
├── agent/                   # the AI tutor as a terminal script (where it started)
├── .github/workflows/       # GitHub Pages deploy
└── japanese-standalone.html # the original single-file prototype (kept for reference)
```

## Development

```bash
cd app
npm install
npm run dev
```

The dev server serves the app under the `/japanese-learning/` path (the same base
path it uses in production), so a bare `localhost:5173` gives you nothing — open
http://localhost:5173/japanese-learning/. The port is pinned (`--strictPort`), so if
5173 is already taken the server stops with an error instead of quietly moving to the
next free port, where you would be looking at a different app.

```bash
npm run build     # production build into app/dist
npm run preview   # serve that build locally
npm run lint
```

## Deploying

Pushing to `main` is all it takes — a GitHub Actions workflow builds `app/` and
publishes it to GitHub Pages. The live site updates within about a minute.

If you ever move the app to a different URL, change `BASE` in
[app/vite.config.js](app/vite.config.js) to match the new path (or `'/'` for a
custom domain).

## Data & privacy

All progress lives in the browser's `localStorage` on the device — there is no
backend and no account:

| Key | What it holds |
| --- | --- |
| `progress` | Spaced-repetition box and due date per item |
| `deck` | Your saved words |
| `streak` | Daily streak and review count |
| `kanaMode` | Read / Write / Mix preference |
| `showRomaji` | Romaji on/off |
| `tutorApiKeys` | Your API keys, one per provider, if you use the Tutor |
| `tutorProvider` | Which provider the Tutor uses (Claude or Mistral) |
| `tutorChat2` | The current Tutor conversation |
| `tutorMicLang` | Microphone language (日本語 / English) |
| `speaking` | Speaking-drill results: box, due date and last answer per sentence |
| `tutorMemory` | The tutor's notes about you (its memory between chats) |
| `textSize` | Text size (Normal / Large / Extra large) |

The Tutor sends your messages, its notes about you and the data its tools read
(saved words, progress summary, drill results) to whichever provider you chose —
Anthropic or Mistral — using your key, and spoken input goes through your
browser's speech recognition (Apple or Google). Nothing else leaves the device.

Because it's stored per device, progress doesn't sync between your phone and
computer, and clearing site data resets it.

## Credits

Stroke-order data from [KanjiVG](https://kanjivg.tagaini.net/) (CC BY-SA 3.0).
The RTK set follows the character ordering of *Remembering the Kanji* (6th ed.) by
James Heisig, with standard dictionary meanings and readings.
