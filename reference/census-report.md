# X Layer TapeOut — Circuit Census

**Question:** do reusable primitives exist in TapeOut's live circuit population, or is
"build on existing circuits" a dead end?

**Answer:** primitives exist — adders, comparators, parity, muxes, hash-like functions — but
they are a *handful of netlists copied thousands of times*, not a library. **76 distinct
netlists account for 1,161 sampled circuits (93.5% duplicates).** Falling back to "compose
whatever exists" is viable only for arithmetic-shaped logic; the stronger finding is that the
ecosystem's real bottleneck is **discovery, duplication and gate-count waste**, which is a
product opportunity, not a shortcut.

Read-only research: `eth_call` against `https://rpc.xlayer.tech` (chain 196), no wallet, $0 spent.

---

## 1. Method

| Step | What was done |
|---|---|
| Enumerate processors | `factory.cpus(i)` → **466** live processors at `0x1f09DAeFA827f02CBb40967cc91b259763760761` |
| Enumerate circuits | `nextId()` per processor → **12,032** circuits exist ecosystem-wide |
| Sample | 2,336 `circuitInfo(id)` calls (stratified: all circuits on small processors, 30 random on large) → 1,161 usable records |
| Read netlists | `netlist(id)` for every sampled circuit → 1,161 raw netlists |
| Decode | TAP-02: `0x00`=NAND (7 B: `op|in1:u24|in2:u24`), `0x01`=LATCH (4 B), `0x02`=REF (31 B). Wires 0/1 = constants, inputs from wire 2, gate *k* drives wire `2+nIn+k` |
| Simulate | bit-parallel truth-table evaluation (full space up to 2^13 inputs, 3,000-row sampling above) |
| Classify | structural matching against adder / comparator / parity / AND-OR tree / threshold / mux / identity / affine-over-GF(2) families + essential-input and avalanche analysis |

Scripts and data: `lib.py`, `tap02.py`, `phase1.py`, `phase2.py`, `phase3_fetch.py`,
`analyze3.py`, `big.py`, `census/inventory.csv`, `census/analysis3.json`.

## 2. What exists

**Supply is extremely concentrated.** Three processors hold 97.8% of all circuits:

| Processor | Circuits | Share |
|---|---|---|
| `0x87bfca3494aa228ff589ab9b642143a5e8c8f9a6` | 7,178 | 59.7% |
| `0x69f663931209096037474d7c20402232e5c762ca` | 1,419 | 11.8% |
| `0x60918c204f3c94630d3d793738fc36293c8405d6` | 1,021 | 8.5% |
| 463 others combined | ~2,414 | 20.0% |

**The population is mostly noise.** Of 1,161 sampled circuits: 21.4% are trivial (≤10 gates,
a single NAND / AND / OR / constant), 8.8% are sequential, 282 are adders, 63 comparators, 33
parity. And 93.5% are byte-identical copies of something else — the single most-copied netlist
(a 3-gate NAND) appears **170 times**, a 10-gate latch circuit **91 times**.

**Every real primitive found, with a canonical example:**

| Function | nIn→nOut | Gates | Copies in sample | Example |
|---|---|---|---|---|
| 16-bit adder (A+B+carry) | 32→17 | 447 | 77 | `0xca6fa40e…7340:13` |
| 4-bit adder + carry-in | 9→5 | 36 | 83 | `0xca6fa40e…7340:4` |
| 4-bit adder + carry-in (unoptimised) | 9→5 | **72** | 18 | `0xfd7b31b5…a819:12` |
| Full adder (1-bit + carry) | 3→2 | 9 | 79 | `0xca6fa40e…7340:1` |
| 1-bit adder (no carry-in) | 2→2 | 5 | 13 | `0xca6fa40e…7340:2` |
| 8-bit adder + carry-in | 17→9 | 72 | 7 | `0xeab9f1fb…7f88:6` |
| 8-bit adder + carry-in (unoptimised) | 17→9 | **140** | 5 | `0xb4b64d02…384a:1` |
| 8-bit comparator (GT, EQ, …) | 8→3 | 63 | 61 | `0xca6fa40e…7340:9` |
| 8-bit comparator (LT, EQ) | 8→2 | 60 / 46 | 2 + 1 | `0xf044d395…349f:60` |
| 16-input parity (XOR tree) | 16→1 | 62 | 30 | `0xd5bc8e63…c5bb:8` |
| 2:1 mux | 3→1 | — | 12 | various |
| Hash-like 16→16 | 16→16 | 652 / 949 / 1,204 | 75 + 7 + 1 | `0xca6fa40e…7340:12` |
| Hash-like 22→22 / 24→24 / 26→26 / 30→30 | n→n | 1,243–2,355 | 11–40 | `0xeab9f1fb…7f88:7` |
| Hash-like 18→1 / 25→1 | n→1 | 155 / 145 | 1 + 1 | `0x526b9623…d0f7:10` |
| Sequential state machines (LATCH) | 0→n | 10–2,463 | 102 | `0xf044d395…349f:74–104` |

Hash-like rows: single-input-bit flips change ~42–49% of outputs with ~6.5 essential inputs per
output — cryptographic-flavoured mixing, not domain logic.

## 3. Findings that matter strategically

**(1) There is a real but narrow primitive set.** Adders (1/4/8/16-bit), comparators (8-bit),
parity trees, muxes. Enough to build *arithmetic-flavoured* logic (thresholds, caps, scored
ranking, commitment checking). Not enough to build a domain product out of thin air — there is
no KYC rule, no risk band, no pricing curve in the population.

**(2) The ecosystem wastes real money on gate count.** Identical functions exist at double the
size, in the same population:

- 4-bit adder: **36 gates** vs **72 gates** — same 9→5 function
- 8-bit adder: **72 gates** vs **140 gates** — same 17→9 function

Tape-out burns one NAND transistor per gate, and transistors are minted with OKB. The 72-gate
adder is a builder paying twice as much on-chain for the same circuit. That is a *measured*,
quantifiable inefficiency in the wild.

**(3) There is filler.** Circuits with 1 input and 1 output built from 500, 1,000, 1,500, 2,000,
2,400 and 2,450 NAND gates (`0xe24983bc…1e3c:9–18`) — a chain of gates that burns transistor
supply to compute nothing. Anyone judging "circuit quality" cannot tell these from real work.

**(4) Nobody can see what exists.** 12,032 circuits, 76 distinct netlists in the sample, no
public index, no dedupe, no semantic labels. Discovery is the actual bottleneck.

## 4. Verdict for the hackathon

| Path | Verdict after the census |
|---|---|
| **(a) Compose from existing circuits** | **Partially alive, still the weakest bet.** Enough primitives exist to build arithmetic logic, but a product needs semantics the population does not contain — you would end up wrapping someone's adder. Keep as a *component*, not a strategy. |
| **(b) One small tape-out (~0.0013 OKB ≈ $0.11)** | Still the cheapest way to make your rule real. Unchanged. |
| **(c) Product about circuit design** | **Validated, and the ROI story is now measurable.** The census supplies the pitch: 93.5% duplicates, identical functions at 2× gate count, 2,450-gate no-ops. "Enterprises post a spec; agents compete to produce the minimal correct netlist; the winner is verified on-chain" is no longer a hypothesis about inefficiency — it is a documented one with numbers and addresses. |

**The one-line pitch the census just wrote:** *TapeOut builders are hand-drawing adders in a
browser, paying twice the transistor cost for the same function, and copying a 3-gate NAND 170
times — this is the market for verified minimal logic.*

Useful concrete hook: a **verified minimal-netlist store**. Take the 55 non-trivial distinct
netlists found here, minimise them, prove equivalence on-chain against the original's full truth
table, and publish each with a measured "saves N transistors vs the one in the wild" figure.
Every one of those numbers is sitting in `census/inventory.csv`.
