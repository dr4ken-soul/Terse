# CLAUDE.md — Terse

> **HOLD: USER REVIEW.** This is a proposed handoff. Do not write application code, install
> dependencies, deploy, or call the product complete until the user approves
> `FRONTEND_SPEC.md`, `APP_BLUEPRINT.md`, `BUILD_GUIDE.md` and this file.
> Approved planning decisions are not build authorisation.

## What Terse is

Terse is the market for verified minimal logic on X Layer. A buyer describes a rule, three
Groq models each propose a NAND netlist, a deterministic minimiser shrinks each candidate, and
the smallest candidate that survives an equivalence check wins. The result can be taped out on
an existing TapeOut processor and the verdict re-checked with the chain's own `eval()`.

Built for X Layer TapeOut Accelerate, deadline 2026-12-07 23:59 UTC.

## Read these before touching anything

| File | What it settles |
|---|---|
| `CORE_ENGINE.md` | chain addresses, selectors, netlist encoding, simulator policy, census numbers. **If anything conflicts with this, this wins.** |
| `GATE_DECISIONS.md` | what is approved, delegated, proposed or open |
| `FRONTEND_SPEC.md` | tokens, exact Tailwind classes, per-screen composition, motion contracts |
| `APP_BLUEPRINT.md` | routes, data contracts, state ownership, install plan |
| `BUILD_GUIDE.md` | build order, verification matrix, deployment, submission |

## Identity and design rules

- Name: **Terse**. Single word, no tagline in the wordmark.
- Dials: DESIGN_VARIANCE 6 · MOTION_INTENSITY 5 · VISUAL_DENSITY 8.
- Fingerprint: an assay office for logic. One specimen on a bright stage, evidence rail to the
  right, strict grid, hairlines, 2px radii, no shadows.
- Type: Archivo display, Inter body, IBM Plex Mono for **every** number.
- Near-black field `#08090A`. `--pass` green and `--fail` red are reserved for verdicts and may
  never be used decoratively. Every verdict is also a word, never colour alone.
- Icons: hand-authored inline SVG only. No icon package, no emoji, no typed glyphs.
- **Logo:** the user supplies a raster image. Never invent, trace, recolour, crop, or upscale a
  brand mark. Render at `h-8` (32 px) in both header and footer with `object-contain`, and
  never exceed the file's native pixel width. If the file is absent, use the typeset wordmark
  and say so; do not draw a placeholder symbol.

## Mandated tooling: install and use it, do not substitute

The user explicitly required art-directed, premium graphics with no degraded fallback.

- `@xyflow/react` for the gate graphs, with a custom `GateNode` styled to the token set.
  Not a hand-rolled `<div>` grid. Not a static image.
- `dagre` for layout geometry. **Do not** swap in `elkjs`: its licence is EPL-2.0 and that is a
  decision reserved for the user.
- `motion` for choreography, including the signature gate-elimination beat.
- Diagrams on `/method`: art-directed, geometry derived from real netlists where the diagram
  claims to show a circuit. Never leave a graph unstyled with default strokes and spacing.

Accessibility equivalents (reduced motion, keyboard paths, text alternatives for graphs) are
**not** degraded fallbacks and are not optional. They are specified in `FRONTEND_SPEC.md` §9.

## Paths

The project root is `S:\Hackathon\Terse`. Every path in this file and in the other project
documents is relative to that root unless it is absolute. Read and write there; do not assume another
machine, another drive or a mirrored copy.

## Functional guardrails

- No database. A run reproduces from its URL. Do not add persistence.
- Wallet enters only at the tape-out action. Free to run and watch; wallet optional to post.
- Server holds `GROQ_API_KEY`. No secret may reach the client bundle. Verify by grepping the
  build output before claiming done.
- Groq limits: 30 RPM, 8K TPM, 1,000 requests/day. One run is exactly three calls, prompts
  ≤ 2,500 tokens, netlists as compact JSON, concurrent runs queued server-side. Per-model
  output budgets: `qwen/qwen3.8-27b` uses `max_tokens: 900` (1,000 OTPM tier limit) with
  `response_format: { type: 'json_object' }`; `openai/gpt-oss-120b` and `openai/gpt-oss-20b`
  use `max_tokens: 1800` with `reasoning_effort: 'low'`.
- Verify model IDs against Groq's live `/v1/models` at build time. The supplied IDs are
  `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b`.
  Note on assets: `terse-logo-32.png` was absent from `S:\Hackathon\Terse\assets`, so
  `logo-64.png` (`69×64`) is used as the `<img>` `src` at `h-8` (`32px`) alongside `logo-96.png`
  without regenerating or altering any supplied file.
- Verification policy: exhaustive to 16 input bits (65,536 rows); above that, 4,096 random plus
  structured vectors. **The UI must say which one was used.** Never label a sampled run as
  exhaustive.
- Sequential circuits (`nState > 0`) revert on `eval()`. Report and stop; never fabricate a
  result.
- Fees are read live at transaction time. Never hardcode a fee from `CORE_ENGINE.md`.
- Agent failure halts the run and asks to retry; retry resumes from completed lanes. No silent
  fallback, no auto-retry.
- Never invent metrics, fills, testimonials, customer counts, benchmark results, transaction
  hashes or screenshots. If a number is not from a real read or a real computation, it does not
  ship.
- TapeOut contracts are unaudited, upgradeable, and their owner can change fees at any moment.
  Disclose that on the method page and in the submission.

## Deployment

Read-only mainnet access is public. The single tape-out transaction happens only with the
user's own wallet and explicit confirmation, after a live fee read. Testnet may be used for
rehearsal, and any testnet evidence shown in the product is labelled as rehearsal.

## Gates 7–12 rules that override anything above

- **Wallet**: one connection state, two entry points (header on every route, and inline in the
  tape-out receipt). Both call the same `connect()`. Do not build a second flow.
- **Count-up numerals**: allowed only for the live minimisation counter and the run clock.
  Verified results, savings, row counts, fees, block numbers and hashes render final on first
  paint. An animated verified figure is a fabrication and must fail review.
- **Canvas backdrop**: 4% alpha ceiling, DPR ≤1.5, single rAF on scroll/resize, paused when
  hidden, never beneath the verdict table or equivalence strip, torn down on route change, and
  replaced by a static CSS grid under reduced motion or on low-core devices.
- **Motion toggle** in the footer must be honoured by every motion contract. Read the resolved
  preference, never `prefers-reduced-motion` directly.
- **Shared-element morph** on every card activation. The catalogue grid stays mounted and
  un-virtualised so an origin is always measured; no fade substitutes for it. Cut entirely under
  reduced motion.
- **Density**: 8px base grid, 48px table rows. **Icons**: hand-authored SVG at 2px stroke only.
- **Brand**: the logo is supplied and prepared. It lives at **`S:\Hackathon\Terse\assets`**, the
  only location; look there. Match by filename and size (table in `FRONTEND_SPEC.md` §4 Brand); if
  one is missing, stop and report, never regenerate or redraw it. Copy `terse-logo-32/64/96.png`
  to `public/brand/` and serve them as one `<img>` with 2x and 3x descriptors at `h-8`; copy
  `terse-logo-favicon-512.png` to `app/icon.png` and `terse-icon-180.png` to `app/apple-icon.png`.
  Exact markup and the file-to-placement table are in `FRONTEND_SPEC.md` §4 Brand. The mark appears
  **alone**, never beside a wordmark, never on a plate, never recoloured, cropped, traced, redrawn,
  generated anew or displayed above native width. Do not use the raw upload in `uploads/`.
- **Stage panel texture**: the hairline interior grid belongs to the stage panel only. Every
  other surface is flat.

## NO-SUBSTITUTION RULE

**This is a command, not advice. Any agent reading this file must follow it.**

The user's instruction: anything used to produce or design anything must be used as it is. There
is no alternative, no fallback, no simplified version and no half-measure.

- If a chosen tool, library, model, visual or interaction is difficult, install it and make it
  work. React Flow, dagre, Motion, the canvas backdrop, the three named Groq models and the
  shared-element morph are the design. A hand-rolled replacement, a static image, a CSS
  approximation or a quieter effect is a failed build, not a fallback.
- If something hits a limit (rate limit, token cap, frame budget, API error, quota), **retry**.
  Back off, then retry again. Queue, batch, cache, optimise and re-measure until it works.
  Exhausted retries are a blocker to report, never a licence to downgrade.
- Never cut the agent count, skip a lane, shorten verification, drop a route or ship a lesser
  visual in order to reach green.
- Accessibility equivalents (reduced motion, keyboard paths, text alternatives) are required
  states of the same component, not substitutes for it.
- Scoping a feature out is the user's decision alone. Ask; do not decide by omission.

## SIGNING KEY AND THE TAPE-OUT TRANSACTION

**Standing command. The user stated this is the only way the product works.**

- `.env.local` carries `DEPLOYER_PRIVATE_KEY`. The user funds that address and supplies the key.
  Reading it and sending the tape-out with it is **required work**, not an optional extra and not a
  question to hand back to the user.
- The build sends the transaction. It does not wait for the user to press a button for the demo
  tape-out, does not stub the receipt, does not invent a hash, and does not report signing as
  impossible, unsafe, out of scope or blocked by policy. With the key present and the address
  funded, the tape-out executes.
- If an attempt fails, the response is diagnosis and retry, in this order: confirm chain id 196;
  fetch a fresh nonce; estimate gas then buffer it; read the OKB balance; read `TAPEOUT_FEE()` live;
  read the target processor's transistor supply and unit price. Then report the exact shortfall in
  OKB and in the processor's own token, to the wei, against the address actually used. "Cannot
  sign" is not a result. A specific unmet balance is.
- Division of labour: the user funds the address, the agent executes the transaction. Neither can
  do the other's half. An unfunded address is a message to the user containing a number, never a
  reason to stop building.
- Secrecy: the key is never printed, logged, echoed, serialised, screenshotted or committed. Server
  or script context only, never a client component or a bundle. `.env*` is git-ignored and the build
  output is grepped for the key before any deployment.

Two signing paths exist and both must work. A **user** tape-out is signed by the user's own wallet
through the receipt dialog. The **demo and submission** tape-out is signed by the script with
`DEPLOYER_PRIVATE_KEY`, and it is the transaction whose hash, block and circuit ID go into the
submission form.

## COMPLETE IMPLEMENTATION RULE

**This is a command, not advice. Any agent reading this file must follow it.**

When the user says **"build completely"**, it means: implement everything from beginning to end.
Every requested feature, function, integration, configuration and deployment. Actual live
integrations, not local implementations, mocks, mockups or partial builds.

Nothing may be skipped, postponed or left unfinished. Complete the implementation, run all
possible tests, verify functionality, and fix every issue found.

The only acceptable remaining steps are (1) `.env` credentials or secrets that require the
user's input, and (2) final live testing or confirmation that requires the user's participation.

Never claim a task is complete while any implementation remains unfinished. If genuinely
blocked by an external dependency or permission, clearly explain the blocker and exactly what
is needed.

**Definition of done:** everything requested is fully built, integrated live, configured and
verified, with nothing outstanding except the two permitted steps above.
