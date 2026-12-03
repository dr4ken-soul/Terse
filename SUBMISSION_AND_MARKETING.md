# Terse — Submission and marketing

> **APPROVED COPY, Gate 14, 2026-12-01.** Pitch line, revenue answer, demo opening and launch posts
> are decisions, not drafts. Every number quoted here comes from the census run recorded in
> `CORE_ENGINE.md`; none is invented. Do not add a claim that is not backed by a live read or a real
> computation. The only blanks left are the tape-out address, circuit ID and public URL, which cannot
> exist before the transaction and the deploy.

## 1. Positioning copy (approved)

**Lead line**

> A circuit with twice the gates it needs costs twice as much to ship. Terse finds the smaller one.

**Proof line**

> Three models propose, a minimiser cuts, and the chain's own `eval()` agrees with ours on every row.

Where each appears: the lead line alone is the `<meta name="description">`, the OG description and
the footer brand line. `/method` opens with both. The video's second beat (0:12–0:30) reads both out
loud. The form's "what it is" answer below expands them into a paragraph.

Why this pair rather than the three alternatives: it opens on a consequence a judge can price, not
on a category; it names no culprit, so the sponsor is not the villain of our pitch; and it closes on
a mechanism the judge can re-run instead of a claim they must trust. The words "AI", "agentic",
"decentralised" and "revolutionary" appear nowhere. Neither does the word "minimal" as a boast: the
product shows a proof, so the copy does not have to ask for belief.

Rejected: *"TapeOut's own circuits waste up to half their gates"* (true and punchy, but it makes the
sponsor the problem), *"Three models propose a circuit…"* (every AI entry can say it), *"The
marketplace of proven-minimal circuits"* (sells the library before the reader knows it is possible).

## 2. Submission form answers

**Project name:** Terse

**What it is:** Terse turns a described rule into the smallest provably correct NAND netlist for
TapeOut on X Layer. A buyer writes the rule, three language models each propose a circuit, a
deterministic minimiser cuts each candidate down, and a verifier checks every possible input row
against the buyer's rule. The smallest candidate that survives wins. The result can be taped out
on an existing TapeOut processor, and the chain's own `eval()` is re-run beside our answer to
show the two are identical.

**Target users:** protocol engineers, DAO operations leads, and founders who need a rule enforced
on-chain and do not want to pay for gates they do not need. Reached through the X Layer and
TapeOut builder communities, the X Layer Telegram, and directly through the catalogue, which
anyone can browse without an account.

**Revenue model:** two streams. A take-rate on bounties posted to the arena, and a licence fee on
proven-minimal netlists sold from the catalogue. Both are visible in the product today, both are
small enough that a builder pays less than re-deriving the circuit by hand. During the hackathon
everything is free to run; a fee schedule is what a paying customer would see.

**Why users pay and keep using it:** because the alternative costs more. Tape-out burns one NAND
transistor per gate, and transistors are minted with OKB. A builder who hand-draws a 140-gate
circuit pays for 140 transistors when 72 would do. Terse's catalogue already holds those smaller
netlists with an equivalence proof attached, and the arena produces new ones on demand.

**What is newly built during the event:** everything. The engine, the catalogue, the arena, the
verifier and the tape-out path were written during the event window. The census behind the
catalogue was produced by this project on 2026-12-01 by decoding and simulating 1,161 live
circuits.

**TapeOut integration (addresses to be filled with the real taped-out circuit at submission):**

| Field | Value |
|---|---|
| Factory | `0x1f09DAeFA827f02CBb40967cc91b259763760761` (chain 196) |
| Processor used for the demo tape-out | *filled after the tape-out, with block number* |
| Circuit ID | *filled after the tape-out* |
| Live app | *public URL* |

**Evidence shown in the product, not claimed in prose:** the census snapshot (466 processors,
12,032 circuits, 76 distinct netlists), the equivalence strip with block numbers, the taped-out
circuit, and a `eval()` comparison anyone can repeat by pasting the processor and circuit ID into
`/verify`.

## 3. Demo video, three minutes maximum

**Opening beat approved (Gate 14):** the waste pair, live from chain, block numbers visible. No
logo card, no title sequence, no talking head. First frame is evidence.

The video must show the product working, not a storyboard. Recorded against the deployed app with
a real wallet and a real transaction.

| Time | Beat | On screen |
|---|---|---|
| 0:00 – 0:12 | **The waste.** Open on a real processor circuit that uses 140 gates for an 8-bit adder, then its 72-gate twin, live from chain, block numbers visible | Two equivalence strips, different gate counts |
| 0:12 – 0:30 | **What Terse does.** One sentence, then the arena idle state | The spec field with a real rule in it |
| 0:30 – 1:15 | **The run.** Submit, three agents stream, gate counts drop as minimisation proceeds, verdict table appears | Live counts, not a mockup |
| 1:15 – 1:45 | **The proof.** Open the equivalence strip, then run `/verify` on the deployed 140-gate circuit and show our answer matching it row for row | Identical bits, block number |
| 1:45 – 2:20 | **The tape-out.** Sign once, show pending, show confirmed with the tx hash, then the chain `eval()` returning the same bits as ours | Real transaction |
| 2:20 – 2:40 | **The catalogue.** Scroll the specimens, then the focus mode | Savings figures per function |
| 2:40 – 3:00 | **Who pays.** Bounty take-rate and catalogue licence, said plainly, then the URL | Close |

Rules for the recording: no invented numbers, no sped-up section that hides a failure, and if an
agent fails on the take, keep it in and show the halt and resume. An honest failure reads better
than a suspiciously smooth demo, and the judges are technical.

## 4. Launch posts

Builder voice, lowercase, one idea per post, no emoji, no threads. Do not publish until the app
is live and the tape-out exists.

**Post 1, once the app is publicly reachable** (builder voice)

```
building terse for the x layer tapeout accelerate

tapeout burns one nand transistor per gate. so a circuit with twice the gates it needs costs twice as much to ship

we decoded and simulated 1,161 live circuits on x layer to check. 76 distinct netlists. the same 8-bit adder exists at 72 gates and at 140

terse runs three models against a rule, minimises each, and proves the smallest one against every input row. the chain's own eval() is run next to ours

free to run, no wallet until you tape out

[link]
```

**Post 2, partway through the week** (ledger voice: numbers first, no first person, no adjectives)

```
census of the x layer tapeout population, 2026-12-01

466 processors. 12,032 circuits. 1,161 decoded and simulated. 76 distinct netlists. 93.5% of what is deployed is a copy

two shrink-waste pairs, both live: a 4-bit adder at 36 gates and at 72. an 8-bit adder with carry-in at 72 gates and at 140

most copied netlist: a 3-gate nand, 170 times

terse reads a rule, holds three models against it, minimises each candidate, and checks every input row against the chain's own eval(). the smallest passing candidate is the one that gets taped out

no wallet required to run it

[link]
```

**Post 3, at submission** (builder voice)

```
submitted terse to x layer tapeout accelerate

describe a rule, three models compete, the smallest correct netlist wins, and the proof is on chain

the library ships the smaller version of circuits people already deployed, with an equivalence check you can repeat yourself by pasting the processor address and circuit id

the waste was measurable before we wrote a line of product: 36 gates vs 72, 72 vs 140, in the same live population

[demo link] [app link] [taped-out circuit]
```

Three posts, alternating builder and ledger voice. The middle one carries no opinion and no link
text beyond the URL, because it is the post a technical reader will screenshot, and a list of
counts survives being screenshotted while a claim does not.

## 5. Checklist

- [x] Gate 14 copy approved 2026-12-01 (lead line, proof line, revenue answer, demo opening, three posts)
- [x] Logo received 2026-12-01: 1254×1254 source, mark 678×627 (1.081:1), keyed to alpha, trimmed, derivatives in `assets/`
- [ ] `GROQ_API_KEY` in `.env.local`, and the build output grepped to confirm it is absent from the client bundle
- [ ] `DEPLOYER_PRIVATE_KEY` in `.env.local`, address funded in OKB for gas plus the live tape-out fee and the transistors; the build sends the transaction itself, no stubbing
- [ ] Tape-out executed once, on a processor whose supply and price were verified first
- [ ] Processor address and circuit ID captured with block numbers
- [ ] Public URL live, all six routes direct-linked and tested on a phone
- [ ] `/verify` reproduces the demo circuit from a clean browser
- [ ] Video recorded, under three minutes, no fabricated figures
- [ ] Submission form answers pasted from §2, addresses filled
- [ ] Post 1 published after the app is live, Post 2 once the census numbers are re-checked, Post 3 at submission
- [ ] Rule re-read on the event page the day before submitting, since the deadline is marked provisional
