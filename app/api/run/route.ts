import { NextRequest } from 'next/server';
import { executeRun } from '@/lib/agents/runner';
import { CandidateResult, LaneId } from '@/lib/agents/types';
import { parseSpec } from '@/lib/engine/spec';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let body: {
    spec?: string;
    completedLanes?: Partial<Record<LaneId, CandidateResult>>;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json(
      { error: { clause: 'request', message: 'Invalid JSON request body.' } },
      { status: 400 }
    );
  }

  const specText = typeof body.spec === 'string' ? body.spec : '';
  const parsed = parseSpec(specText);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      try {
        await executeRun(
          specText,
          'groq',
          (ev) => send(ev),
          req.signal,
          body.completedLanes
        );
      } catch (err) {
        send({
          type: 'error',
          message: err instanceof Error ? err.message : 'Run failed unexpectedly.',
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
