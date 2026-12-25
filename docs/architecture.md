# Architecture

Logic Gates Learning Lab is a static single-page app (Vite + React 19 + TypeScript + Tailwind v4).
There is no server, no account and no network API: everything runs in the browser, and progress is
kept in `localStorage` on the learner's device.

## Principles

1. **One logic engine.** Every truth table, circuit value, K-map cell, latch state, equivalence check
   and mark comes from `src/lib/logic`. Components never compute logic themselves, and question
   answers are never typed in by hand where they can be computed.
2. **Content is data.** Lessons, questions, misconceptions and build challenges are typed TypeScript
   data, checked by tests against the engine.
3. **Explainable progress.** Mastery levels and recommendations come from plain rules
   (`src/lib/progress/analytics.ts`), and the UI shows the rule next to the result.
4. **Works offline, degrades gracefully.** A generated service worker precaches the whole build.
   If storage is blocked, the app still works and says that progress will not be kept.

## Layers

```
src/
  lib/logic/        Pure engine (no React, no content)
    types.ts          Bit, Circuit (input/const/gate/output nodes), issues, eval steps
    gates.ts          Gate functions (n-input XOR = odd parity), arity rules, combinations
    circuit.ts        Validation, topological evaluation, describeIssue()
    truthTable.ts     Truth tables from circuits (ICN 1-based, first input = MSB)
    expression.ts     Parser (A', ~A, A.B, AB, +, ⊕, words), evaluation, equivalence, printing
    convert.ts        Expression ↔ circuit, the notes' "peeling" steps
    canonical.ts      Minterms/maxterms, standard SOP/POS
    minimize.ts       Prime implicants and minimum cover (Quine–McCluskey style), leftover-law check
    laws.ts           Law names and forms; checks that one simplification line follows from the
                      last by the law named (search over single-law rewrites, both directions)
    lawSolver.ts      Solves a simplification one law per line, with a plain-words note and a hint
                      for each line: a best-first search over single-law moves, then the
                      standard-form method (expand to minterms, combine pairs) when that fails.
                      Every line it shows is accepted by laws.ts. waysToSolve() finds several
                      ways to the same answer; prove() turns one side of an equation into the
                      other, or gives a row where they differ
    reader.ts         Reads whatever a student types: expression, equation to prove, Σm/ΠM lists
                      (with d()), an output column, words around the question
    kmapSolve.ts      Solves a K-map: forced groups first, don't-cares, every equally simple answer
    universal.ts      NAND-only and NOR-only forms with the lines that lead to them
    tutor.ts          The plain-English reason for each step and each K-map group
    kmap.ts           Gray-code layouts, group rule checks (notes' rules 1–9), cover analysis
    sequential.ts     NOR / NAND / OR-AND latches
    switches.ts       Switch-and-bulb circuits
    explain.ts        Plain-language reasons for gate outputs and steps
  lib/solver/       worker.ts runs the solver in a Web Worker so typing never freezes; client.ts
                    talks to it, and falls back to the page itself where workers are missing.
                    tutorWays() prefers a short route to SOP/POS over a very long one to a form
                    with slightly fewer letters
  lib/assessment/   Questions: types, marking (check.ts), hints and worked solutions (solve.ts),
                    drafts, grading without hints (grade.ts), practice sessions (sessions.ts),
                    builder challenge checking (buildCheck.ts)
  lib/progress/     Local progress store (useSyncExternalStore), XP, badges, analytics
  content/          Curriculum (modules, objectives, statuses), lessons, misconceptions,
                    preset circuits, build challenges
  data/questions/   The original question bank and paper/diagnostic/mastery selection
  components/       UI building blocks (circuits, gates, truth tables, K-maps, latches,
                    adders, IC pinouts, questions, lesson blocks, builder, labs)
  pages/            Route screens
  app/              Router, layout (theme, motion, service worker, badges), error boundary
```

Dependencies only point downwards: `pages → components → content/data → lib/assessment →
lib/logic`. `lib/logic` imports nothing from the rest of the app.

## Routes

| Path | Screen |
|------|--------|
| `/` | Home: question box, three starting points (or progress), lessons, tools |
| `/start` | Start from zero: 0/1, the basic gates in everyday stories, a first truth table, glossary |
| `/solve?q=…` | Solver: answer, steps, K-map, truth table, circuit (also NAND/NOR only), proofs, practice checker |
| `/kmap` | K-map: fill by tapping or typing, solved groups with reasons, or group it yourself |
| `/laws` | The nine laws in words and symbols, each proved by truth table |
| `/learn`, `/learn/:moduleId` | Learning path and the 14 lessons (each with a confidence check and mastery check) |
| `/lab`, `/lab/builder` | Ready-made circuits (step mode), circuit builder. `/lab/expression` and `/lab/kmap` redirect to `/solve` and `/kmap` |
| `/practice`, `/practice/session?…` | Practice hub; sessions by `mode` (rapid, mixed, detective, level), `module` or `misconception` |
| `/exam` | Timed or untimed practice paper with navigator, flags, review |
| `/diagnostic` | 12-question placement quiz without hints |
| `/progress` | Stats, mastery, confidence vs results, badges, papers, settings, export/import/reset |
| `/about` | Sources, originality, privacy, offline use, accessibility, limitations |

Pages are lazy-loaded.

## Design

The look is an exercise book: white and pale blue pages, blue pen for actions, a red margin line
beside working, and a yellow highlighter for what changed and for logic 1. The dark theme is a
blackboard. Tokens are in `src/index.css`. Use rules and white space before boxes, one small corner
radius, no shadows, and sentence case. Interface text is Atkinson Hyperlegible; expressions are STIX
Two Text. `scripts/plain-zero.py` replaces the slashed 0 in the interface fonts, because beginners
read it as another symbol. Write for a student who has never studied ICT.

## State and storage

| Key (`localStorage`) | Owner | Contents |
|----------------------|-------|----------|
| `lgll.progress.v1` | `lib/progress/store.ts` | Lessons, attempts (last 2000), confidence, XP, badges, active days, diagnostic, papers, settings |
| `lgll.exam.v1` | `pages/ExamPage.tsx` | An unfinished practice paper, so a refresh can resume it |
| `lgll.builder.v1` | `components/builder/CircuitBuilder.tsx` | The circuit on the builder canvas and solved challenges |

Every read is wrapped in `try/catch` and passed through a sanitiser, so corrupted or old data
falls back to an empty state instead of crashing. Imports go through the same sanitiser.

## Marking flow

1. A question's input component edits a **draft** (`lib/assessment/draft.ts`).
2. `toResponse()` turns a complete draft into a **response**; blank drafts are not marked.
3. `checkAnswer()` marks it with the engine, returning feedback, wrong cells and the misconception
   a distractor represents.
4. Practice (`QuestionCard`) records the first real answer or revealed solution once
   (`recordAttempt`). Diagnostic and exam answers are marked together at the end by `gradeDraft()`.
   XP is given once per question, and never when the solution was shown first.

## Service worker

`vite.config.ts` contains a small plugin that writes `sw.js` after the build with a precache list
of every emitted file (all lessons and tools). It is cache-first for hashed assets, network-first
for navigations, and falls back to the cached `index.html` when offline. Matching uses
`ignoreVary` because some hosts send `Vary: Origin`, which otherwise stops module scripts matching
the cache (an e2e test caught this). A new version waits until the learner presses **Reload** in
the update bar; the page never reloads by itself on first install.

## Adding content

* **Sinhala:** short text is written beside the English, `say('English', 'සිංහල')` with `useSay()` from
  `src/i18n`. Long text is in `src/content/si/`, and the solver's sentences are in `*.si.ts` files in
  `src/lib/logic`. In `src/content/si/lessons.ts` the texts of a section are in the same order as its
  blocks. `tests/unit/sinhala.test.ts` fails if a text is missing or if its expressions differ from
  the English. Put `lang="en"` around text that stays English. Pages with no Sinhala yet are listed in
  `ENGLISH_ONLY` in `src/app/Layout.tsx`.
* **A question:** add it to a file in `src/data/questions/`. Give it a unique id, module,
  objective and level, and use `[[...]]` for expressions in rich text. Then run `npm test`: the
  question-bank tests check it parses, that the engine marks its answer correct, that hints and a
  worked solution can be generated, and that its misconception references exist.
* **A lesson block:** edit `src/content/lessons/part*.ts`. The lesson tests check quiz question ids,
  expressions and preset circuits.
* **A build challenge:** add it to `src/content/buildChallenges.ts` and a reference solution in
  `tests/unit/builder.test.ts`.
