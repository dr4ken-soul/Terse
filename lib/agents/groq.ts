import { NandGate } from '../engine/tap02';
import { ParsedSpec } from '../engine/spec';
import { AgentAdapter, AgentProposal, LaneId } from './types';

export const GROQ_MODELS: { id: LaneId; model: string; shortName: string }[] = [
  { id: 'a', model: 'openai/gpt-oss-120b', shortName: 'gpt-oss-120b' },
  { id: 'b', model: 'qwen/qwen3.8-27b', shortName: 'qwen3.8-27b' },
  { id: 'c', model: 'openai/gpt-oss-20b', shortName: 'gpt-oss-20b' },
];

export class GroqAgentError extends Error {
  readonly errorClass: string;
  constructor(errorClass: string, message: string) {
    super(message);
    this.name = 'GroqAgentError';
    this.errorClass = errorClass;
  }
}

function buildCompactPrompt(spec: ParsedSpec): string {
  // Compact JSON prompt strictly under 2,500 tokens
  const payload = {
    task: 'Synthesize minimal TAP-02 NAND-only netlist',
    wires: {
      const0: 0,
      const1: 1,
      inputs: `2..${1 + spec.nIn}`,
      gateK: `${2 + spec.nIn}+k`,
      outputs: `last ${spec.nOut} gates in LSB-first order`,
    },
    signals: spec.signals,
    nIn: spec.nIn,
    nOut: spec.nOut,
    rule: spec.rule,
    format: 'JSON object {"gates":[[a,b],...]} with integer wire indices only',
  };
  return JSON.stringify(payload);
}

function parseModelGates(raw: string, nIn: number, nOut: number): NandGate[] {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();

  // Extract JSON object or array
  const objMatch = cleaned.match(/\{[\s\S]*\}/);
  const arrMatch = cleaned.match(/\[[\s\S]*\]/);
  const jsonText = objMatch?.[0] ?? arrMatch?.[0];
  if (!jsonText) {
    throw new GroqAgentError('Malformed model output', 'Model did not return valid JSON.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new GroqAgentError('Malformed model output', 'JSON parse error in model output.');
  }

  const rawGates = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { gates?: unknown }).gates)
      ? (parsed as { gates: unknown[] }).gates
      : null;

  if (!rawGates || rawGates.length < nOut) {
    throw new GroqAgentError(
      'Malformed model output',
      `Expected at least ${nOut} NAND gates in JSON array.`
    );
  }

  const firstGate = 2 + nIn;
  const gates: NandGate[] = [];
  for (let idx = 0; idx < rawGates.length; idx++) {
    const pair = rawGates[idx];
    if (!Array.isArray(pair) || pair.length !== 2) {
      throw new GroqAgentError('Malformed model output', `Gate ${idx} must be [a, b].`);
    }
    const a = Number(pair[0]);
    const b = Number(pair[1]);
    const maxWire = firstGate + idx - 1;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a > maxWire || b > maxWire) {
      throw new GroqAgentError(
        'Invalid wire reference',
        `Gate ${idx} references out-of-range wire [${a}, ${b}] (max ${maxWire}).`
      );
    }
    gates.push({ op: 0, a, b });
  }
  return gates;
}

class GroqAdapter implements AgentAdapter {
  constructor(
    readonly id: LaneId,
    readonly model: string,
    readonly shortName: string
  ) {}

  async propose(spec: ParsedSpec, signal: AbortSignal): Promise<AgentProposal> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new GroqAgentError('GROQ_API_KEY missing', 'GROQ_API_KEY is not configured on the server.');
    }

    const timeoutSignal = AbortSignal.timeout(30_000);
    const combinedSignal = AbortSignal.any([signal, timeoutSignal]);

    const isQwen = this.model === 'qwen/qwen3.8-27b';
    let res: Response;
    try {
      res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: combinedSignal,
        body: JSON.stringify({
          model: this.model,
          temperature: 0.2,
          max_tokens: isQwen ? 900 : 1800,
          ...(isQwen ? { response_format: { type: 'json_object' } } : { reasoning_effort: 'low' }),
          messages: [
            {
              role: 'system',
              content:
                'You are a digital logic circuit synthesizer. Return ONLY valid JSON {"gates":[[a,b],...]} representing a TAP-02 NAND-only netlist. No prose.',
            },
            {
              role: 'user',
              content: buildCompactPrompt(spec),
            },
          ],
        }),
      });
    } catch (err) {
      if (timeoutSignal.aborted) {
        throw new GroqAgentError('Agent timeout (30s)', `${this.model} timed out after 30s.`);
      }
      throw new GroqAgentError(
        'Groq network error',
        err instanceof Error ? err.message : 'Failed to reach Groq API.'
      );
    }

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { error?: { message?: string; code?: string } };
        if (body?.error?.message) detail = body.error.message;
      } catch {
        // ignore parse failure
      }
      const errorClass =
        res.status === 429
          ? 'Rate limit (429)'
          : res.status === 404
            ? 'Model unavailable (404)'
            : `Groq HTTP ${res.status}`;
      throw new GroqAgentError(errorClass, detail);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content ?? '';
    const gates = parseModelGates(content, spec.nIn, spec.nOut);
    return { gates, rawText: content };
  }
}

export const GROQ_AGENTS: AgentAdapter[] = GROQ_MODELS.map(
  (m) => new GroqAdapter(m.id, m.model, m.shortName)
);
