import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const refDir = path.join(root, 'reference', 'census');
const nls = JSON.parse(fs.readFileSync(path.join(refDir, 'netlists.json'), 'utf8'));
const infoArr = JSON.parse(fs.readFileSync(path.join(refDir, 'info.json'), 'utf8'));
const analysisArr = JSON.parse(fs.readFileSync(path.join(refDir, 'analysis3.json'), 'utf8'));
const cpusData = JSON.parse(fs.readFileSync(path.join(refDir, 'cpus.json'), 'utf8'));
const invCsv = fs.readFileSync(path.join(refDir, 'inventory.csv'), 'utf8').trim().split(/\r?\n/);

const infoMap = new Map();
for (const o of infoArr) infoMap.set(`${o.cpu}:${o.id}`, o);
const analysisMap = new Map();
for (const r of analysisArr) analysisMap.set(r.k, r);

function decBytes(hexstr) {
  const s = hexstr.startsWith('0x') ? hexstr.slice(2) : hexstr;
  const off = parseInt(s.slice(0, 64), 16) * 2;
  const ln = parseInt(s.slice(off, off + 64), 16) * 2;
  return Buffer.from(s.slice(off + 64, off + 64 + ln), 'hex');
}

function slugify(label, gates, sha) {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${base}-${gates}-${sha.slice(0, 6)}`;
}

const items = [];
for (let i = 1; i < invCsv.length; i++) {
  const line = invCsv[i].trim();
  if (!line) continue;
  const [copies, gates, nIn, nOut, label, cpu, id] = line.split(',');
  const k = `${cpu}:${id}`;
  const o = infoMap.get(k);
  const blob = decBytes(nls[k]);
  const sha = crypto.createHash('sha256').update(blob).digest('hex');
  items.push({
    slug: slugify(label, Number(gates), sha),
    sha,
    copies: Number(copies),
    gates: Number(gates),
    nIn: Number(nIn),
    nOut: Number(nOut),
    nState: o.nState,
    label,
    cpu,
    id: Number(id),
    netlistHex: '0x' + blob.toString('hex'),
  });
}

// Match smaller functional twins in the census for combinational known functions
const groups = new Map();
for (const it of items) {
  if (
    it.nState === 0 &&
    !it.label.startsWith('MULTI_') &&
    !it.label.startsWith('OPAQUE') &&
    it.label !== 'sequential'
  ) {
    const key = `${it.label}:${it.nIn}:${it.nOut}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }
}

for (const it of items) {
  const key = `${it.label}:${it.nIn}:${it.nOut}`;
  const grp = groups.get(key);
  if (grp && grp.length > 1) {
    const best = grp.reduce((a, b) => (b.gates < a.gates ? b : a), grp[0]);
    it.minimalGates = best.gates;
    it.minimalExample = `${best.cpu}:${best.id}`;
    it.minimalSlug = best.slug;
    it.savingGates = it.gates - best.gates;
  } else {
    it.minimalGates = it.gates;
    it.minimalExample = `${it.cpu}:${it.id}`;
    it.minimalSlug = it.slug;
    it.savingGates = 0;
  }
}

const totalCircuits = cpusData.next.reduce((acc, n) => acc + (n ? n - 1 : 0), 0);
const out = {
  meta: {
    processors: cpusData.cpus.length,
    totalCircuits,
    sampledCircuits: analysisArr.length,
    distinctNetlists: items.length,
    snapshotDate: '2026-12-01',
    snapshotBlock: 77348110,
    factory: '0x1f09DAeFA827f02CBb40967cc91b259763760761',
    market: '0xd89f358c48a7B632c9845af2a02A32eB90DD75DB',
  },
  specimens: items,
};

fs.mkdirSync(path.join(root, 'data'), { recursive: true });
fs.writeFileSync(path.join(root, 'data', 'census.json'), JSON.stringify(out, null, 2));
console.log(`Wrote data/census.json: ${items.length} specimens, ${totalCircuits} total circuits`);
