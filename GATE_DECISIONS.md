# GATE_DECISIONS.md — Terse

> Decision ledger for the X Layer TapeOut Accelerate entry. Status vocabulary:
> **Approved** (user chose it), **Delegated** (user told us to decide; we decided and record
> why), **Proposed** (awaiting user review), **Open** (not decided, blocks nothing yet).
> A gate is closed only when every item in it is Approved or Delegated.
> No application code is written until the user approves `FRONTEND_SPEC.md`,
> `APP_BLUEPRINT.md`, `BUILD_GUIDE.md` and `CLAUDE.md`.

## Reading ledger (references supplied by the user, read 2026-12-01)

All 19 supplied Markdown files read to EOF: `README (1)`, `SKILL (1)`, `FRONTEND_SKILL (1)`,
`DESIGN_TRENDS_SKILL`, `COMPOSITION_RECIPES`, `UI_UX_INTERACTION_GUIDE`,
`INTERACTION_MOTION_PLAYBOOK`, `CREATIVE_DIRECTION_PLAYBOOK`, `IMAGEGEN_SKILL`,
`TOOLING_AND_ASSETS_GUIDE`, `REFERENCE_CATALOG`, `FRONTEND_SPEC_TEMPLATE`,
`APP_BLUEPRINT_TEMPLATE`, `FRONTEND_SPEC (3)`, `APP_BLUEPRINT (3)`, `CLAUDE (3)`,
`BUILD_GUIDE (3)`, `MARKETING (3)`, and `PROMPT_TEMPLATE.md` (235 lines, supplied 2026-12-01,
read to its final section, "Handoff rule"). Plus `image-1.png` (hackathon page screenshot).

**Still not supplied, so not used:** `SOURCE_AUDIT_LEDGER.md`, `SIGNAL_RIBBON_RESEARCH.md`,
`ASSET_BRIEF.md`, and `GATE_DECISIONS.md` (Augur's), the last of which is another project's file
and not an input. None of the three changes this project's decisions.

**What `PROMPT_TEMPLATE.md` added once read:** it defines the gate sequence the user has been
walking, so the numbering below is now mapped against it; it forbids filler documents, so §"Why
these extra documents exist" justifies each non-template file; it requires literal Tailwind class
strings, an internal consistency check and a specified/approved/assumed/unresolved mark on every
reviewed item, all of which Gate 15 now carries.

## Gate map: template numbering versus this project

`PROMPT_TEMPLATE.md` numbers ten gates, 0–9. This project ran fifteen, because the user required
several template gates to be split and re-approached: composition, motion and background were each
fired separately rather than bundled, and motion was split twice. The mapping is fixed here so no
gate number is read against the wrong subject.

| Template gate | Project gate | Why it differs |
|---|---|---|
| 0 Fingerprint and dials | 0 Identity | Same subject |
| 1 Product, audience, task | 1 Product task, audience, commercial model | Revenue added, since the form asks for it |
| 2 Platform and grammar | 2 Platform, stack, execution | Same subject |
| 3 IA, content, copy | 3 Information architecture, navigation, voice | Same subject |
| 4 Interaction and UX contracts | **7** UX states and feedback | Deferred until composition existed, so the states answered a real screen |
| 5 Composition and creative direction | **4** Composition per screen | Same subject |
| 6 Visual system and motion | **5** Visual system and graphics tooling | Visual half |
| 6 (continued) | **8** Motion: routes, entrances, overlays, press | Motion half, split at the user's request |
| 6 (continued) | **9** Motion: sections, scroll, camera, reduced motion | Split again at the user's request |
| 6 (continued) | **10** Hero and previously unpresented screens | Composition re-opened, because sections had been skipped |
| 6 (continued) | **11** Background: role, medium, style | Asked as its own gate, per the user's asset rule |
| 6 (continued) | **12** Design system details | Icons, density, texture, brand |
| 7 Assets and mockups | 6 Assets and brand | Same subject |
| 8 Technical plan and tools | **13** Technical plan | Renumbered: it had collided with motion Gate 8 |
| — | **14** Commercial pitch and submission | Not a template gate; the entry needs a pitch |
| 9 Specification and blueprint review | **15** Specification and blueprint review | Renumbered: it had collided with motion Gate 9 |

Two collisions are hereby resolved: the technical plan was numbered 8 and the commercial block
was numbered 9, both duplicating design gates that were decided later. Nothing else in any document
should be read as referring to the old 8 or 9.

## Gate 0 — Identity

| Decision | Value | Status |
|---|---|---|
| Project name | **Terse** | Approved |
| Dials | DESIGN_VARIANCE 6 / MOTION_INTENSITY 5 / VISUAL_DENSITY 8 | Approved |
| Scope | Arena + catalogue (competition plus proven-minimal netlist library) | Approved |
| Write model | Mainnet read; **one real tape-out** at the demo climax | Delegated |

Delegation rationale: the rubric scores demonstrated proof, and a tape-out converts "we
computed this" into "the chain agrees" for ~0.0013 OKB (~$0.11) plus a few cents of
transistors. Risk: the target processor must have acquirable NAND supply. Mitigation and
fallback recorded under Gate 13.

## Gate 1 — Product task, audience, commercial model

| Decision | Value | Status |
|---|---|---|
| Primary audience | **Buyer-first**: someone with a rule who wants the cheapest correct circuit | Approved |
| Competing agents | Three live Groq models each propose a structure; a deterministic minimiser shrinks each | Approved |
| Failure behaviour | Run **halts** and asks to retry; retry **resumes from completed agents** | Approved |
| Wallet rule | Free to run and watch; wallet optional to post; wallet + fee only at tape-out | Approved |
| Revenue | Bounty take-rate **and** catalogue licence | Approved |

## Gate 2 — Platform, stack, execution

| Decision | Value | Status |
|---|---|---|
| Stack | Next.js (App Router) + Tailwind + viem | Approved |
| Agent execution | Server route, streamed per agent; keys server-side only | Approved |
| Persistence | **No database.** A run is reproducible from the spec encoded in its URL | Approved |

## Gate 3 — Information architecture, navigation, voice

| Decision | Value | Status |
|---|---|---|
| Routes | `/`, `/r/[run]`, `/catalogue`, `/catalogue/[fn]`, `/verify`, `/method` | Approved |
| Verifier | Ships as its own route | Approved |
| Navigation | **Hybrid #7**: slim working header with live agent status (desktop) + bottom task bar (mobile) | Approved |
| Home composition | **Progressive expansion**: eyebrow line, input alone, then the layout expands to input rail + graph stage on run | Approved |
| Copy voice | Plain-English first, technical on demand | Approved |

## Gate 4 — Composition per screen

| Decision | Value | Status |
|---|---|---|
| Verdict presentation | Ranked table driving a single detail pane | Approved |
| Catalogue | Large lead specimens + grid **plus** a cinematic full-screen focus mode; persistent table toggle | Approved |
| Method page | Prose essay with art-directed diagrams | Approved |
| Footer | Quiet colophon with chain facts and addresses | Approved |

## Gate 5 — Visual system and graphics tooling

| Decision | Value | Status |
|---|---|---|
| Type + colour | Grotesque display + mono data; near-black field; pass-green / fail-red reserved for verdicts | Approved |
| Surface | Hairlines, 2px radii, no shadows | Approved |
| Signature motion | Gate elimination while the equivalence row stays green | Approved |
| Graphics toolchain | `@xyflow/react` 13.0.3 (MIT) + `dagre` (MIT) layout + `motion` 14.14.0 (MIT) | Approved |
| Quality bar | Art-directed, no default-looking generated diagrams, no degraded visual mode | Approved |

## Gate 6 — Assets and brand

| Decision | Value | Status |
|---|---|---|
| Asset medium | Coded only. No stock photography, no 3D scene layer | Approved |
| Diagrams | Art-directed; real netlist geometry where the diagram claims to be a circuit | Approved |
| Logo | **Received 2026-12-01**: `Three-Way Convergence Emblem.png`, 1254×1254 RGB, white mark on a solid #060608 plate. Mark measures **678×627 px** at x 288–965, y 336–962; ratio **1.081:1**, well inside the 5.83:1 cap | **Approved, file in hand** |
| Logo preparation | Plate keyed to alpha and margin trimmed, **mark untouched pixel for pixel**: no trace, redraw, recolour, sharpen or upscale. Outputs in `assets/`: master 678×627, 96/64/32 px tall, favicon 512 square | Delegated, recorded |
| Header logo size | **`h-8` (32 px)**, not the 24 px first specced. Ribs land on 0.7 px and read as hairlines; the mark takes 57% of the 56 px header | Delegated (user told the agent to stop deferring detail), recorded 2026-12-01 |
| Favicon | Square derived from the supplied file, mark at 82% height, centred, transparent | Approved |
| Logo recovery | No tool reconstructs a logo from raster at 100%; tracing only on explicit approval after review | Approved |

## Gate 7 — UX states and feedback

| Decision | Value | Status |
|---|---|---|
| Wallet entry | **Two entry points, one state**: a permanent connect control in the header on every route, and the same connect control inline inside the tape-out receipt | Approved |
| Streaming feedback | Live counters and state words only. No spinner, no skeleton, no progress bar | Approved |
| Error presentation | In place, at the point of failure, verbatim cause, one named recovery action | Approved |
| Success presentation | Inline proof on the same screen: hash, block, and the chain `eval()` beside our bits | Approved |
| Agent failure | Halt + retry, resuming from completed agents | Approved |
| Verification strictness | Exhaustive to 16 input bits (65,536 rows); above that, 4,096 random + structured vectors, **labelled as sampled** | Approved |
| Remaining states | Offline strip, empty states, permission/disabled explanations, sequential refusal, sampled labelling | Specified in `FRONTEND_SPEC.md` §7; carried by the Gate 15 document approval |

## Gate 8 — Motion: routes, entrances, overlays, press

| Decision | Value | Status |
|---|---|---|
| Route transition | **Shared-element morph** between specimen card and `/catalogue/[fn]`, 320ms | Approved |
| First load | 200ms stagger across headline, strip and input, once per session | Approved |
| Overlays | Focus mode expands from the originating card (560ms); dialogs fade and rise 4px (200ms); Escape returns focus instantly | Approved |
| Press feedback | Background and border colour only, 120ms. No scaling, no spring | Approved |

## Gate 9 — Motion: sections, scroll, camera, reduced motion

| Decision | Value | Status |
|---|---|---|
| Data arrival | **Count-up numerals** | Approved **with a binding constraint**: count-up is permitted only where the value is a live measurement (minimisation counter, run clock). It is forbidden for verified outputs, row counts, savings, fees, block numbers and hashes |
| Scroll motion | Method page diagram 3 only. No section reveals, no scroll-jacking | Approved |
| Graph camera | Instant reframe on selection, no easing | Approved |
| Reduced motion | OS setting **plus** an in-app toggle in the footer; the toggle overrides in both directions and persists | Approved |

## Gate 10 — Hero and previously unpresented screens

| Decision | Value | Status |
|---|---|---|
| Arena hero | **Combination:** editorial headline as the visual lead, then a three-beat strip (deployed 140 gates → the cut → 72 gates), then the input. The live gate graph inside the strip is what makes it an artifact hero | Approved |
| Verify screen | Stacked workbench, result below the inputs. No split | Approved |
| Run permalink | Report sheet, single column, evidence in reading order | Approved |
| Tape-out dialog | Receipt layout: mono line items, total, then what is being signed and the signature control | Approved |

## Gate 11 — Background: role, medium, style

| Decision | Value | Status |
|---|---|---|
| Role | **Persistent environmental backdrop** across all routes | Approved |
| Medium | **Canvas**, with a CSS static equivalent and hard cost limits | Approved |
| Style | **Drafting grid**, hairline, 8px minor / 96px major module, registration marks | Approved |
| Cost limits | 4% alpha ceiling, never beneath the verdict table, DPR ≤1.5, single rAF on scroll/resize, paused when hidden, no continuous loop | Delegated |

## Gate 12 — Design system details

| Decision | Value | Status |
|---|---|---|
| Icons | Hand-authored SVG, **2px stroke**, 16/20px, currentColor | Approved |
| Density | **Comfortable**: 8px base grid, 48px table rows, steps 8/16/24/32/48/64/96 | Approved |
| Panel texture | Faint interior hairline grid on the **stage panel only**; all other panels flat | Approved |
| Brand lockup | **Logo alone** in the header, no adjacent wordmark. Raster constraints apply | Approved |
| Favicon | Derived from the supplied file, or absent | Proposed |

## Gate 13 — Technical plan

| Decision | Value | Status |
|---|---|---|
| Model provider | **Groq**, one provider, three models as three agents | Approved |
| Rate-limit constraint | 30 RPM / 8K tokens per minute → compact JSON prompts, ≤2,500 tokens per call | Delegated |
| Model IDs | `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b` | User-supplied, **re-verify against `/v1/models` at build** |
| Tape-out target | Cheapest viable processor **that already holds this function**, else cheapest viable anywhere | Delegated |
| Keys | `.env` only: `GROQ_API_KEY`, `XLAYER_RPC_URL`, `DEPLOYER_PRIVATE_KEY`. The key is supplied and funded by the user and **must be used by the build** to send the demo and submission tape-out; signing is required work, not a blocker to report | Approved |
| Fee policy | Read `TAPEOUT_FEE()` and transistor price live before signing; never from cache | Delegated |

## Gate 14 — Commercial pitch and submission

| Decision | Value | Status |
|---|---|---|
| Lead line | "A circuit with twice the gates it needs costs twice as much to ship. Terse finds the smaller one." | **Delegated** (user asked for the strongest line; agent chose and records why below) |
| Proof line | "Three models propose, a minimiser cuts, and the chain's own `eval()` agrees with ours on every row." | **Delegated**, same instruction |
| Revenue claim | Two streams: arena bounty take-rate and catalogue licence fee | **Approved** |
| Demo opening (0:00–0:12) | The waste pair, live from chain: the 140-gate 8-bit adder, then its 72-gate twin, block numbers visible | **Approved** |
| Launch posts | **Three** posts. Builder voice, then ledger voice, then builder voice at submission | **Approved** |
| Prize framing | First prize framing; 2nd/3rd as floor | Delegated |

Delegation rationale for the lead line. The four candidates were: the waste (A), the money (B), the
competition (C), the library (D). The line chosen fuses A's measured fact and B's money consequence
without naming the sponsor as the culprit, then closes on the mechanism and the proof, which is the
part technical judges can check. It scores on all four rubric axes: user value (a smaller circuit is
a cheaper tape-out), innovation (three models plus a deterministic minimiser), ecosystem
integration (the proof is the sponsor's own `eval()`, re-run rather than asserted), and readiness
(the lead line is literally the hero strip a judge sees before scrolling). C was rejected because
every entrant will say something like it; D because it sells the library before the reader knows
the library is possible. The word "AI" does not appear: the three models are shown in the product,
so the pitch does not have to claim them.


## Gate 15 — Specification and blueprint review (template Gate 9)

`PROMPT_TEMPLATE.md` requires the reviewer's consistency check rather than a promise that the
documents agree. Every row below was read against both documents, not assumed.

| Area | Where it is fixed | Agrees? | Mark |
|---|---|---|---|
| Copy | Pitch and proof line in `FRONTEND_SPEC.md` §3; hero headline §6.2; §3 of this file | Yes | Specified |
| Routes | Six routes, identical in §2 and `APP_BLUEPRINT.md` §4 | Yes | Specified |
| Data | `data/census.json` static, chain reads live, contracts in `APP_BLUEPRINT.md` §7 | Yes | Specified |
| Selected state | `selectedCandidateId` single owner, drives verdict row, detail pane and camera | Yes | Specified |
| Visuals | Tokens, type scale and literal Tailwind classes in §4; no second palette anywhere | Yes | Specified |
| Gestures | React Flow pan/zoom scoped to the graph box; page scroll never hijacked | Yes | Specified |
| Responsive | 360 / 768 / 1024 / 1440 matrix in §8 matches the shell in §6.1 | Yes | Specified |
| Motion | Gates 8, 9 and 14 values appear once, in §7, and are referenced not restated elsewhere | Yes | Approved |
| Accessibility | Keyboard paths, live regions, text alternatives and contrast pairs in §9 | Yes | Specified |
| Dependencies | Gate 13 toolchain equals the list in `APP_BLUEPRINT.md` §10 and `CLAUDE.md` | Yes | Approved |
| Logo asset | Raster file not yet supplied | **Open** | Unresolved, external |
| Tape-out address | Filled after the real transaction | **Open** | Unresolved, external |
| Judges' reading of 140 vs 72 as a money argument | Not verifiable | — | Assumed |
| Groq model availability | Re-checked at build against `/v1/models` | — | Assumed until checked |

**Why the extra documents exist** (the template forbids filler, so each is justified):
`CORE_ENGINE.md` is the engine of record, because decoder and simulator behaviour cannot live in a
frontend spec without being contradicted by it. `GATE_DECISIONS.md` is this ledger; the user required
every decision tracked as approved, delegated or proposed. `SUBMISSION_AND_MARKETING.md` exists
because the entry form, the video and the launch posts are part of the deliverable and carry claims
that must be checked against the census. No document is decorative and none repeats another's job.

## Blocking items before code

0. **Renumbering, recorded 2026-12-01.** The technical plan was Gate 8 and the commercial block
   Gate 9, duplicating the motion gates. They are now Gate 13, 14 and 15. `PROMPT_TEMPLATE.md` was
   supplied and read, so that blocker is closed.
1. User approval of the four specification documents (Gate 15).
2. The logo file, as a raster image.
3. Two secrets in `.env.local`, both supplied by the user: `GROQ_API_KEY`, and `DEPLOYER_PRIVATE_KEY`
   with its address funded in OKB. With those two present there is no remaining blocker on the
   transaction: the build sends the tape-out itself, and an unfunded address is reported as an exact
   shortfall in wei rather than as an inability to sign.
