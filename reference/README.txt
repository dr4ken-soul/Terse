Reference set for the Terse engine port.
Destination: S:\Hackathon\Terse\reference

These files are the tested decoder, simulator and classifier, plus the census
data they produced on 2026-12-01. Port the Python to TypeScript in
lib/engine/ and prove the port reproduces the same results from the same data.

lib.py            RPC helpers, keccak selectors, ABI word/bytes decoding
tap02.py          TAP-02 netlist decode + bit-parallel simulation
analyze3.py       classification: semantic labels from truth tables
big.py            the census sweep that produced census/analysis3.json
final_stats.py    prints the headline numbers quoted in CORE_ENGINE.md

census/cpus.json       466 processors and their nextId() counts
census/info.json       circuitInfo for every sampled circuit
census/netlists.json   raw netlist bytes (source of truth for every test)
census/analysis3.json  classification output for 1,161 circuits
census/inventory.csv   76 distinct netlists with copy counts
census-report.md       method, findings, and the verdict on each path

Deliberately not included, do not use if found elsewhere:
  analyze.py, analyze2.py  first-pass classifiers, labels misfire
  census/analysis.json     superseded by analysis3.json
  phase*.py, probe*.py     exploratory probes, no lasting value

Requirements: python3, pycryptodome (lib.py uses Crypto.Hash.keccak).
RPC used for capture: https://rpc.xlayer.tech, chain id 196.
