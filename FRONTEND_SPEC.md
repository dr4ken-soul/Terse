# Terse — Frontend Specification

> **PROPOSED SPECIFICATION, USER REVIEW REQUIRED.** Gates 0–14 are closed and recorded in
> `GATE_DECISIONS.md`; every value below is a decision, not a guess by the agent. No application
> code is written until the user approves this file, `APP_BLUEPRINT.md`, `BUILD_GUIDE.md` and
> `CLAUDE.md`. This is the specification of record: there is no earlier draft, no version suffix
> and no `v1` to fetch or reconcile against.
> Chain truth and census figures: `CORE_ENGINE.md`. Statement types: **[U]** user-provided ·
> **[D]** decision · **[A]** assumption · **[R]** research-backed.

## 1. Metadata

- **Project:** Terse. **Date:** 2026-12-01. **Status:** Ready for review. The only version.
- **Target:** responsive web app. Desktop-first data console, full mobile support to 360px.
- **Out of scope:** accounts, escrow, DeWEB hosting, 3D scene layer, photography.
- **Event:** X Layer TapeOut Accelerate, deadline 2026-12-07 23:59 UTC. **[U]**

### Decided inputs that shape this spec

| Item | Value | Type |
|---|---|---|
| Dials | VARIANCE 6 / MOTION 5 / DENSITY 8 | [U] |
| Navigation | Hybrid: desktop header, mobile bottom task bar | [U] |
| Hero | Editorial headline + three-beat strip + input | [U] |
| Background | Persistent canvas drafting grid, low contrast | [U] |
| Motion | Shared-element morph, entrance stagger, expansion for focus mode | [U] |
| Density | 8px base grid, 48px rows, generous rhythm | [U] |
| Icons | Hand-authored SVG, 2px stroke | [U] |
| Logo | User-supplied raster, logo alone in the header | [U] |
| Reduced motion | OS setting plus an in-app toggle in the footer | [U] |

## 2. Product and user task

- **Purpose:** turn a described rule into the smallest provably correct NAND netlist and prove it on X Layer. **[D]**
- **Primary user:** protocol engineer, DAO ops lead or founder who must enforce a rule on-chain and does not want to pay for gates they do not need. **[D]**
- **Primary task:** describe a rule → watch three agents compete → accept the winner → optionally tape out.
- **Success outcome:** a netlist, a gate count, an equivalence result, and a link a colleague can re-check.
- **Constraints:** no database; wallet only at tape-out; nothing invented on screen; keys server-side only.

### Fingerprint (§0C)

```text
User and task:        Has a rule; needs the cheapest correct circuit; distrusts marketing
Metaphor:             an assay office for logic. Weigh it, cut it, stamp the weight
Composition:          one specimen on a lit stage, evidence rail to the right, strict grid
Information rhythm:   dense data, hairline separation, air around the specimen only
Image role:           the gate graph is the imagery. No photography, no 3D, no decoration
Type character:       Archivo display, Inter body, IBM Plex Mono for every number
Interaction signature: gate elimination while the equivalence row stays green
Motion character:     mechanical, short, interruptible; one long beat per run
Constraints:          read-only chain reads, one real tape-out, no fabricated data
```

**Distinctiveness check, monochrome, imagery hidden:** the page reads as a worksheet with verdicts. No left-copy/right-art hero, no feature-card deck, no pricing table, no testimonial band. The first screen shows a real circuit, its smaller twin, and an input.

### Journey

```text
/ (idle) → headline → 140 vs 72 strip → type rule → Run
   → three lanes stream (live gate counts) → verdict table + detail pane
        ↘ any agent fails → run halts → Resume keeps completed lanes
   → select candidate → equivalence strip → Connect (optional, header) → Tape out
   → receipt dialog → wallet → pending → confirmed + eval comparison → permalink
```

### Routes

| Route | Entry | Direct link | Back | State kept |
|---|---|---|---|---|
| `/` | public | yes | normal | spec in URL after a run |
| `/r/[run]` | after a run | yes, reproducible | returns to `/` restored | entire run |
| `/catalogue` | public | filters in query | returns to grid position | view mode, scroll |
| `/catalogue/[fn]` | specimen | yes | returns to that specimen | focus index |
| `/verify` | public | `?p=&c=` | normal | last query |
| `/method` | public | yes | normal | anchor |

## 3. Creative direction

- **Concept:** an assay office for logic. Weigh, cut, stamp.
- **Why:** the value is measured reduction, so the instrument leads and the brand voice stays out of the way.
- **Trend signal:** none required. The nearest honest principle is "quiet utility and information craft", which is durable rather than fashionable. **[R]**
- **Avoid:** neon gradients, glow on every surface, animated mesh, floating capsule nav, feature-card grids, invented proof, purple-to-blue.
- **Restraint:** one signature motion (gate elimination). Everything else is a short fade, a transform of 8px, or a colour change.

**Positioning copy (Gate 14, approved).**

> **Lead.** A circuit with twice the gates it needs costs twice as much to ship. Terse finds the smaller one.
>
> **Proof.** Three models propose, a minimiser cuts, and the chain's own `eval()` agrees with ours on every row.

- Lead line alone: `<meta name="description">`, OG description, footer brand line under the logo.
- Both lines: opening paragraph of `/method`, and the narration for the video's second beat.
- Register: plain first. No "AI", "agentic", "decentralised", "revolutionary", "seamless", "empower".
- These strings are Gate 14 decisions. Editing them is a decision, not a copy tweak.

## 4. Design system

### Tokens

```css
:root {
  --bg:          #08090A;  --surface:  #0B0D0F;  --surface-2: #111417;  --surface-3: #171B1F;
  --ink:         #F3F5F6;  --ink-soft: #B6BEC3;  --ink-muted: #79838A;
  --line:        rgba(243,245,246,0.12);  --line-strong: rgba(243,245,246,0.28);
  --pass:        #37D67A;  --fail: #FF6B6B;  --warn: #E8B45A;   /* verdicts only */
  --grid-ink:    rgba(243,245,246,0.04);                        /* canvas backdrop ceiling */
  --font-display:'Archivo',system-ui,sans-serif;
  --font-body:   'Inter',system-ui,sans-serif;
  --font-mono:   'IBM Plex Mono',ui-monospace,monospace;
  /* spacing, 8px base */
  --s-1:8px; --s-2:16px; --s-3:24px; --s-4:32px; --s-5:48px; --s-6:64px; --s-7:96px;
  /* motion */
  --dur-fast:120ms; --dur-base:200ms; --dur-slow:320ms; --dur-beat:560ms;
  --ease-out:cubic-bezier(.16,1,.3,1); --ease-inout:cubic-bezier(.65,0,.35,1);
}
```

Density: 8px base grid, spacing steps `8 / 16 / 24 / 32 / 48 / 64 / 96`, table rows **48px**,
control heights 40px (compact) and 48px (primary). Content max width 1360px, measure limited to
`68ch` for prose.

### Type

| Role | Class |
|---|---|
| Numeral display | `font-[family-name:var(--font-mono)] text-[44px] leading-[1] tracking-[-0.02em] tabular-nums md:text-[56px]` |
| Page title (H1) | `font-[family-name:var(--font-display)] text-[32px] leading-[1.06] tracking-[-0.02em] md:text-[44px]` |
| Section | `font-[family-name:var(--font-display)] text-[20px] leading-[1.25] md:text-[24px]` |
| Body | `font-[family-name:var(--font-body)] text-[16px] leading-[1.6] text-[var(--ink-soft)]` |
| Small | `text-[14px] leading-[1.5]` |
| Meta | `font-[family-name:var(--font-mono)] text-[12px] leading-[1.4] uppercase tracking-[0.12em] text-[var(--ink-muted)]` |
| Data | `font-[family-name:var(--font-mono)] text-[14px] leading-[1.4] tabular-nums` |

### Recipes

| Element | Classes |
|---|---|
| Shell | `mx-auto w-full max-w-[1360px] px-4 md:px-6 lg:px-8` |
| Page | `relative min-h-dvh bg-[var(--bg)] text-[var(--ink)] antialiased` |
| Panel | `rounded-[2px] border border-[var(--line)] bg-[var(--surface)]` |
| Stage panel | `relative rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)]` + inner drafting grid (below) |
| Primary button | `inline-flex h-12 items-center justify-center gap-2 rounded-[2px] bg-[var(--ink)] px-5 text-[14px] font-medium text-[var(--bg)] transition-colors duration-[120ms] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:bg-[var(--surface-3)] disabled:text-[var(--ink-muted)]` |
| Secondary button | `inline-flex h-12 items-center gap-2 rounded-[2px] border border-[var(--line-strong)] px-4 text-[14px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]` |
| Textarea | `min-h-[152px] w-full resize-y rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] p-4 text-[16px] leading-[1.6] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus-visible:border-[var(--ink-soft)] focus-visible:outline-none` |
| Input | `h-12 w-full rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 font-[family-name:var(--font-mono)] text-[14px] text-[var(--ink)] focus-visible:border-[var(--ink-soft)] focus-visible:outline-none` |
| Table | `w-full border-collapse [&_th]:h-10 [&_th]:border-b [&_th]:border-[var(--line-strong)] [&_th]:text-left [&_td]:h-12 [&_td]:border-b [&_td]:border-[var(--line)] [&_td]:text-left` |
| Divider | `h-px w-full bg-[var(--line)]` |
| Pass chip | `inline-flex items-center gap-1.5 rounded-[2px] border border-[color-mix(in_srgb,var(--pass)_40%,transparent)] px-2 py-1 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--pass)]` + word + glyph |

### Icons

Hand-authored inline SVG only, **2px stroke**, `linecap="square"`, 16px and 20px, `currentColor`.
No icon package, no emoji, no typed glyphs. Every icon-only control has an accessible name;
decorative icons are `aria-hidden="true"`.

### Brand

The header shows the **supplied raster logo alone**, no adjacent wordmark. Constraints: `h-8 w-auto
max-w-[140px] object-contain`, `srcset` at 1x and 2x, never displayed above the file's native
pixel width, never cropped, recoloured, sharpened or traced. "Terse" appears as text only in the
`<title>`, the footer legal line and the method page. Until a usable file exists, a typeset
wordmark stands in and the gap is recorded as a blocker, not filled with a drawn symbol.

**Asset received 2026-12-01.** `Three-Way Convergence Emblem.png`: 1254×1254, RGB, white mark on a
solid `#060608` plate. Measured mark: **678 × 627 px**, occupying x 288–965 and y 336–962, aspect
**1.081:1**. Prepared without altering the mark: the plate is keyed out to alpha (white kept, edge
softness preserved) and the margin trimmed, leaving a master of exactly the mark's own bounds. Files
in `assets/`: `terse-logo-master.png` (678×627), `terse-logo-96.png`, `terse-logo-64.png`,
`terse-logo-32.png`, `terse-logo-favicon-512.png`. Nothing was traced, redrawn, recoloured,
sharpened or upscaled.

The mark reads as three streams converging into one, which is exactly what the arena does with three
models, so it is used as supplied rather than explained.

**Where the files are.** `S:\Hackathon\Terse\assets` — that is the project root
`S:\Hackathon\Terse` plus its `assets` folder, and it is the only location. Every path in this
document is relative to that root. Look there, and nowhere else. Match files by name and size,
listed here so a wrong or missing file is caught before it is used:

| File | Bytes | sha256 (first 16) |
|---|---|---|
| `terse-logo-master.png` | 137,475 | `3c83185809507103` |
| `terse-logo-32.png` | 1,313 | `5e8176da075eb77f` |
| `terse-logo-64.png` | 3,526 | `1926f29c8096e99b` |
| `terse-logo-96.png` | 6,803 | `8b2a619b35bf58ae` |
| `terse-logo-favicon-512.png` | 110,210 | `c23a6b8d1c8e3080` |
| `terse-icon-180.png` | 16,014 | `17b311a45a29ac6e` |

If a file is missing or does not match, stop and say so; do not substitute, regenerate or redraw one.

**Which file goes where (binding, for whoever builds this).**

| File in `S:\Hackathon\Terse\assets` | Copies to | Used for | Rendered at |
|---|---|---|---|
| `terse-logo-master.png` (678×627) | not shipped | source of record; footer at 2x if a larger render is ever needed | never above native width |
| `terse-logo-32.png` (35×32) | `public/brand/logo-32.png` | header and footer, 1x | 32 px tall (`h-8`) |
| `terse-logo-64.png` (69×64) | `public/brand/logo-64.png` | same `<img>`, 2x descriptor | — |
| `terse-logo-96.png` (104×96) | `public/brand/logo-96.png` | same `<img>`, 3x descriptor | — |
| `terse-logo-favicon-512.png` (512²) | `app/icon.png` | browser tab, Next App Router picks it up automatically | served at 16–512 |
| `terse-icon-180.png` (180²) | `app/apple-icon.png` | iOS home screen, opaque `#08090A` field | 180 px |
| `logo-legibility.png`, `logo-in-header.png`, `logo-files-preview.png`, `terse-logo-view-on-dark.png` | not shipped | review artefacts only, never referenced by the app | — |

The header markup, exactly:

```tsx
<a href="/" aria-label="Terse, home" className="flex shrink-0 items-center">
  <img
    src="/brand/logo-32.png"
    srcSet="/brand/logo-64.png 2x, /brand/logo-96.png 3x"
    width={35}
    height={32}
    alt=""
    className="h-8 w-auto max-w-[140px] object-contain"
    decoding="async"
  />
</a>
```

The footer uses the identical element at the same `h-8`. `width`/`height` are the intrinsic
35×32 of the 1x file, so the box is reserved and nothing shifts on load. The link carries the
accessible name, so the image is `alt=""` and is not announced twice.

**Brand rules the build must not break.** No second mark, no redrawn or generated alternative, no
use of the raw upload in `uploads/`, no plate or box behind the mark, no recolour or invert, no
display below 32 px tall, no text set beside it in the header, no shadow. The file is placed and
sized; nothing else is done to it.

**Header size: `h-8` (32 px), decided 2026-12-01** on the user's instruction to stop deferring
detail decisions. At `h-6` (24 px) the mark's internal ribs measure 0.5 px and dissolve; at 32 px
they measure 0.7 px and read as hairlines. Footer stays `h-8`. The header is 56 px tall, so a 32 px
mark occupies 57% of its height and leaves the nav untouched.

**Logo export spec (the standing requirement, for any future re-export).**

| Property | Value |
|---|---|
| Display frames | Header **32 px** tall, max 140 px wide (`h-8`). Footer **32 px** tall (`h-8`). Favicon 512 px square |
| Largest render | 32 px tall; the master is 678×627, so it is never displayed above native width |
| Master file | **PNG**, 24/32-bit **with alpha**, sRGB, transparent background, **256 px tall** (128 px is the floor), width proportional, **trimmed to the ink** |
| Not accepted | JPEG, WebP, a screenshot of a logo, a file with transparent margin around the mark, a dark mark with no light variant |
| Aspect cap | 140 ÷ 24 = **5.83:1**. Wider than that hits the width limit before the height limit and draws under 24 px in the header; if the supplied mark exceeds it, raise the cap rather than shrink the mark |
| Colour | Field is `#08090A`. A dark mark needs a light variant exported by the brand owner. No recolouring, inverting, outlining or white plate by us, ever |
| Wanted, optional | 512×512 transparent square for favicon and OG mark; the original vector if one exists |
| Acceptance | Log filename, pixel size, aspect ratio, alpha, bytes. Render at 24 px and 32 px on `#08090A` and confirm legibility. Confirm no margin was exported. Confirm nothing in the build redraws it |

Why the frame matters, in numbers: `object-contain` fits the **file's** bounding box into the box, so
transparent margin is scaled as part of the image. A 256×256 file whose ink occupies 200×80 centred
is scaled to 24 px tall as a whole, which draws the mark at 80 ÷ 256 × 24 = **7.5 px**. Trimmed to
200×80, the same box draws it at a true **24 px**.

### Background layer (persistent, canvas)

- One `<canvas>` fixed behind everything: `fixed inset-0 z-0 pointer-events-none`, `aria-hidden="true"`.
- **Style:** drafting grid, hairline rules on an 8px minor and 96px major module, plus corner
  registration marks in the outer margins.
- **Contrast ceiling:** `--grid-ink` at 4% alpha. The grid is never drawn beneath the verdict
  table or the equivalence strip; those sit on `--surface` panels.
- **Cost limits:** `devicePixelRatio` capped at **1.5**; redraw coalesced into a single
  `requestAnimationFrame` on scroll and resize only; no continuous loop; paused on
  `document.visibilitychange`; destroyed and recreated on route change with listeners removed.
- **No substitute.** The backdrop is this canvas and nothing else. There is no CSS grid stand-in,
  no image, no library, and no "light mode" of the background. Under reduced motion the same
  canvas draws one static frame and draws no further frames. The cost limits above are the
  performance contract; if a device misses them, the module is optimised and re-measured, never
  swapped for a cheaper visual. If `getContext('2d')` returns null, that is a defect to fix or
  report, not a state to ship.

### Layer order

`z-0` canvas backdrop · `z-10` content · `z-20` sticky table heads · `z-40` header and mobile task
bar · `z-50` popover · `z-[70]` focus mode · `z-[80]` tape-out dialog · `z-[90]` urgent live region.
One focus trap at a time; Escape closes the topmost and returns focus to its trigger.

## 5. Screens

```text
Terse
├── /                   Arena: hero, run, verdict, tape-out
├── /r/[run]            Run permalink, report sheet
├── /catalogue          Specimens: lead + grid + table toggle + focus mode
│   └── /catalogue/[fn] One function
├── /verify             Workbench: two inputs, verdict below
├── /method             Essay with four diagrams
└── footer              Colophon
```

## 6. Screen specifications

### 6.1 Shell

- **Desktop header** `fixed inset-x-0 top-0 z-40 h-14 border-b border-[var(--line)] bg-[var(--bg)]/85 backdrop-blur-md`: logo left (link to `/`), rendered at `h-8` (32 px), agent status strip centre, then nav links `/catalogue` `/verify` `/method`, then the **connection control**. The connection control is the single wallet entry point and exists on every route: disconnected reads `Connect wallet` (secondary button, `h-9`), connected reads a truncated mono address `0x1234…abcd` with an accessible label `Wallet connected, 0x…`, plus a menu for `Disconnect` and `Copy address`. Hidden below `md`, where it moves into the mobile bar's overflow.
- **Agent status strip:** three cells, dot 6px + model short name, mono 11px uppercase. Dot colours: idle `--ink-muted`, running `--warn`, done `--pass`, failed `--fail`; each with a text state, never colour alone. Idle reads `3 agents idle`.
- **Mobile bottom task bar** `fixed inset-x-0 bottom-0 z-40 h-16 border-t border-[var(--line)] bg-[var(--bg)]/95 pb-[env(safe-area-inset-bottom)]`: four targets `Arena`, `Library`, `Verify`, `Method`, each ≥44×44px, 20px icon above an 11px label, current route marked `aria-current="page"` plus a 2px top rule. Connect lives in the Arena header row on mobile, not the bar.
- No hamburger, no drawer, no hidden menu.

### 6.2 `/` Arena

**Idle (the hero).** Vertical order, all inside the shell:

1. **Headline** `Find the smallest correct circuit` — H1, `max-w-[24ch]`, no sub-headline above it.
2. **Three-beat strip** `mt-8 grid grid-cols-1 gap-px border-y border-[var(--line)] md:grid-cols-3`:
   - **Beat 1, deployed:** a real 8-bit adder circuit that uses 140 gates, read live
     (`0xb4b64d0270040e67a71d23d50a726d033cb0384a`, circuit 1). Caption `Deployed today`, the
     gate count in numeral display, the processor address in mono, and the block number.
   - **Beat 2, the cut:** a compact live gate graph of the same function with redundant gates
     removed, animated by the signature elimination on first view only.
   - **Beat 3, minimal:** the 72-gate equivalent (`0xeab9f1fba310dbfd80cd2090679c80f155257f88`,
     circuit 6), the saving in gates **and in OKB at the live transistor price**.
   Each beat is a link to `/catalogue/[fn]`. All three figures carry block numbers. If any read
   fails, that beat renders `Unavailable` with its error class, never a placeholder number.
3. **Input block** `mt-10 max-w-[720px]`: the textarea, the primary `Run the competition`, and the
   hint `Free to run. No wallet needed.`
   **No mode switch.** There is no model-mode switch anywhere in the arena. Every run executes
   the three Groq models (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b`), runs
   the deterministic minimiser on each proposal, and verifies equivalence. If `GROQ_API_KEY` is
   missing, the run fails at the stage header with `GROQ_API_KEY missing` and one recovery action.
4. **Example specs** `mt-4 flex flex-wrap gap-2`: three ghost chips that fill the textarea with a
   real rule (`Payday cap`, `Allowlist with cooling off`, `Quorum threshold`).
5. **Census strip** `mt-12 border-t border-[var(--line)]`: directly after the example chips and
   directly before the footer. Heading row (`h-12`, `WHAT THE CENSUS FOUND` left,
   `76 distinct netlists across 1,161 circuits · block 77,348,110` right) and three `h-12` rows
   (`4-bit adder, carry in` `36 gates · 72 gates` `half the gates exist`; `8-bit adder, carry in`
   `72 gates · 140 gates` `half the gates exist`; `NAND, 2 inputs` `3 gates` `copied 170 times`),
   each linking to its specimen detail route, using `--ink` and `--ink-muted` only (never `--pass`),
   with no count-up or animation. Gap to the footer is ≤96px at 1440px and 360px.

**Running.** Per the approved progressive model, `mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]`.
Left rail (`lg:sticky lg:top-20`) holds the spec read-only in mono 13px plus `Edit spec` and the run
clock. Right is the stage panel with three lanes, each `grid grid-cols-[148px_minmax(0,1fr)_96px]
items-center gap-4 border-b border-[var(--line)] px-4 py-3`: agent name and dot, live gate graph
(`h-[104px]`), live gate count. **Feedback is counters and state words only** — no spinner, no
skeleton, no progress bar. States per lane: `Waiting`, `Proposing`, `Minimising`, `Done`,
`Failed`.

**Failure (your decision).** The run halts. The failed lane keeps its place with `Failed` and the
verbatim error class; a `Resume run` button appears in the stage header. Resuming keeps the
completed lanes' results and restarts only the failed one. No silent fallback, no auto-retry.
Errors appear **in place, at the point of failure**, naming the cause and the one action that helps.

**Verdict.** Stage becomes `lg:grid-cols-[minmax(0,1fr)_minmax(360px,480px)]`. Left: the ranked
table (48px rows). Columns `Agent`, `Gates`, `Rows checked`, `Result`, `Δ vs deployed`. Rows are
buttons driving a single `selectedCandidateId`; winner row gets `bg-[var(--surface-2)]` and a 2px
left rule. Right (`lg:sticky lg:top-20`): function label, selected candidate's graph (`h-[300px]`),
the equivalence strip, and the actions `Tape out this netlist` (primary, wallet-gated) and
`View full netlist` (secondary).

**Count-up rule, binding.** Numerals may animate upward **only** where the underlying value is a
live measurement: the gate count during minimisation and the run clock. Verified outputs, row
counts, savings, fees, block numbers and hashes appear as final values with no animation, because
an interpolated version of those numbers is a figure that never existed.

**Tape-out dialog** (native `<dialog>`, `z-[80]`, 200ms fade + 4px rise): a **receipt**.
Line items in mono, right-aligned figures: `Tape-out fee`, `Transistors (n × unit price)`,
`Network fee`, then a rule and `Total`. Below: `You are signing for <gates> gates on processor
<address>`. If disconnected, the same panel carries the connect control inline (`Connect wallet
to continue`), using the identical connect flow as the header, so one connection state serves both
entry points. Then `Cancel` and `Sign and tape out`. States: `Awaiting wallet` → `Pending` (hash,
truncated middle, explorer link) → `Confirmed` (block number, then the chain `eval()` bits beside
ours) · `Rejected in wallet` · reverted (verbatim reason, `Retry` re-reads the fee first).
Success is **inline proof**, on the same screen, never a separate page or a toast alone.

### 6.3 `/r/[run]` — report sheet

Single column, `max-w-[820px]`, in reading order: spec, agents and their models, candidate table,
selected candidate's netlist, equivalence strip, and any tape-out record. Recomputed server-side
on request, with the banner `Recomputed at request time` when a fresh read differs from the
recorded run. `Copy link` copies the canonical URL. No wallet controls, no editing affordances.

### 6.4 `/catalogue`

Header: H1 `What the ecosystem contains`, the census line (`76 distinct netlists across 1,161
sampled circuits`), census block number, census date. **Lead specimens** (top three by saving):
`grid grid-cols-1 gap-4 md:grid-cols-3`, large cards. **Grid:** remaining functions,
`grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4`, small cards. **View toggle** `Table |
Gallery` in the query string with `aria-pressed`. **Filters** in one line with counts; empty state
`No netlists match those filters.` plus `Clear filters`.

**Focus mode** (`z-[70]`, expansion from the originating card, 560ms): fixed full-bleed surface,
specimen centred at `min-h-[60dvh]` with its graph at full width, caption block bottom-left, a
six-item filmstrip (`h-20`) below. Arrow keys and two 44px buttons move; `Escape` and a visible
`Close` return to the grid **at the card you entered from**, with focus restored.

### 6.5 Equivalence strip (shared)

```text
PASSES ✓   65,536 of 65,536 rows checked              block 77,348,110
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
ours 0b1011…    chain eval() 0b1011…    identical
```

Container `rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface-2)] p-4`. Row 1:
pass chip, rows checked, block number. Row 2: 4px equivalence bar, per-row ticks, `--fail` where
a row disagrees. Row 3: both bit strings in mono, horizontally scrollable with a fade edge. Sampled
runs read `4,096 sampled rows` and the chip is `SAMPLED`, never `PASSES`.

### 6.6 `/verify` — stacked workbench

One column, `max-w-[720px]`. Two inputs (`Processor address`, `Circuit ID`), primary `Verify`, then
the result panel below in reading order: equivalence strip, decoded function label, the netlist in
a scrollable mono block with copy, and the waste line (`This circuit uses 140 gates. The smallest
known equivalent uses 72.`). Sequential circuits: `Sequential circuit (nState = 4). eval() is
unavailable.` and stop. No split layout for two fields.

### 6.7 `/catalogue/[fn]`

`grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]`: graph and netlist left;
evidence right (gates deployed, gates minimal, saving in gates and in OKB at the live transistor
price, example `processor:circuitId`, block numbers, licence note). `Take the netlist` copies the
exact bytes with the block number in a comment.

### 6.8 `/method`

`max-w-[68ch]` prose essay in four rungs, each with a heading, two to four sentences and one
diagram: (1) spec to vectors, (2) candidate to minimiser, (3) the equivalence sweep, (4) our bits
versus `eval()`. Diagrams 3 and 4 are generated from a real netlist with dagre geometry and styled
to the token set; 1 and 2 are hand-authored SVG on the same 8px module. Diagram 3 is the only
scroll-linked element in the product: progress drives the bar fill, is reversible, and resolves to
a complete static diagram under reduced motion. No scroll-jacking anywhere.

### 6.9 Footer

`border-t border-[var(--line)]`, three columns `md:grid-cols-[2fr_1fr_1fr]`: brand block (raster
logo `h-8` or typeset wordmark, one line describing the product), links, chain facts in mono
(factory, market, chain 196, census block, licence). Below: the **Motion control**
(`Reduce motion` switch, persisted in `localStorage`, defaulting to the OS setting) and the line
`Read-only against mainnet except the tape-out action.` No newsletter, no closing slogan.
`<main>` uses natural document height (no `flex-1` or forced `min-height` spacer) so the gap
between the last content block and the footer stays ≤96px at both 1440px and 360px.

## 7. Interaction, states, motion

### Interaction table

| Element | Input | Change | Feedback | Reverse | Alternative |
|---|---|---|---|---|---|
| Textarea | type | local | character count, no live validation errors | native undo | paste |
| `Run` | click / ⌘↵ | idle → running | button label swaps to `Running`, strip turns warn | `Cancel` aborts readers | keyboard |
| Lane | stream event | per-agent status | dot + state word + gate count | — | live-region text |
| Verdict row | click / ↑↓ | `selectedCandidateId` | fill + left rule + pane swap | another row | Tab + Enter |
| Specimen card | click | navigate | 120ms colour change | back | Enter |
| Card → detail | activation | shared-element morph | card expands into page over 320ms | back reverses | reduced motion cuts |
| Focus mode | ←→ / buttons | index | filmstrip moves 320ms | Escape | Close button |
| `Tape out` | click | dialog opens | focus to dialog heading | Cancel / Escape | keyboard |
| `Connect wallet` | click | EIP-1193 request | button → `Connecting…` → address | `Disconnect` | — |

### State inventory

| Flow | Empty | Loading | Success | Error |
|---|---|---|---|---|
| Run | `Describe a rule to begin.` | counters and state words | verdict + detail | failed lane + `Resume run` |
| Equivalence | `No rows checked yet` | mono `checking…` | strip + block | `eval() reverted: <reason>` |
| Catalogue | — | reserved card boxes | grid / table | `Census data unavailable` + retry |
| Verify | `Enter a processor and circuit ID.` | checking | decoded result | `No circuit at that ID` / sequential refusal |
| Wallet | disconnected | `Connecting…` | address shown | `Wallet request rejected` |
| Tape-out | fee reading | `Awaiting wallet` → `Pending` | `Confirmed` + eval match | rejected / reverted / insufficient funds |

Offline: a persistent strip `You are offline. Chain reads will fail.` Cached results stay readable
with their recorded block numbers. Nothing is simulated.

### Motion contracts (exact)

| Motion | Trigger | Values | Timing / easing | Reduced motion |
|---|---|---|---|---|
| **Gate elimination (signature)** | candidate finishes minimising | removed nodes `scale 1→0.92`, `opacity 1→0`; edges `opacity 1→0`; relayout | 560ms, 8ms stagger capped at 40 gates, `--ease-inout` | nodes unmount immediately, count jumps |
| **Entrance stagger** | first load of `/` | headline, strip, input: `translateY 8px→0`, `opacity 0→1` | 200ms each, 200ms apart, `--ease-out`, once per session (`sessionStorage`) | all visible immediately |
| **Shared-element morph** | card → `/catalogue/[fn]`, and back | origin card's box morphs to the detail title block; graph fades in beneath | 320ms, `--ease-inout` | cut; standard 120ms content fade instead |
| Route change (all other) | navigation | content region `opacity 0→1` | 120ms | instant |
| Focus mode open | card expand | surface `opacity 0→1`; graph `scale .98→1`, adopting card geometry | 560ms, `--ease-out` | instant |
| Dialog open / close | `Tape out`, `Cancel` | `opacity` + `translateY 4px` | 200ms, `--ease-out` | instant |
| Press | pointer down | background / border colour only | 120ms | same |
| Verdict rows | run completes | handled by the entrance values above, cap 6 rows | — | instant |
| Method diagram 3 | scroll progress | bar fill `scaleX 0→1` mapped to section progress | scroll-driven, reversible | static complete diagram |
| Graph camera | candidate selected | **instant reframe**, no easing | 0ms | same |

Nothing loops. No ambient motion except the background grid's static rendering. The morph runs
**only** when the origin card is measured in the viewport and its box is layout-stable; otherwise
the product falls back to the 120ms content fade, and the reason is logged in the dev console, not
shown to the user.

## 8. Responsive

| Context | Layout | Navigation | Must stay visible |
|---|---|---|---|
| 360–479px | one column; strip beats stack; rail above stage | bottom task bar | headline, input, `Run` |
| 480–767px | same, wider gutters | bottom bar | same |
| 768–1023px | verdict stacks, table above pane | header + strip | table + `Tape out` |
| ≥1024px | split stage, sticky rail and pane `top-20` | header + strip + connect | graph + equivalence strip |
| `max-height:640px` | hero padding `pt-16`, graphs capped at `min(40dvh,300px)` | — | input + `Run` |
| 200% zoom | grids collapse to one column, rem-based type | — | no clipping |

Horizontal scrolling is permitted only for the bit string and the netlist block, each with a
visible fade affordance. Page-level right-edge browser scrollbars are hidden across all routes
(`scrollbar-width: none` and `::-webkit-scrollbar { display: none }`) while preserving wheel,
trackpad, touch, and keyboard scrolling.

## 9. Accessibility

Semantic landmarks, one `h1` per route, visible 2px focus ring on every control, focus return on
every overlay, polite live regions for streaming and verdict changes, real `<table>` semantics
with row buttons, 48px rows and 44×44px minimum targets, 200% zoom reflow, and a documented
contrast measurement for every state pair. Verdicts are always a word plus a glyph, never colour
alone. Gate graphs and the canvas backdrop are `aria-hidden` duplicates with a text equivalent
(`View netlist`). Reduced motion follows the OS setting and the footer switch, which overrides it
in both directions; the chosen value persists. No meaning is carried by motion, hover or position.

## 10. Technical approach

| Item | Decision | Licence |
|---|---|---|
| Framework | Next.js App Router, React 19, TypeScript | MIT |
| Styling | Tailwind with the token layer above | MIT |
| Chain | `viem` against `https://rpc.xlayer.tech` | MIT |
| Graphs | `@xyflow/react` 13.0.3 + `dagre` 0.8.5 | MIT |
| Motion | `motion` 14.14.0 | MIT |
| Backdrop | native `<canvas>` 2D, no library | — |
| Tests | `vitest` for the engine port | MIT |

No MCP, no agent skill, no CLI, no icon package, no component registry, no 3D library, no video
tool. `elkjs` is explicitly **not** used (EPL-2.0). Keys: `GROQ_API_KEY`, `XLAYER_RPC_URL`,
`DEPLOYER_PRIVATE_KEY` in `.env.local` only.

## 11. Acceptance criteria

- [ ] Hero shows a real 140-gate circuit, its 72-gate equivalent, and the saving in gates and OKB, each with a block number.
- [ ] Count-up appears only on the live minimisation counter and the run clock; every verified figure is final on arrival.
- [ ] Shared-element morph runs from a visible card every time it is triggered: the catalogue keeps its cards mounted and un-virtualised so a measured origin always exists, and no fade substitutes for the morph. Reduced motion cuts it.
- [ ] A judge can run, select, verify and read a permalink without a wallet; the wallet appears only for tape-out.
- [ ] Connect is reachable from the header on every route and from inside the tape-out receipt, sharing one state.
- [ ] Tape-out shows live line items before signing, and confirms with hash, block and the eval comparison inline.
- [ ] Agent failure halts, states the cause in place, and resumes without losing completed lanes.
- [ ] Background canvas: DPR ≤1.5, no continuous loop, paused when hidden, absent beneath the verdict table, one static frame under reduced motion, and no measurable scroll jank at 360px on a mid-range device. No CSS grid or image stand-in exists in the build.
- [ ] Sequential circuits refused with an explanation; sampled runs labelled `SAMPLED`.
- [ ] Keyboard-only completion of every flow; screen-reader pass on the verdict table, equivalence strip and dialog.
- [ ] No horizontal page overflow at 360px; no invented metric, logo, screenshot or testimonial anywhere.
- [ ] Contrast measured on default, hover, focus, disabled, pass, fail and warn pairs.

## 12. Handoff

- **Open:** the logo file, and the three values that cannot exist before the transaction (tape-out processor, circuit ID, public URL).
- **Assumptions:** judges read the 140-vs-72 comparison as a money argument; the three Groq model IDs remain available at build time.
- **Risks:** canvas backdrop on low-end phones; Groq limits during a live run; transistor supply for the tape-out; raster logo on a near-black field.
- **Order:** engine port → chain reads → `/verify` → catalogue → arena (deterministic) → Groq agents → tape-out → method → hero strip → polish.
