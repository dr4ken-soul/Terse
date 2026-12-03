# Terse — Build and verification guide

> **PROPOSED FINAL HANDOFF. USER REVIEW REQUIRED.** Gates 0–14 approved or delegated, including
> the commercial pitch. No app code, dependency installation, deployment or transaction until the
> user approves `FRONTEND_SPEC.md`, `APP_BLUEPRINT.md`, `CLAUDE.md` and this guide.
> This is a plan, not a log. Nothing below has been built.

## 0. Complete implementation rule

"Build completely" means every requested feature, live integration and configuration end to
end, not a mock, placeholder or local-only partial. Run all possible tests, verify, fix every
issue. Only `.env` credentials/secrets requiring the user's input, and final live testing
requiring the user's participation, may remain. Never call unfinished work complete; report
genuine external blockers and what is needed. Definition of done: fully built, live-integrated,
configured and verified except those two permitted steps.

## 1. Before implementation

1. **Approval.** User approves all four documents. Read `GATE_DECISIONS.md` for status.
2. **`PROMPT_TEMPLATE.md`.** Supplied on 2026-12-01 and read to EOF (235 lines). It defines the
   gate sequence, the no-filler rule for extra documents, the internal consistency check and the
   Tailwind literal-class requirement. All three are now satisfied in `GATE_DECISIONS.md` §"Template
   Gate 15 review". Nothing further is owed from it.
3. **Assets.** **Logo received 2026-12-01**, at `S:\Hackathon\Terse\assets`. Verify filename and
   byte size against the table in `FRONTEND_SPEC.md` §4 Brand, then use as is: master 678×627 with alpha,
   96/64/32 px derivatives, 512 px square favicon. Use these files; do not re-export, re-key, trace or
   rescale them, and never display above the master's native width. The one open item is the header
   height (24 px as specced, 32 px proposed). Never trace, recolour or upscale it
   beyond native width. If absent at build time, ship the typeset wordmark and log the blocker.
4. **Model IDs.** Query Groq `/v1/models` and confirm the three approved IDs exist. If one has
   been retired, stop and ask; do not silently substitute a different model.
4b. **Signing key.** `DEPLOYER_PRIVATE_KEY` is in `.env.local` and the address is funded. The
   demo tape-out is sent by the build with that key; it is not handed back to the user and not
   stubbed. Verify before anything else: chain id 196, OKB balance covering gas plus the live
   `TAPEOUT_FEE()`, and transistor supply on the target processor. If the balance is short, report
   the exact figure to the user in OKB and in the processor's token, and continue building the rest.
   Never print, log or commit the key; grep the build output for it before deploying.
5. **Chain facts.** Re-confirm in one live pass: chain id 196, factory code present, reference
   processor code present, `TAPEOUT_FEE()` value, transistor token price on the tape-out target.
   Cache the block number. `CORE_ENGINE.md` values are a cache, not constants.
6. **Tape-out target selection.** For each of the 466 processors, read `nextId()`, its
   transistor price and the deployer's allowance; score by (holds this function) then (cheapest
   viable). Write the shortlist to `tapeout-targets.json` with block numbers. Confirm with the
   user before any transaction.
7. **Install** only the packages in `APP_BLUEPRINT.md` §10, pinned after a compatibility check.

## 2. Build sequence

1. **Engine port.** Port `tap02.py`, `lib.py` decode and `analyze3.py` classification to
   TypeScript. Golden-vector tests: every netlist in `data/census.json` must reproduce its
   recorded label, gate count and `nIn`/`nOut`. A mismatch is a stop-the-line bug.
2. **Truth and sampling.** Implement the row policy exactly (exhaustive ≤16 bits; 4,096 sampled
   above) and expose `exhaustive: boolean` all the way to the UI.
3. **Minimiser.** Gate elimination to fixed point, each removal re-checked against the full row
   set at the widths in use. Reject any candidate that fails; name the first failing row.
4. **Chain reads.** viem client, the three selectors, fee reads, block numbers attached to every
   response, explicit error mapping per `APP_BLUEPRINT.md` §5.3.
5. **`/verify` first.** It is the smallest complete proof of the engine and the chain reads. It
   ships before anything with AI in it.
6. **Catalogue.** Static from the snapshot, lead specimens, grid, table toggle, cinematic focus
   mode, detail route. No wallet, no AI.
7. **Arena baseline (internal only).** Spec → vectors → minimiser → verify → rank → permalink
   verified in unit tests. No mode switch is shipped in the UI.
8. **Groq agents.** Three live Groq adapters (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`,
   `openai/gpt-oss-20b`), server-side queue, 30s timeout, halt-and-resume failure behaviour. Prompts
   ≤2,500 tokens, netlists as JSON. Missing `GROQ_API_KEY` halts at the stage header with
   `GROQ_API_KEY missing` and produces no verdict.
9. **Tape-out.** `/api/tapeout` returns an unsigned payload; the browser signs; receipt handling
   for pending, confirmed, rejected, reverted. One transaction per intent.
10. **Method page.** Four rungs, art-directed diagrams, at least two generated from a real
    netlist via dagre.
11. **Polish and verification pass.** §3 below, plus mobile, reduced motion, contrast.

## 3. Test and acceptance matrix

**Engine.** Golden vectors from the census; exhaustive-vs-sampled labelling; a sequential
circuit refused; a malformed netlist rejected with a named error; netlist bytes round-tripped
byte-identical; minimiser never changes the truth table (property test over random rules).

**Chain.** Fee read failure disables tape-out with a stated reason; `eval()` revert surfaces its
message verbatim; a wrong processor address yields `No circuit at that ID`; RPC timeout yields
the offline strip, not a fake number.

**Agents.** One model slow → halt with that lane marked; resume keeps the two completed lanes;
malformed model output rejected as a failed candidate rather than a crash; rate-limit response
queues instead of erroring; no key in the client bundle.

**Frontend.** All six routes direct-linked; back and refresh restore the run; keyboard-only
completion of run → select → focus mode → close → tape-out dialog → cancel; 360px with no
horizontal overflow; reduced motion run produces the same verdict with no transforms; contrast
measured on pass, fail, warn, disabled and hover; screen-reader pass over the verdict table and
the equivalence strip; no layout shift on the reserved graph boxes.

**Live proof.** One real tape-out on mainnet using the user's wallet, with the confirmed block,
the tx hash and the `eval()` output compared bit-for-bit with ours. Record the fee actually
paid, and record it as measured, not estimated.

## 4. Deployment

- Hosting: Vercel (or equivalent) with server routes enabled. Confirm the runtime supports
  streaming responses.
- Environment: `GROQ_API_KEY`, `XLAYER_RPC_URL`, `DEPLOYER_PRIVATE_KEY` (demo script only).
  `.env*` git-ignored. Verify by grepping the build output for the key prefix before publishing.
- Public URL is required for the submission. Wallet actions are user-initiated only.
- Disclose on `/method`: TapeOut contracts are unaudited, upgradeable, and fee-changeable.

## 5. Submission

Form fields, the ≤3-minute demo script, the launch posts and the checklist are in
`SUBMISSION_AND_MARKETING.md`. Submission requires: project description, processor address and
circuit ID for the taped-out netlist, access link, revenue model, and what was newly built
during the event. Deadline 2026-12-07 23:59 UTC; the event page calls it provisional.

## 5b. Additional verification for Gates 7–12

- **Count-up:** assert that every numeral except the minimisation counter and run clock renders
  its final value on first paint; screenshot-diff a frame during a run to prove no verified figure
  is interpolated.
- **Wallet:** connect from the header, then reach the tape-out receipt and confirm it shows the
  same connected state without a second request. Disconnect, press Tape out, confirm the inline
  connect control appears and uses the same flow.
- **Canvas backdrop:** measure with the browser performance panel at 360px and at 1440px; confirm
  no continuous animation frames while idle, DPR ≤1.5, paused when the tab is hidden, and that the
  verdict table has an opaque background above it. On a throttled 4x CPU profile the module must
  still hold the frame budget after optimisation. Confirm reduced motion yields exactly one static
  frame, and that no CSS grid or image stand-in exists anywhere in the bundle.
- **Morph:** run card → detail from an in-view card, from a scrolled-away card, and from the last
  card in the grid: all three must morph, because the grid is never virtualised. Under reduced
  motion it cuts with no jump. A fade appearing in any of these runs is a defect, not a result.
- **Motion toggle:** set the footer switch against the OS setting in both directions and confirm
  every specified motion obeys the resolved preference, including the signature elimination.
- **Density and icons:** confirm 48px rows, 8px spacing steps, and 2px stroke SVGs at 16px. No
  icon package present in the dependency tree.
- **Brand:** confirm the raster logo is displayed alone, `object-contain`, never wider than its
  native pixel width, with a 2x source, and that no traced or drawn substitute exists anywhere.

## 6. Blockers to disclose rather than paper over

- Logo file absent or unusable as supplied.
- Any Groq model retired.
- No processor with acquirable transistor supply at a workable price.
- Any requirement that cannot be implemented: say so and ask, never mock it.
