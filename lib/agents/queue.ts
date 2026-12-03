/**
 * Server-side rate-limit queue for Groq requests.
 * Guardrails: 30 RPM, 8K TPM, 1,000 requests/day.
 * Each run makes at most 3 calls, so concurrent runs are serialized with a minimum inter-run interval.
 */
class RunQueue {
  private tail: Promise<void> = Promise.resolve();
  private lastRunCompletedAt = 0;
  private readonly minGapMs = 2500;

  enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.tail.then(async () => {
      const wait = this.lastRunCompletedAt + this.minGapMs - Date.now();
      if (wait > 0) {
        await new Promise((r) => setTimeout(r, wait));
      }
      try {
        return await fn();
      } finally {
        this.lastRunCompletedAt = Date.now();
      }
    });
    // Ensure queue continues even if a run rejects
    this.tail = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}

export const groqRunQueue = new RunQueue();
