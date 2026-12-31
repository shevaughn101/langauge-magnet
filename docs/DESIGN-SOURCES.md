# Design Sources & Open-Source References

This document records the open-source design systems, UI/UX skill repositories, icon libraries, and typography foundations reviewed and adopted for this application, along with license verification and exact design decisions.

## 1. Curated Repositories & License Audit

| Repository | URL | License | What We Adopted |
| --- | --- | --- | --- |
| `nextlevelbuilder/ui-ux-pro-max-skill` | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | MIT | Design-system-first workflow (define tokens, contrast, typography scale, and anti-patterns before building components); clear spacing hierarchy and focused editorial dark/light palette discipline. |
| `shadcn-ui/ui` | https://github.com/shadcn-ui/ui | MIT | Component ownership pattern (local, customizable Tailwind-styled React components instead of opaque theme overrides), accessible focus rings, muted surface layering, and card/panel composition. |
| `radix-ui/primitives` | https://github.com/radix-ui/primitives | MIT | WAI-ARIA interaction model for tabs, segmented controls, disclosures, and keyboard-navigable dialogs (roving tabindex, `aria-selected`, Escape handling, visible focus-visible indicators). |
| `lucide-icons/lucide` | https://github.com/lucide-icons/lucide | ISC | Minimal, uniform-stroke SVG icon language (`lucide-react`), tree-shakable imports, consistent `strokeWidth` and sizing across audio controls, language toggles, and warning indicators. |
| `fontsource/fontsource` | https://github.com/fontsource/fontsource | MIT (tooling) / SIL OFL-1.1 (fonts) | Multilingual typography pairing strategy supporting Latin (`es`, English), Simplified Chinese (`zh`), and Hangul (`ko`) with balanced optical metrics and offline/self-hostable fallback stacks. |
| `JanSzewczyk/design-system` | https://github.com/JanSzewczyk/design-system | MIT | Semantic typography utility hierarchy (`display`, `heading`, `body`, `label`) and semantic surface/foreground color tokens inspired by Tailwind v4 CSS variables. |

> **License Compliance Note:** All adopted references use permissive open-source licenses (`MIT`, `ISC`, or `SIL OFL-1.1`). No GPL/AGPL code is copied.

## 2. Design System Decisions

### Palette & Contrast (WCAG AA+)
- **Editorial Paper Light Theme (default):** Calm, distraction-free study canvas to reduce visual fatigue during daily 20–35 minute audio/prompt loops.
  - Background canvas: `#f7f5f0` (warm paper)
  - Elevated card surface: `#ffffff`
  - Primary ink: `#18181b` (contrast ratio > 15:1 on canvas/surface)
  - Muted secondary ink: `#52525b` (contrast ratio > 6.5:1 on white)
  - Hairline borders: `#e4e0d8`
- **Language Accent Coding** (paired with explicit text labels `ES`, `ZH`, `KO` so meaning never relies on color alone):
  - **Spanish (`es`):** Terracotta `#b45309` / soft tint `#fef3c7`
  - **Mandarin (`zh`):** Jade `#0f766e` / soft tint `#ccfbf1`
  - **Korean (`ko`):** Indigo `#3730a3` / soft tint `#e0e7ff`
  - **Interference Warning:** Crimson `#9f1239` / soft tint `#ffe4e6`

### Typography Hierarchy
- **Display / Frame Titles:** High-legibility sans with tight tracking (`-0.02em`), distinct weight separation (`600`–`700`) between the core meaning anchor and the target-language output.
- **Multilingual Script Stack:**
  - Latin (`es` / English / Pinyin / Romanization): `"Inter", "Segoe UI", system-ui, -apple-system, sans-serif`
  - Mandarin (`zh`): `"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`
  - Korean (`ko`): `"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`
  - Monospace (grammar formulas & day codes): `ui-monospace, SFMono-Regular, Menlo, monospace`
- **Line Height & Readability:** Minimum `1.5` line height for instructional prose, generous `1.7` line height for stacked script + annotation lines (Hanzi + Pinyin/tones, Hangul + romanization).

### Layout Hierarchy & Audio/Prompt Player Ergonomics
1. **Top Navigation Bar:** Minimal single-row bar with neutral view switcher (`60-Day Spanish`, `Trilingual Studio`, `Progress`) and subtle daily streak/completion indicator. No decorative brand bloat.
2. **Primary Study Canvas (`max-w-5xl` centered):** Clear visual separation between:
   - **Prompt Stage** (core meaning, task mode badge: `recognise` | `build` | `flip` | `transfer`, think-first timer/pause prompt)
   - **Audio Controls Bar** (Play/Speak via Web Speech API with language-specific voices, slow/normal rate toggle `0.78×` / `1.0×`, Reveal/Hide answer, Previous/Next keyboard shortcuts)
   - **Deduction Breakdown & Recycling Drawer** (slot frame decomposition, rule note, cognate link, and interference warning collapsed or revealed on demand so learners think *before* reading)
3. **Simultaneous Trilingual Side-by-Side Grid:** Responsive 1-column mobile / 3-column desktop (`lg:grid-cols-3`) aligned horizontally by shared **meaning slot** so learners can compare word order (SVO in `es`/`zh` vs. SOV in `ko`) at a glance.

### Accessibility Guardrails
- Full keyboard workflow in the player: `Space` (play/speak), `Enter` (reveal/next), `ArrowLeft`/`ArrowRight` (step cards), `1`–`4` (select drill mode or self-grade).
- Visible `:focus-visible` outlines on every interactive control.
- `aria-pressed` on toggle pills (language visibility, script/romanization visibility, playback rate).
- `aria-live="polite"` region announcing card changes, drill mode switches, and reveal states.
- Color-blind-safe language badges (`ES`, `ZH`, `KO` text codes always rendered alongside accent borders).
- Minimum `44px` touch target height on primary mobile controls.
