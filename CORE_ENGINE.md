# CORE_ENGINE.md — Terse verification engine

> **Status:** measured and validated on X Layer mainnet on 2026-12-01. This document exists
> so no future agent re-derives it, guesses at the encoding, or "simplifies" it into
> something wrong. Everything here was obtained by read-only `eth_call` against live
> contracts. Nothing here is an estimate unless explicitly labelled **Estimate**.

This is the engine every other document depends on. If a later decision conflicts with
this file, this file wins and the conflict is raised with the user.

---

## 1. What the engine does

Four stages, each independently testable:

```text
fetch(processor, circuitId)   → circuitInfo + raw netlist bytes
decode(blob)                  → parsed gate list, or a named parse failure
simulate(gates, nIn, nOut, rows) → output bits per row (bit-parallel)
classify(truthTable)          → semantic label (adder, comparator, parity, opaque…)
```

Reference implementation, handed to the build in `S:\Hackathon\Terse\reference`: `tap02.py`
(decode + simulate), `lib.py` (RPC helpers, ABI word and bytes decoding), `analyze3.py`
(classification), `census/*.json` (raw captured data), `census/inventory.csv` (76 distinct netlists
with copy counts). If that folder is missing or empty, ask for it. Do not re-derive the decoder from
this prose when the tested Python exists: port it, then prove the port against the same census data.

## 2. Chain surface

| Item | Value | How verified |
|---|---|---|
| Mainnet | X Layer, chain **196**, `https://rpc.xlayer.tech` | `eth_chainId` |
| Testnet | X Layer, chain **1952**, `https://testrpc.xlayer.tech/terigon` | `eth_chainId` |
| TapeOut factory (proxy) | `0x1f09DAeFA827f02CBb40967cc91b259763760761` | 130 bytes of code on mainnet; **0 bytes on testnet** |
| Factory implementation | `0x336e9f0f4c3fee7c8c803377e4dea00293f4ae2a` | EIP-1967 slot `0x3608…2bbc` |
| Factory owner | `0xb3d85b42a045c1a88d800cad0f55d2566a4d3138` | `owner()` |
| Circuit market | `0xd89f358c48a7B632c9845af2a02A32eB90DD75DB` | `eth_getCode`, 130 bytes |
| Reference processor (CPU #0) | `0x839bdD6fa7A66416A609A735e11DE5411B98574e` ("OnlyTestXLayer") | `cpus(0)` |
| Its transistor token | `0xbe0eee424c49d44592e4d498740f5b031ef8e26d` | `transistors()` |

**Testnet has no TapeOut deployment.** `eth_getCode` returns `0x` for the factory, the
reference processor and the market on chain 1952. A testnet-only project therefore cannot
satisfy the hackathon's "use TapeOut circuits, contracts or onchain data on X Layer"
requirement. Testnet is a rehearsal surface only.

### Verified fees (re-read before any transaction)

| Call | Raw value | Human | USD at time of measurement |
|---|---|---|---|
| `factory.deployFee()` | `10,000,000` | **0.1 BEM** (BEM has **8** decimals) | ~$0.85 |
| `factory.protocolFee()` | `1,000,000` | **0.01 BEM** | ~$0.09 |
| `factory.bem()` | `0x60e62efa9405d6873c5deabd4e6cc91c25363952` | BEM token, 8 decimals | — |
| `processor.TAPEOUT_FEE()` (CPU #0) | `1,300,000,000,000,000` | **0.0013 OKB** | ~$0.11 |

Reference prices on 2026-12-01: OKB ≈ $87.46, BEM ≈ $8.48. **The factory owner can change
every fee at any time**, and has before. Treat all fee figures as cache, never as constants.

## 3. Function selectors (reverse-engineered, confirmed by call)

| Function | Selector | Returns |
|---|---|---|
| `circuitInfo(uint256)` | `0x084d60f1` | `(uint nIn, uint nOut, uint nState, uint gates)` — four ABI words |
| `netlist(uint256)` | `0x3fc4be56` | ABI-encoded `bytes` |
| `eval(uint256,bytes)` | `0x934d06ea` | ABI-encoded `bytes` of output bits |
| `nextId()` | computed | circuits minted on that processor; **IDs start at 1** |
| `cpus(uint256)` | computed | processor address at factory index |
| `cpuCount()`, `deployFee()`, `protocolFee()`, `bem()`, `owner()` | computed | as named |

`circuitInfo` 4-word layout matters: `[0]=nIn, [1]=nOut, [2]=nState, [3]=gates`.

## 4. Netlist encoding (TAP-02), as it actually behaves

Records are variable length, concatenated:

| Opcode | Record | Length | Meaning |
|---|---|---|---|
| `0x00` | `op(1) \| a:u24 BE \| b:u24 BE` | 7 B | NAND of wires `a`, `b` |
| `0x01` | `op(1) \| d:u24 BE` | 4 B | LATCH, wire `d` |
| `0x02` | `op(1) \| circuits:20 \| id:8 \| arg:2` | 31 B | REF to another circuit (decode only) |

Wire numbering: `0` = constant 0, `1` = constant 1, inputs occupy `2 … 1+nIn`, and gate
*k* (0-based) drives wire `2+nIn+k`. Outputs are the **last `nOut`** gate outputs, in order.
Input and output bit packing is **LSB-first**.

Verified example: a single NAND is `0x00000002000003`. A 3-gate, 2-in, 1-out circuit is
exactly 21 bytes and parses to 3 NAND records.

Two traps:
- `netlist()` returns ABI `bytes`, so the payload is `offset(32) | length(32) | data(pad 32)`.
  Strip it with `dec_bytes()`; a naive hex slice silently includes the padding and breaks parse.
- A circuit with `nState > 0` (LATCH inside) **reverts on `eval()`**. The message is
  `has latch: use step`. The engine must classify it as sequential and never claim a
  combinational result for it.

## 5. Simulator, and its limits

Bit-parallel evaluation: each wire is a Python int whose bit *r* is that wire's value on
input row *r*. NAND is `~(a & b) & mask`. One pass over the gate list yields every row at once.

| nIn | Rows | Strategy |
|---|---|---|
| ≤ 13 | 8,192 | exhaustive |
| 14 – 16 | 65,536 | exhaustive, bit-parallel, then extract rows |
| > 16 | 2^20+ | 3,000 random rows + structured rows (all-zero, all-one, one-hot per input) — **labelled as sampled** |

The correctness claim shown to a user must match the strategy used. Never present a sampled
result as exhaustive.

## 6. Classification families

Matched in this order, first match wins: constant; adder with optional carry-in (1/4/8/16-bit,
both halves and interleaved layouts); 2-output comparator; single output — AND/OR/NAND/NOR of
all inputs, parity/XNOR, majority, identity, inversion, affine over GF(2), comparator
(LT/GT/EQ/LE/GE), threshold; multi-output structural fallback with an avalanche figure.

Avalanche = fraction of output bits that flip when one input bit is flipped, sampled over
20+ pairs. ~0.5 with ~6.5 essential inputs per output indicates a hash-like mixer, not domain logic.

## 7. What the census found (the numbers the product sells)

Census run 2026-12-01, read-only:

| Measure | Value |
|---|---|
| Processors | **466** |
| Circuits ecosystem-wide (`Σ nextId−1`) | **12,032** |
| Sampled circuits | 1,161 |
| **Distinct netlists in that sample** | **76** (93.5% of circuits are byte-identical duplicates) |
| Most-copied netlist | a 3-gate NAND, **170 times** |
| Trivial (≤10 gates, single op) | 21.4% |
| Sequential (LATCH) | 8.8% |
| Supply concentration | three processors hold **97.8%** of all circuits |

Real primitives that exist, with canonical examples:

| Function | nIn→nOut | Gates | Copies | Example |
|---|---|---|---|---|
| 16-bit adder | 32→17 | 447 | 77 | `0xca6fa40e0b548aba9132f3f5050ee4c4c5eb7340:13` |
| 4-bit adder + carry-in | 9→5 | 36 | 83 | `0xca6fa40e…7340:4` |
| 4-bit adder + carry-in, same function | 9→5 | **72** | 18 | `0xfd7b31b5a307b0c863772bb162e10d2eb4b7a819:12` |
| Full adder | 3→2 | 9 | 79 | `0xca6fa40e…7340:1` |
| 8-bit adder + carry-in | 17→9 | 72 | 7 | `0xeab9f1fba310dbfd80cd2090679c80f155257f88:6` |
| 8-bit adder + carry-in, same function | 17→9 | **140** | 5 | `0xb4b64d0270040e67a71d23d50a726d033cb0384a:1` |
| 8-bit comparator (GT, EQ, …) | 8→3 | 63 | 61 | `0xca6fa40e…7340:9` |
| 16-input parity | 16→1 | 62 | 30 | `0xd5bc8e63950aa26f0a633d1d9851a20feacac5bb:8` |
| Hash-like mixers | 16→16, 22→22, 24→24, 26→26, 30→30 | 652 – 2,355 | 1 – 75 | `0xeab9f1fb…7f88:7` |
| Filler: 1-in/1-out gate chains | 1→1 | 500 / 1,000 / 1,500 / 2,000 / 2,400 / 2,450 | 1 – 2 | `0xe24983bcf577d826d439af89e389588bce141e3c:9–18` |

**The two facts that carry the product:** identical functions exist at **double** the gate
count inside the same live population (36 vs 72, 72 vs 140), and tape-out burns one NAND
transistor per gate, which costs OKB. The waste is therefore monetary and measurable, not
stylistic.

## 8. Non-negotiables for the engine

1. Never invent a function label. If classification fails, say `opaque` and show the metrics.
2. Never claim exhaustive verification when sampling was used.
3. Never evaluate a sequential circuit with `eval()`; report `nState > 0` and stop.
4. Always read fees live at transaction time; never hardcode them from this document.
5. Every displayed on-chain figure must carry the block number it was read at.
6. Any netlist shown to a user must be the bytes returned by `netlist()`, byte-identical.
