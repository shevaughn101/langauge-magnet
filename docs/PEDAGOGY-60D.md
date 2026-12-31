# 60-Day Deduction-First & Trilingual Transfer Pedagogy

This document defines the pedagogical rules enforced by the curriculum schema, pack validator (`scripts/validate-packs.mjs`), and interactive player/studio.

## 1. Core Principles (Deduction-First Spanish)

Inspired by guided-discovery audio courses (such as *Language Transfer*'s Thinking Method), learners build sentences actively rather than memorizing isolated vocabulary tables:

1. **Positive Transfer Before Rote Memory**
   - Anchor new Spanish vocabulary in shared Latin/English cognates via systematic suffix transforms:
     - `-tion` → `-ción` (`attention` → `atención`)
     - `-ty` → `-dad` (`university` → `universidad`)
     - `-ous` → `-oso` (`curious` → `curioso`)
     - `-ly` → `-mente` (`normally` → `normalmente`)
   - Every Day 1–60 unit specifies a concrete `deductionRule` explaining *why* the form works rather than asserting a rule to memorize blindly.

2. **Slot-Based Sentence Frames**
   - Every day teaches reusable frames composed of interchangeable slots (e.g., `[connector] + [want/need] + [infinitive] + [object]`).
   - Learners manipulate one slot at a time before recombining multiple slots in an unrehearsed prompt.

3. **Pause-and-Think Prompt Loop**
   - Prompts default to **answer hidden** so the learner produces the target sentence aloud or mentally before revealing.
   - Audio playback supports both normal speed (`1.0×`) and careful breakdown speed (`0.78×`) using browser speech synthesis (`es-ES` / `es-MX`, `zh-CN`, `ko-KR`).

4. **Polarity & Tense Flips**
   - Learners never stop at a single affirmative statement. Core drills systematically flip:
     - **Polarity:** affirmative ↔ negative (`lo quiero` ↔ `no lo quiero`)
     - **Modality:** statement ↔ question (`¿puedes venir?`)
     - **Tense/Aspect:** present ↔ near future (`voy a…`) ↔ completed past (preterite) ↔ ongoing/background past (imperfect) ↔ conditional/hedging (`podría…`, `diría que…`)

5. **Spoken Recycling & Self-Repair**
   - Later blocks recycle earlier frames (clitics, connectors, modal verbs) inside longer narratives, hedging expressions, and spontaneous repair markers (`o sea`, `mejor dicho`, `perdón, quería decir…`).

## 2. 60-Day Spanish Progression (6 Phases × 10 Days)

| Phase | Days | Title | Core Structural Focus |
| --- | --- | --- | --- |
| 1 | 1–10 | Core Frames & Cognates | `-ción`/`-dad`/`-oso`/`-mente`, SVO building, negation, modal infinitives, `ir a` near future |
| 2 | 11–20 | Gender, Articles & Clitics | Noun agreement, `ser` vs `estar`, direct/indirect object pronouns, double-object placement |
| 3 | 21–30 | Past Anchors | Present perfect (`he + -do`), preterite timeline, imperfect backdrop, past-tense contrasts |
| 4 | 31–40 | Future, Hypotheticals & Subjunctive | Synthetic future, conditional, `si` clauses, `espero que` / `quiero que` triggers |
| 5 | 41–50 | Connected Narratives & Hedging | Discourse connectors, relative clauses (`que`/`donde`), stance/hedging, reported speech |
| 6 | 51–60 | Fast Spoken Repair & Fluency | Self-repair markers, filler economy, emphasis/fronting, rapid Q&A recycling, unrehearsed monologues |

## 3. Simultaneous Trilingual Switching (ES / ZH / KO)

Inspired by polyglot immersion and cross-language switching workflows (such as *Victor AI*'s direct target-language practice and rapid multi-language track switching):

1. **One Core Meaning, Three Grammars**
   - Every trilingual set pairs a single `coreMeaning` across:
     - **Spanish (`es`):** Inflected SVO, gendered nouns, pre-verbal clitics.
     - **Mandarin (`zh`):** Topic-prominent SVO, zero verb conjugation, aspect particles (`了`, `过`, `在`), classifiers, mandatory tone marks in pinyin.
     - **Korean (`ko`):** Strict verb-final **SOV**, agglutinative particles (`은/는`, `이/가`, `을/를`), politeness levels (`-요` polite default), Hangul paired with clear romanization.

2. **Four Switch-on-the-Fly Drill Modes**
   - `recognise`: Hear or view a target frame and map it back to the core meaning + structural slots.
   - `build`: Given the core meaning and language badge, assemble the sentence aloud using the slot pattern before revealing.
   - `flip`: Transform an already-built frame by polarity, tense/aspect, or politeness level across the active language(s).
   - `transfer`: Switch directly from one target language (e.g., `es`) to another (`zh` or `ko`) using the same core meaning without passing through English word order.

3. **Explicit Cross-Language Interference Warnings**
   - Every trilingual set includes at least one concrete `interferenceWarnings` entry highlighting a specific rule conflict learners commonly mix up (for example: *do not carry Spanish SVO verb-second order into Korean SOV*, or *do not conjugate Mandarin verbs for person/tense the way Spanish does*).

## 4. Quality & Validator Guardrails

The automated pack validator (`scripts/validate-packs.mjs`) enforces:
- All **60 consecutive Spanish days** (`1` through `60`) exist with zero gaps and zero duplicates.
- Every Spanish day has: `phase` (`1..6`), `title`, `objective`, `deductionRule`, at least 2 `frames`, at least 4 `prompts` covering drill modes, and `recyclingTags`.
- Every trilingual parallel set has: complete `es`, `zh` (with `hanzi` and `pinyin`), and `ko` (with `hangul` and `romanization`) realizations, all four drill prompts (`recognise`, `build`, `flip`, `transfer`), and non-empty `interferenceWarnings`.
- Zero stub placeholders (`TODO`, `TBD`, `FIXME`, `...`) anywhere inside course data files.
