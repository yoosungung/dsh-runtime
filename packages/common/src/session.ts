export interface SessionStore {
  pull(sessionId: string): Promise<Record<string, unknown> | null>;
  push(sessionId: string, state: Record<string, unknown>): Promise<void>;
}

export class MemorySessionStore implements SessionStore {
  private readonly data = new Map<string, Record<string, unknown>>();

  async pull(sessionId: string): Promise<Record<string, unknown> | null> {
    return this.data.get(sessionId) ?? null;
  }

  async push(sessionId: string, state: Record<string, unknown>): Promise<void> {
    this.data.set(sessionId, state);
  }
}

/** Minimal Redis-compatible session store using fetch to Redis REST or ioredis-less stub */
export class RedisSessionStore implements SessionStore {
  constructor(private readonly prefix = "dsh:session:") {}

  private key(sessionId: string): string {
    return `${this.prefix}${sessionId}`;
  }

  async pull(sessionId: string): Promise<Record<string, unknown> | null> {
    const url = process.env.REDIS_URL;
    if (!url) return null;
    const { createClient } = await import("redis");
    const client = createClient({ url });
    await client.connect();
    try {
      const raw = await client.get(this.key(sessionId));
      return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    } finally {
      await client.disconnect();
    }
  }

  async push(sessionId: string, state: Record<string, unknown>): Promise<void> {
    const url = process.env.REDIS_URL;
    if (!url) return;
    const { createClient } = await import("redis");
    const client = createClient({ url });
    await client.connect();
    try {
      await client.set(this.key(sessionId), JSON.stringify(state));
    } finally {
      await client.disconnect();
    }
  }
}

export function createSessionStore(): SessionStore {
  if (process.env.REDIS_URL) {
    return new RedisSessionStore();
  }
  return new MemorySessionStore();
}
