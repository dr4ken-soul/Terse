import { bytesToHex, encodeNetlist, NandGate } from './tap02';

export type SpecSignal = {
  name: string;
  bits: number;
};

export type ParseError = {
  clause: string;
  message: string;
};

export type ParsedSpec = {
  text: string;
  signals: SpecSignal[];
  nIn: number;
  nOut: number;
  rule: string;
  evaluateRows: (rows: bigint[]) => bigint[];
  synthesizeBaseline: (variant?: 'standard' | 'nand-tree' | 'factor') => {
    gates: NandGate[];
    netlistHex: `0x${string}`;
  };
};

export type ParseResult =
  | { ok: true; spec: ParsedSpec }
  | { ok: false; error: ParseError };

export const EXAMPLE_SPECS: { label: string; text: string }[] = [
  {
    label: 'Payday cap',
    text: 'amount:4, limit:4; amount <= limit',
  },
  {
    label: 'Allowlist with cooling off',
    text: 'allowlisted:1, cooled:1, paused:1; allowlisted and cooled and not paused',
  },
  {
    label: 'Quorum threshold',
    text: 's0:1, s1:1, s2:1, s3:1, s4:1; at least 3 of (s0, s1, s2, s3, s4)',
  },
];

type Expr =
  | { kind: 'var'; name: string }
  | { kind: 'const'; value: bigint }
  | { kind: 'not'; expr: Expr }
  | { kind: 'bin'; op: 'and' | 'or' | 'xor' | 'nand' | 'nor' | 'xnor' | 'implies'; left: Expr; right: Expr }
  | { kind: 'cmp'; op: '<' | '<=' | '>' | '>=' | '==' | '!='; left: Expr; right: Expr }
  | { kind: 'add'; left: Expr; right: Expr }
  | { kind: 'threshold'; k: number; args: string[] };

type Token =
  | { type: 'ident'; value: string }
  | { type: 'num'; value: bigint }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

function tokenize(input: string): { tokens: Token[]; error?: ParseError } {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    const two = input.slice(i, i + 2);
    if (['<=', '>=', '==', '!=', '&&', '||', '->'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if (['<', '>', '+', '^', '&', '|', '!', '~'].includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let end = i;
      while (end < input.length && /[0-9]/.test(input[end])) end++;
      tokens.push({ type: 'num', value: BigInt(input.slice(i, end)) });
      i = end;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let end = i;
      while (end < input.length && /[a-zA-Z0-9_]/.test(input[end])) end++;
      tokens.push({ type: 'ident', value: input.slice(i, end) });
      i = end;
      continue;
    }
    return {
      tokens: [],
      error: {
        clause: input.slice(Math.max(0, i - 4), Math.min(input.length, i + 8)),
        message: `Unsupported character '${ch}' in rule expression.`,
      },
    };
  }
  return { tokens };
}

class Parser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  consume(): Token | undefined {
    return this.tokens[this.pos++];
  }

  parseExpr(): Expr {
    return this.parseImplies();
  }

  private parseImplies(): Expr {
    let left = this.parseOr();
    while (true) {
      const t = this.peek();
      if (
        (t?.type === 'op' && t.value === '->') ||
        (t?.type === 'ident' && t.value.toLowerCase() === 'implies')
      ) {
        this.consume();
        const right = this.parseOr();
        left = { kind: 'bin', op: 'implies', left, right };
      } else break;
    }
    return left;
  }

  private parseOr(): Expr {
    let left = this.parseXor();
    while (true) {
      const t = this.peek();
      const kw = t?.type === 'ident' ? t.value.toLowerCase() : '';
      if ((t?.type === 'op' && (t.value === '||' || t.value === '|')) || kw === 'or' || kw === 'nor') {
        this.consume();
        const right = this.parseXor();
        left = { kind: 'bin', op: kw === 'nor' ? 'nor' : 'or', left, right };
      } else break;
    }
    return left;
  }

  private parseXor(): Expr {
    let left = this.parseAnd();
    while (true) {
      const t = this.peek();
      const kw = t?.type === 'ident' ? t.value.toLowerCase() : '';
      if ((t?.type === 'op' && t.value === '^') || kw === 'xor' || kw === 'xnor') {
        this.consume();
        const right = this.parseAnd();
        left = { kind: 'bin', op: kw === 'xnor' ? 'xnor' : 'xor', left, right };
      } else break;
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseCmp();
    while (true) {
      const t = this.peek();
      const kw = t?.type === 'ident' ? t.value.toLowerCase() : '';
      if ((t?.type === 'op' && (t.value === '&&' || t.value === '&')) || kw === 'and' || kw === 'nand') {
        this.consume();
        const right = this.parseCmp();
        left = { kind: 'bin', op: kw === 'nand' ? 'nand' : 'and', left, right };
      } else break;
    }
    return left;
  }

  private parseCmp(): Expr {
    const left = this.parseAdd();
    const t = this.peek();
    if (t?.type === 'op' && ['<', '<=', '>', '>=', '==', '!='].includes(t.value)) {
      this.consume();
      const right = this.parseAdd();
      return {
        kind: 'cmp',
        op: t.value as '<' | '<=' | '>' | '>=' | '==' | '!=',
        left,
        right,
      };
    }
    return left;
  }

  private parseAdd(): Expr {
    let left = this.parseUnary();
    while (true) {
      const t = this.peek();
      if (t?.type === 'op' && t.value === '+') {
        this.consume();
        const right = this.parseUnary();
        left = { kind: 'add', left, right };
      } else break;
    }
    return left;
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (
      (t?.type === 'op' && (t.value === '!' || t.value === '~')) ||
      (t?.type === 'ident' && t.value.toLowerCase() === 'not')
    ) {
      this.consume();
      return { kind: 'not', expr: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): Expr {
    const t = this.peek();
    if (!t) {
      throw new Error('Unexpected end of expression.');
    }

    // "at least K of (a, b, c)"
    if (t.type === 'ident' && t.value.toLowerCase() === 'at') {
      const t2 = this.tokens[this.pos + 1];
      const t3 = this.tokens[this.pos + 2];
      const t4 = this.tokens[this.pos + 3];
      if (
        t2?.type === 'ident' &&
        t2.value.toLowerCase() === 'least' &&
        t3?.type === 'num' &&
        t4?.type === 'ident' &&
        t4.value.toLowerCase() === 'of'
      ) {
        this.pos += 4;
        const args = this.parseIdentList();
        return { kind: 'threshold', k: Number(t3.value), args };
      }
    }

    // "quorum(K, a, b, c)"
    if (t.type === 'ident' && t.value.toLowerCase() === 'quorum' && this.tokens[this.pos + 1]?.type === 'lparen') {
      this.consume();
      this.consume(); // lparen
      const kTok = this.consume();
      if (kTok?.type !== 'num') throw new Error('quorum(K, ...) expects an integer threshold K first.');
      const args: string[] = [];
      while (this.peek()?.type === 'comma') {
        this.consume();
        const argTok = this.consume();
        if (argTok?.type !== 'ident') throw new Error('quorum(...) arguments must be signal names.');
        args.push(argTok.value);
      }
      if (this.consume()?.type !== 'rparen') throw new Error('Expected closing parenthesis in quorum(...).');
      return { kind: 'threshold', k: Number(kTok.value), args };
    }

    if (t.type === 'lparen') {
      this.consume();
      const inner = this.parseExpr();
      const close = this.consume();
      if (close?.type !== 'rparen') {
        throw new Error('Missing closing parenthesis.');
      }
      return inner;
    }

    if (t.type === 'num') {
      this.consume();
      return { kind: 'const', value: t.value };
    }

    if (t.type === 'ident') {
      this.consume();
      return { kind: 'var', name: t.value };
    }

    throw new Error(`Unexpected token in expression.`);
  }

  private parseIdentList(): string[] {
    if (this.consume()?.type !== 'lparen') throw new Error('Expected "(" after threshold clause.');
    const args: string[] = [];
    while (true) {
      const tok = this.consume();
      if (tok?.type !== 'ident') throw new Error('Expected signal identifier inside threshold list.');
      args.push(tok.value);
      if (this.peek()?.type === 'comma') {
        this.consume();
        continue;
      }
      break;
    }
    if (this.consume()?.type !== 'rparen') throw new Error('Expected ")" closing threshold list.');
    return args;
  }

  assertDone(): void {
    if (this.pos < this.tokens.length) {
      const rest = this.tokens[this.pos];
      throw new Error(
        `Unexpected trailing token '${rest.type === 'ident' || rest.type === 'op' ? rest.value : rest.type}'.`
      );
    }
  }
}

function collectIdents(expr: Expr, out: Set<string>): void {
  switch (expr.kind) {
    case 'var':
      out.add(expr.name);
      return;
    case 'const':
      return;
    case 'not':
      collectIdents(expr.expr, out);
      return;
    case 'bin':
    case 'cmp':
    case 'add':
      collectIdents(expr.left, out);
      collectIdents(expr.right, out);
      return;
    case 'threshold':
      for (const a of expr.args) out.add(a);
      return;
  }
}

/**
 * Helper class for emitting TAP-02 NAND gate primitives.
 */
class NandBuilder {
  gates: NandGate[] = [];
  private firstGate: number;

  constructor(nIn: number) {
    this.firstGate = 2 + nIn;
  }

  nand(a: number, b: number): number {
    const wire = this.firstGate + this.gates.length;
    this.gates.push({ op: 0, a, b });
    return wire;
  }

  not(a: number): number {
    if (a === 0) return 1;
    if (a === 1) return 0;
    return this.nand(a, a);
  }

  and(a: number, b: number): number {
    if (a === 0 || b === 0) return 0;
    if (a === 1) return b;
    if (b === 1) return a;
    const t = this.nand(a, b);
    return this.nand(t, t);
  }

  or(a: number, b: number): number {
    if (a === 1 || b === 1) return 1;
    if (a === 0) return b;
    if (b === 0) return a;
    return this.nand(this.not(a), this.not(b));
  }

  xor(a: number, b: number, variant: 'standard' | 'nand-tree' | 'factor' = 'standard'): number {
    if (a === 0) return b;
    if (b === 0) return a;
    if (a === 1) return this.not(b);
    if (b === 1) return this.not(a);
    if (variant === 'nand-tree') {
      // Classic 4-gate XOR
      const t = this.nand(a, b);
      const l = this.nand(a, t);
      const r = this.nand(b, t);
      return this.nand(l, r);
    }
    if (variant === 'factor') {
      // 5-gate SOP XOR
      const na = this.not(a);
      const nb = this.not(b);
      return this.or(this.and(a, nb), this.and(na, b));
    }
    const t = this.nand(a, b);
    return this.nand(this.nand(a, t), this.nand(b, t));
  }

  fullAdder(a: number, b: number, cin: number, variant: 'standard' | 'nand-tree' | 'factor'): [number, number] {
    if (cin === 0) {
      return [this.xor(a, b, variant), this.and(a, b)];
    }
    const s1 = this.xor(a, b, variant);
    const sum = this.xor(s1, cin, variant);
    const c1 = this.and(a, b);
    const c2 = this.and(s1, cin);
    const cout = this.or(c1, c2);
    return [sum, cout];
  }

  addVectors(A: number[], B: number[], variant: 'standard' | 'nand-tree' | 'factor'): number[] {
    const w = Math.max(A.length, B.length);
    const out: number[] = [];
    let carry = 0;
    for (let i = 0; i < w; i++) {
      const a = A[i] ?? 0;
      const b = B[i] ?? 0;
      const [s, c] = this.fullAdder(a, b, carry, variant);
      out.push(s);
      carry = c;
    }
    out.push(carry);
    return out;
  }

  cmpVectors(
    A: number[],
    B: number[],
    op: '<' | '<=' | '>' | '>=' | '==' | '!=',
    variant: 'standard' | 'nand-tree' | 'factor'
  ): number {
    const w = Math.max(A.length, B.length);
    const pad = (v: number[]) => {
      const r = [...v];
      while (r.length < w) r.push(0);
      return r;
    };
    const av = pad(A);
    const bv = pad(B);

    if (op === '==' || op === '!=') {
      let eq = 1;
      for (let i = 0; i < w; i++) {
        const bitEq = this.not(this.xor(av[i], bv[i], variant));
        eq = this.and(eq, bitEq);
      }
      return op === '==' ? eq : this.not(eq);
    }

    // Compute (A < B) and (A == B) from MSB down or LSB up
    let lt = 0;
    let eq = 1;
    for (let i = 0; i < w; i++) {
      const a = av[i];
      const b = bv[i];
      const aLtB = this.and(this.not(a), b);
      const aEqB = this.not(this.xor(a, b, variant));
      lt = this.or(aLtB, this.and(aEqB, lt));
      eq = this.and(eq, aEqB);
    }
    if (op === '<') return lt;
    if (op === '<=') return this.or(lt, eq);
    if (op === '>') return this.not(this.or(lt, eq));
    // >=
    return this.not(lt);
  }

  finalizeOutputs(outWires: number[]): NandGate[] {
    // Ensure last nOut gates are literally outWires in order.
    const outList = [...outWires];
    // For simplicity and guaranteed TAP-02 wire alignment, buffer each output at the end only if needed.
    const usedInternally = new Set<number>();
    for (const g of this.gates) {
      usedInternally.add(g.a);
      usedInternally.add(g.b);
    }
    const alreadyAligned =
      this.gates.length >= outList.length &&
      outList.every((w, i) => w === this.firstGate + this.gates.length - outList.length + i);
    if (alreadyAligned) return this.gates;

    for (const w of outList) {
      const inv = this.nand(w, w);
      this.nand(inv, inv);
    }
    return this.gates;
  }
}

function compileExprToNand(
  expr: Expr,
  sigMap: Map<string, number[]>,
  nb: NandBuilder,
  variant: 'standard' | 'nand-tree' | 'factor'
): number[] {
  const constToVec = (val: bigint, width: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < width; i++) {
      out.push((val >> BigInt(i)) & 1n ? 1 : 0);
    }
    return out;
  };

  const toBoolWire = (vec: number[]): number => {
    if (vec.length === 1) return vec[0];
    let acc = 0;
    for (const w of vec) acc = nb.or(acc, w);
    return acc;
  };

  switch (expr.kind) {
    case 'var':
      return sigMap.get(expr.name) ?? [0];
    case 'const': {
      const bits = expr.value === 0n ? 1 : expr.value.toString(2).length;
      return constToVec(expr.value, bits);
    }
    case 'not':
      return [nb.not(toBoolWire(compileExprToNand(expr.expr, sigMap, nb, variant)))];
    case 'bin': {
      const lw = toBoolWire(compileExprToNand(expr.left, sigMap, nb, variant));
      const rw = toBoolWire(compileExprToNand(expr.right, sigMap, nb, variant));
      if (expr.op === 'and') return [nb.and(lw, rw)];
      if (expr.op === 'or') return [nb.or(lw, rw)];
      if (expr.op === 'nand') return [nb.nand(lw, rw)];
      if (expr.op === 'nor') return [nb.not(nb.or(lw, rw))];
      if (expr.op === 'xor') return [nb.xor(lw, rw, variant)];
      if (expr.op === 'xnor') return [nb.not(nb.xor(lw, rw, variant))];
      // implies: not lw or rw
      return [nb.or(nb.not(lw), rw)];
    }
    case 'add': {
      const lv = compileExprToNand(expr.left, sigMap, nb, variant);
      const rv = compileExprToNand(expr.right, sigMap, nb, variant);
      return nb.addVectors(lv, rv, variant);
    }
    case 'cmp': {
      let lv = compileExprToNand(expr.left, sigMap, nb, variant);
      let rv = compileExprToNand(expr.right, sigMap, nb, variant);
      if (expr.left.kind === 'const') {
        lv = constToVec(expr.left.value, Math.max(lv.length, rv.length));
      }
      if (expr.right.kind === 'const') {
        rv = constToVec(expr.right.value, Math.max(lv.length, rv.length));
      }
      return [nb.cmpVectors(lv, rv, expr.op, variant)];
    }
    case 'threshold': {
      // Dynamic programming sum / unary thermometer counter: dp[c] = 1 iff count >= c
      const k = expr.k;
      if (k <= 0) return [1];
      if (k > expr.args.length) return [0];
      let dp = new Array<number>(k + 1).fill(0);
      dp[0] = 1;
      for (const name of expr.args) {
        const w = toBoolWire(sigMap.get(name) ?? [0]);
        const next = new Array<number>(k + 1).fill(0);
        next[0] = 1;
        for (let c = 1; c <= k; c++) {
          next[c] = nb.or(dp[c], nb.and(dp[c - 1], w));
        }
        dp = next;
      }
      return [dp[k]];
    }
  }
}

function evalExprBigInt(expr: Expr, values: Map<string, bigint>): bigint {
  switch (expr.kind) {
    case 'var':
      return values.get(expr.name) ?? 0n;
    case 'const':
      return expr.value;
    case 'not':
      return evalExprBigInt(expr.expr, values) === 0n ? 1n : 0n;
    case 'bin': {
      const l = evalExprBigInt(expr.left, values) !== 0n;
      const r = evalExprBigInt(expr.right, values) !== 0n;
      if (expr.op === 'and') return l && r ? 1n : 0n;
      if (expr.op === 'or') return l || r ? 1n : 0n;
      if (expr.op === 'nand') return !(l && r) ? 1n : 0n;
      if (expr.op === 'nor') return !(l || r) ? 1n : 0n;
      if (expr.op === 'xor') return l !== r ? 1n : 0n;
      if (expr.op === 'xnor') return l === r ? 1n : 0n;
      return !l || r ? 1n : 0n;
    }
    case 'add':
      return evalExprBigInt(expr.left, values) + evalExprBigInt(expr.right, values);
    case 'cmp': {
      const l = evalExprBigInt(expr.left, values);
      const r = evalExprBigInt(expr.right, values);
      if (expr.op === '<') return l < r ? 1n : 0n;
      if (expr.op === '<=') return l <= r ? 1n : 0n;
      if (expr.op === '>') return l > r ? 1n : 0n;
      if (expr.op === '>=') return l >= r ? 1n : 0n;
      if (expr.op === '==') return l === r ? 1n : 0n;
      return l !== r ? 1n : 0n;
    }
    case 'threshold': {
      let cnt = 0;
      for (const a of expr.args) {
        if ((values.get(a) ?? 0n) !== 0n) cnt++;
      }
      return cnt >= expr.k ? 1n : 0n;
    }
  }
}

function inferOutputWidth(expr: Expr, sigBits: Map<string, number>): number {
  if (expr.kind === 'add') {
    return Math.max(inferOutputWidth(expr.left, sigBits), inferOutputWidth(expr.right, sigBits)) + 1;
  }
  if (expr.kind === 'var') return sigBits.get(expr.name) ?? 1;
  return 1;
}

/**
 * Parse a human-written boolean / arithmetic specification into executable truth-table vectors
 * and deterministic NAND netlist synthesizers.
 */
export function parseSpec(rawText: string): ParseResult {
  const text = rawText.trim();
  if (text.length < 3) {
    return {
      ok: false,
      error: {
        clause: text || '(empty)',
        message: 'Describe a boolean rule or signal comparison (at least 3 characters).',
      },
    };
  }

  let signalHeader = '';
  let ruleBody = text;
  const semiIdx = text.indexOf(';');
  const colonIdx = text.indexOf(':');
  if (semiIdx !== -1) {
    signalHeader = text.slice(0, semiIdx).trim();
    ruleBody = text.slice(semiIdx + 1).trim();
  } else if (colonIdx !== -1) {
    signalHeader = text.slice(0, colonIdx).trim();
    ruleBody = text.slice(colonIdx + 1).trim();
  }

  const declaredSignals: SpecSignal[] = [];
  const sigBits = new Map<string, number>();

  if (signalHeader) {
    const parts = signalHeader.split(',').map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      const m = part.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*(?::\s*(\d+)|\[\s*(\d+)\s*\]|\(\s*(\d+)\s*\))?$/);
      if (!m) {
        return {
          ok: false,
          error: {
            clause: part,
            message: `Invalid signal declaration '${part}'. Use name:bits (e.g. amount:4).`,
          },
        };
      }
      const name = m[1];
      const bits = Number(m[2] ?? m[3] ?? m[4] ?? 1);
      if (bits < 1 || bits > 16) {
        return {
          ok: false,
          error: {
            clause: part,
            message: `Signal '${name}' width ${bits} must be between 1 and 16 bits.`,
          },
        };
      }
      if (sigBits.has(name)) {
        return {
          ok: false,
          error: { clause: part, message: `Duplicate signal '${name}'.` },
        };
      }
      declaredSignals.push({ name, bits });
      sigBits.set(name, bits);
    }
  }

  const tokRes = tokenize(ruleBody);
  if (tokRes.error) return { ok: false, error: tokRes.error };
  if (tokRes.tokens.length === 0) {
    return {
      ok: false,
      error: { clause: ruleBody, message: 'Rule expression cannot be empty.' },
    };
  }

  let expr: Expr;
  try {
    const parser = new Parser(tokRes.tokens);
    expr = parser.parseExpr();
    parser.assertDone();
  } catch (err) {
    return {
      ok: false,
      error: {
        clause: ruleBody,
        message: err instanceof Error ? err.message : 'Unable to parse rule.',
      },
    };
  }

  const referenced = new Set<string>();
  collectIdents(expr, referenced);
  if (declaredSignals.length === 0) {
    for (const name of referenced) {
      declaredSignals.push({ name, bits: 1 });
      sigBits.set(name, 1);
    }
  } else {
    for (const name of referenced) {
      if (!sigBits.has(name)) {
        return {
          ok: false,
          error: {
            clause: name,
            message: `Undeclared signal '${name}' in rule. Declare it before ';' or remove it.`,
          },
        };
      }
    }
  }

  const nIn = declaredSignals.reduce((acc, s) => acc + s.bits, 0);
  if (nIn < 1 || nIn > 24) {
    return {
      ok: false,
      error: {
        clause: text,
        message: `Total input width ${nIn} must be between 1 and 24 bits.`,
      },
    };
  }

  const nOut = inferOutputWidth(expr, sigBits);

  const evaluateRows = (rows: bigint[]): bigint[] => {
    const outs = new Array<bigint>(nOut).fill(0n);
    const valMap = new Map<string, bigint>();
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const row = rows[rIdx];
      let offset = 0;
      for (const sig of declaredSignals) {
        const mask = (1n << BigInt(sig.bits)) - 1n;
        valMap.set(sig.name, (row >> BigInt(offset)) & mask);
        offset += sig.bits;
      }
      const res = evalExprBigInt(expr, valMap);
      for (let o = 0; o < nOut; o++) {
        if ((res >> BigInt(o)) & 1n) {
          outs[o] |= 1n << BigInt(rIdx);
        }
      }
    }
    return outs;
  };

  const synthesizeBaseline = (variant: 'standard' | 'nand-tree' | 'factor' = 'standard') => {
    const nb = new NandBuilder(nIn);
    const sigMap = new Map<string, number[]>();
    let wireOffset = 2;
    for (const sig of declaredSignals) {
      const wires: number[] = [];
      for (let b = 0; b < sig.bits; b++) {
        wires.push(wireOffset++);
      }
      sigMap.set(sig.name, wires);
    }
    const rawOut = compileExprToNand(expr, sigMap, nb, variant);
    const gates = nb.finalizeOutputs(rawOut);
    return {
      gates,
      netlistHex: bytesToHex(encodeNetlist(gates)),
    };
  };

  return {
    ok: true,
    spec: {
      text,
      signals: declaredSignals,
      nIn,
      nOut,
      rule: ruleBody,
      evaluateRows,
      synthesizeBaseline,
    },
  };
}
