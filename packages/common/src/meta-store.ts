import type { ResolveResponse, SourceMeta, UserMeta } from "@dsh/common";

export interface MetaStore {
  resolve(
    kind: string,
    name: string,
    version: string,
    principalId: string,
  ): Promise<ResolveResponse | null>;
  insertSource(meta: Omit<SourceMeta, "id" | "created_at">): Promise<SourceMeta>;
  upsertUser(meta: Omit<UserMeta, "id" | "updated_at">): Promise<UserMeta>;
  listSources(): Promise<SourceMeta[]>;
}

export class MemoryMetaStore implements MetaStore {
  private sources: SourceMeta[] = [];
  private users: UserMeta[] = [];
  private nextSourceId = 1;
  private nextUserId = 1;

  async resolve(
    kind: string,
    name: string,
    version: string,
    principalId: string,
  ): Promise<ResolveResponse | null> {
    const source = this.sources.find(
      (s) => s.kind === kind && s.name === name && s.version === version && !s.retired,
    );
    if (!source) return null;
    const user = this.users.find(
      (u) => u.source_meta_id === source.id && u.principal_id === principalId,
    );
    return {
      source: {
        kind: source.kind,
        name: source.name,
        version: source.version,
        runtime_pool: source.runtime_pool,
        bundle_uri: source.bundle_uri,
        checksum: source.checksum,
        config: source.config,
      },
      user: {
        config: user?.config ?? {},
        secrets_ref: user?.secrets_ref ?? null,
      },
    };
  }

  async insertSource(meta: Omit<SourceMeta, "id" | "created_at">): Promise<SourceMeta> {
    const row: SourceMeta = {
      ...meta,
      id: this.nextSourceId++,
      created_at: new Date().toISOString(),
    };
    this.sources.push(row);
    return row;
  }

  async upsertUser(meta: Omit<UserMeta, "id" | "updated_at">): Promise<UserMeta> {
    const existing = this.users.find(
      (u) => u.source_meta_id === meta.source_meta_id && u.principal_id === meta.principal_id,
    );
    if (existing) {
      existing.config = meta.config;
      existing.secrets_ref = meta.secrets_ref;
      existing.updated_at = new Date().toISOString();
      return existing;
    }
    const row: UserMeta = {
      ...meta,
      id: this.nextUserId++,
      updated_at: new Date().toISOString(),
    };
    this.users.push(row);
    return row;
  }

  async listSources(): Promise<SourceMeta[]> {
    return [...this.sources];
  }
}
