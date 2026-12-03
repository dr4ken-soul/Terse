# Terse — Application Blueprint

> **PROPOSED SPECIFICATION, USER REVIEW REQUIRED.** Companion to `FRONTEND_SPEC.md`.
> Chain truth, encoding and census facts live in `CORE_ENGINE.md`; decisions and their status
> live in `GATE_DECISIONS.md`. No application code until the user approves this file,
> `FRONTEND_SPEC.md`, `BUILD_GUIDE.md` and `CLAUDE.md`.

## 1. Status and source of truth

- **Project:** Terse. **Date:** 2026-12-01. **Status:** Draft for review.
- **Repository:** new project at `S:\Hackathon\Terse\`. No existing code, tokens or components to
  preserve. Every path below is relative to that root.
- **Approved gates:** 0–14 (see `GATE_DECISIONS.md`). Nothing in this blueprint is undecided.

### System boundary

```text
Browser (Next.js client components)
   │
   ├── /api/run        → agent orchestration, streaming (server only)
   ├── /api/verify     → equivalence + classification (server only)
   ├── /api/chain/*    → read-only RPC proxy (circuitInfo, netlist, eval)
   └── /api/tapeout    → returns an UNSIGNED transaction payload only
         │
         ├── Groq API (3 models)          [server, GROQ_API_KEY]
         ├── X Layer 196 RPC              [read, public]
         └── deterministic engine         [pure functions, no network]
```

Terse owns: the spec, the engine port, the UI, the orchestration. Terse does **not** own:
TapeOut contracts, the wallet, or Groq availability. None of those are assumed reliable.

## 2. Structure

```text
S:\Hackathon\Terse\
├── app/
│   ├── page.tsx                    Arena (client boundary only where needed)
│   ├── r/[run]/page.tsx            run permalink
│   ├── catalogue/page.tsx          census gallery
│   ├── catalogue/[fn]/page.tsx     one function
│   ├── verify/page.tsx             driver for /api/verify
│   ├── method/page.tsx             essay + diagrams (static)
│   └── api/{run,verify,chain,tapeout}/route.ts
├── lib/engine/                     PORT of the validated decoder + simulator
│   ├── tap02.ts                    decode, simulate, classify  (see CORE_ENGINE.md)
│   ├── minimize.ts                 gate elimination + equivalence
│   ├── truth.ts                    row generation and sampling policy
│   └── __tests__/                  golden vectors from the census
├── lib/chain/                      viem client, selectors, fee reads
├── lib/agents/                     three Groq adapters + deterministic strategies
├── components/graph/               GateGraph (React Flow), dagre layout, GateNode
├── components/ui/                  buttons, chips, table, dialog, equivalence strip
├── data/census.json                frozen snapshot: 76 distinct netlists + metrics
├── assets/                         the six supplied logo files (source of record, see §Brand)
├── reference/                      tap02.py, lib.py, analyze3.py, census/*.json  (port source, not shipped)
├── public/brand/                   logo-32.png, logo-64.png, logo-96.png (copied from assets/)
├── app/icon.png                    512 px square tab icon (from assets/)
├── app/apple-icon.png              180 px, opaque #08090A (from assets/)
└── .env.example
```

### Route ownership

| Route | Rendering | Wallet | State |
|---|---|---|---|
| `/` | RSC shell + client for the arena | optional, tape-out only | `selectedCandidateId`, spec |
| `/r/[run]` | RSC, recomputed server-side | none | spec decoded from URL |
| `/catalogue` | static from `data/census.json` | none | view mode + filters in query |
| `/catalogue/[fn]` | static per function | none | — |
| `/verify` | client driver | none | query `?p=&c=` |
| `/method` | fully static | none | scroll anchor |

Navigation is a hybrid: fixed header with the agent status strip on desktop, fixed bottom task bar on mobile. No hamburger, no hidden menu.

## 3. Flows and contracts

### 3.1 Run flow

```text
idle → submitting → 3 agents in parallel → all done → ranked
                              ↘ any failure → halted (completed lanes kept) → Resume
```

| Step | Precondition | Effect | Feedback | Recovery |
|---|---|---|---|---|
| Submit spec | spec ≥ 20 chars | POST `/api/run` with `{spec}` | button `Running`, strip turns warn | `Cancel` aborts readers |
| Spec → vectors | spec parses to a boolean rule | named signals + full truth table, or a named parse failure | failing clause highlighted in the rail | edit spec, previous run kept |
| Agents propose | vectors exist | 3 candidates, streamed | live gate count per lane | per-agent timeout 30s |
| Minimise | candidate exists | gate elimination until no gate is removable without changing the truth table | count drops visibly | deterministic, cannot fail |
| Verify | candidate exists | exhaustive ≤16 bits, else 4,096 sampled | equivalence strip | — |
| Rank | ≥1 candidate passes | sorted by gates, then by rows | table | — |

### 3.2 Tape-out flow

```text
idle → reading fees (live RPC) → awaiting wallet → submitted → pending → confirmed
                                            ↘ rejected → untouched run
```

`/api/tapeout` returns an **unsigned** payload: `{to, data, value, gas, chainId, feeBreakdown}`. The browser signs. The server never holds a key in the request path, so `DEPLOYER_PRIVATE_KEY` never touches a user action.

That key is not decorative: it signs the **demo and submission** tape-out, executed by the build
itself (`scripts/tapeout.ts`), and that transaction is the one recorded in the submission form.
With the key present and the address funded, the build sends it; it is never handed back to the user,
never stubbed, and never replaced by a mock receipt. A failure means diagnose and retry — fresh
nonce, estimated gas, OKB balance, live `TAPEOUT_FEE()`, transistor supply — then report the exact
shortfall to the user in wei. See `CLAUDE.md`, "Signing key and the tape-out transaction".

Idempotency: the button disables on submit and stays disabled until the receipt resolves or the user cancels; a second click cannot produce a second transaction.

### 3.3 Gesture and input ownership

| Surface | Owns | Yields | Boundary |
|---|---|---|---|
| Gate graph (React Flow) | wheel zoom, drag pan, node drag disabled | page scroll until focus is inside the canvas | `touch-action: pan-y` outside; canvas captures only when focused |
| Focus mode | ArrowLeft/Right, Escape | page scroll (surface is fixed) | Escape returns to the originating card |
| Bit string | horizontal scroll | page scroll | visible fade affordance |
| Table | row selection via click/Enter | — | arrow keys move within rows |

## 4. State model

| State | Owner | Source of truth | Lifetime |
|---|---|---|---|
| `spec` | client | textarea / URL after run | session |
| `run` | URL `/r/[run]` | deterministic recomputation | permanent |
| `selectedCandidateId` | client | ranked list | session, resets on new run |
| `agentLanes` | client, from stream | `/api/run` SSE | one run |
| `catalogueView` | URL query | toggle | shareable |
| `focusIndex` | client, from URL `#` | catalogue order | session |
| `txState` | client | wallet + receipt | one tape-out |

One value drives dependents: `selectedCandidateId` feeds the graph, the equivalence strip, the table highlight and the deep-link. Nothing copies it.

## 5. Data contracts

### 5.1 Spec

```ts
type Spec = {
  text: string;                  // human input
  signals: { name: string; bits: number }[];   // named inputs, LSB-first
  rule: string;                  // normalised boolean expression
  vectors: { rows: number; exhaustive: boolean };
}
```

Parsing scope: `and`, `or`, `not`, `xor`, comparisons against constant integers for multi-bit signals, and named thresholds. Anything outside that returns `ParseError { clause, message }` rather than guessing.

### 5.2 Candidate

```ts
type Candidate = {
  id: 'a' | 'b' | 'c';
  model: string;                 // e.g. 'openai/gpt-oss-120b'
  status: 'idle' | 'proposing' | 'minimising' | 'done' | 'failed';
  gates: number;
  netlistHex: `0x${string}`;     // exact bytes to tape out
  nIn: number; nOut: number;
  verifiedRows: number;
  exhaustive: boolean;
  firstFailingRow?: { row: number; expected: 0|1; got: 0|1 };
  errorClass?: string;
}
```

### 5.3 Chain reads

| Operation | Shape | Failure mapping |
|---|---|---|
| `circuitInfo(cpu, id)` | `{nIn,nOut,nState,gates}` | `No circuit at that ID` |
| `netlist(cpu, id)` | `0x…` | `Netlist unavailable` |
| `eval(cpu, id, bits)` | `0x…` | `eval() reverted: <reason>` (sequential circuits land here) |
| `TAPEOUT_FEE()` | bigint wei | fee row shows `unavailable`, tape-out disabled |
| transistor price / allowance | bigint | same |

Every response carries `blockNumber`. The UI prints it. No figure appears without one.

### 5.4 Census snapshot

`data/census.json` is the frozen output of the 2026-12-01 run: 76 distinct netlists, each with `sha`, `nIn`, `nOut`, `gates`, `label`, copy count, and one example `processor:circuitId`. It is a **snapshot**, labelled as one in the UI with its block number. It is never presented as live.

## 6. Integrations

| Integration | Purpose | Data | Auth | Failure |
|---|---|---|---|---|
| Groq | three agent proposals | spec + vectors, compact JSON | `GROQ_API_KEY`, server only | lane `Failed`, run halts, `Resume` |
| X Layer RPC (read) | circuit info, netlist, eval, fees | addresses, ids, bits | none | offline strip; cached block numbers shown |
| Wallet (EIP-1193) | one tape-out signature | tx payload | user | `Rejected in wallet`, run untouched |

Rate limits (user-supplied): 30 RPM, 8K TPM, 1,000 requests/day. Design consequences, enforced in code: one run = 3 calls; prompts ≤ 2,500 tokens; netlists exchanged as JSON arrays, never prose; a server-side queue serialises concurrent runs so the app never exceeds 30 RPM.

**Secrets:** `.env.local` only, `GROQ_API_KEY`, `XLAYER_RPC_URL`, `DEPLOYER_PRIVATE_KEY`. `.env*` git-ignored. No secret is referenced in any client component or serialised into a response.

## 7. Component responsibilities

| Module | Responsibility | State owner |
|---|---|---|
| `lib/engine/tap02.ts` | decode, simulate, classify: a **direct port** of the validated Python in `CORE_ENGINE.md` | pure |
| `lib/engine/minimize.ts` | remove gates whose elimination preserves the truth table; loop to fixed point | pure |
| `lib/engine/truth.ts` | exhaustive ≤16 bits, sampled above, per `CORE_ENGINE.md` §5 | pure |
| `lib/agents/*` | 3 Groq adapters (production `/api/run`, no mode switch) + internal deterministic test baselines | server |
| `components/graph/GateGraph` | React Flow canvas, custom node, dagre layout, reduced-motion aware | props only |
| `components/ui/EquivalenceStrip` | the trust atom | props only |
| `app/api/run` | orchestration, SSE stream, queue, timeout | server |

The engine is the one place where a silent bug would invalidate the entire product. Golden vectors: the port must reproduce the census classifications for the sample in `data/census.json`, checked in tests.

## 8. Platform and accessibility

Web only. Desktop-first data density, full mobile support at 360px. Bottom task bar under `md`. Focus order follows reading order. Dialogs use the native `<dialog>` element with a manual focus trap only where `<dialog>` is insufficient in the target browsers. Reduced motion removes transforms. Gate graphs are `aria-hidden` duplicates with a text equivalent.

## 9. Visual and motion linkage

Identity fingerprint, exact Tailwind classes, tokens, per-screen composition and every motion contract live in `FRONTEND_SPEC.md` §§2–8. This document does not restate them. The single signature motion is gate elimination while the equivalence row stays green; it is specified there with values and its reduced-motion replacement.

## 10. Dependencies and install plan

| Package | Category | Job | Licence |
|---|---|---|---|
| `next`, `react`, `react-dom` | runtime | app | MIT |
| `tailwindcss` | build | styling | MIT |
| `viem` | runtime | chain reads, ABI encoding | MIT |
| `@xyflow/react` | runtime | gate graphs | MIT |
| `dagre` | runtime/build | layout geometry | MIT |
| `motion` | runtime | choreography | MIT |
| `vitest` | dev | engine tests | MIT |

Nothing else is installed without a named job. **Not** used: `elkjs` (EPL-2.0 licence), any icon package, any component registry, any 3D library, any animation timeline library, any MCP, any agent skill. Versions verified on 2026-12-01 and re-checked at install.

## 11. Loading, failure, lifecycle

| Resource | Loading | Failure | Recovery | Cleanup |
|---|---|---|---|---|
| Groq stream | per-lane status | timeout 30s → `Failed` | none by design; run halts, `Resume` retries that lane only | reader closed on unmount/cancel |
| RPC read | inline mono `reading…` | offline strip | last successful snapshot, labelled with the block it was read at | — |
| Census JSON | static import | build failure, not runtime | — | — |
| React Flow | `h-[280px]` reserved box | render error caught by boundary, reported as a defect | the text netlist stays on screen because the data must be readable as text, never as a picture-only | store disposed, observers disconnected |
| Wallet | awaiting state | rejection | `Connect` retries the same request | listeners removed |

Reserved geometry prevents layout shift. No animation runs offscreen or in a hidden tab: React Flow and motion observers pause on `document.visibilitychange`.

## 12. Implementation sequence

| # | Milestone | Prerequisite | Visible result |
|---|---|---|---|
| 1 | Engine port + golden tests | this doc approved | `npm test` passes against census vectors |
| 2 | Chain reads + `/verify` | 1 | paste a processor and circuit, get a verdict |
| 3 | Catalogue + detail from snapshot | 1 | a browsable library with real numbers |
| 4 | Arena deterministic test baseline | 1, 2 | internal baseline adapters verified in unit tests (not exposed as a UI mode switch) |
| 5 | Groq agents (production arena) | 4 | three live Groq models competing; missing `GROQ_API_KEY` halts at stage header with no fallback |
| 6 | Tape-out path | 2 | one real transaction at the end |
| 7 | Method page | 6 | diagrams from real data |
| 8 | Polish, a11y, reduced motion, mobile pass | all | acceptance criteria met |

Steps 1–3 are independently shippable. If the deadline collapses, that is where the value already is.

## 13. Acceptance criteria

- [ ] The engine port reproduces the census classification for every netlist in `data/census.json`.
- [ ] A minimised netlist is proven equivalent over the stated rows, and the stated rows match the policy.
- [ ] Every on-chain figure in the UI carries a block number.
- [ ] Sequential circuits are never evaluated.
- [ ] One run never exceeds the Groq rate limits; a second concurrent run queues.
- [ ] No secret appears in a client bundle (verified by grepping the build output).
- [ ] Tape-out produces exactly one transaction per user intent.
- [ ] `FRONTEND_SPEC.md` and this blueprint agree on routes, states, copy, tokens and breakpoints.

## 14. Open questions and handoff

- **Blocking:** user approval of the four documents; the logo file; `GROQ_API_KEY`.
- **Assumptions:** the three Groq model IDs remain valid; transistor supply exists on some processor at a workable price.
- **Deferred scope:** accounts, escrow, DeWEB hosting, multi-user history.
- **Next action after approval:** implement milestone 1 and report test output.

## 15. Implementation notes for Gates 7–12

**Two wallet entry points, one state.** `walletState` is owned by a single provider at the app
root: `disconnected | connecting | connected | rejected`. The header control and the tape-out
receipt both read and write that one value through the same `connect()` function. No second
connection flow, no duplicated modal, no divergent copy.

**Count-up guard.** A shared `<Numeral value live>` primitive takes `live={true}` only for the
minimisation counter and run clock. Every other numeral renders its final value on first paint.
Any `live` numeral whose source is a verified result, fee or block number is a bug and must fail
the review.

**Canvas backdrop lifecycle.** One module owns it and it is the only background in the build:
create on mount, size to `min(devicePixelRatio, 1.5)`, redraw coalesced into one rAF after
scroll/resize, `visibilitychange` pauses, route change tears down and rebuilds. It must never draw
beneath the verdict table or equivalence strip: those panels sit on `--surface` with an opaque
background. Under reduced motion it draws a single static frame, then no further frames. There is
no CSS grid, image or library stand-in; a device that misses the frame budget means the module is
optimised and re-measured, not replaced.

**Shared-element morph.** Requires a measured origin rect and a layout-stable destination. The
catalogue keeps every card mounted and does not virtualise its grid, so an origin rect always
exists. If a measurement returns empty, the morph is retried once the graph has settled; the 120ms
fade is not a sanctioned outcome and shipping it is a defect. Under reduced motion, cut.

**Hero strip is live data, not a graphic.** Beat 1 reads
`0xb4b64d0270040e67a71d23d50a726d033cb0384a` circuit 1 (8-bit adder, 140 gates); beat 3 reads
`0xeab9f1fba310dbfd80cd2090679c80f155257f88` circuit 6 (same function, 72 gates). Both are in
`CORE_ENGINE.md` §7. If either read fails, that beat shows `Unavailable` and its error class. The
OKB saving uses the live transistor unit price and is labelled with the block it was read at.

**Motion toggle.** `motionPreference` = `system | reduced`, persisted in `localStorage`, resolved
against `prefers-reduced-motion`. Every motion contract in `FRONTEND_SPEC.md` §7 must read the
resolved value, not the media query directly, or the footer switch will be a lie.

**Stage panel grid.** Rendered as a `background-image` of two repeating linear gradients on the
stage panel only. It is never applied to tables, dialogs or the receipt.

---

## COMPLETE IMPLEMENTATION RULE

**This is a standing command to any agent reading this file.**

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
