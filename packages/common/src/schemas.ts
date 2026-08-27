export type JsonObject = Record<string, unknown>;

export interface SourceMeta {
  id: number;
  kind: string;
  name: string;
  version: string;
  runtime_pool: string;
  bundle_uri: string;
  checksum: string;
  config: JsonObject;
  user_meta_template: JsonObject;
  retired: boolean;
  created_at: string;
}

export interface UserMeta {
  id: number;
  source_meta_id: number;
  principal_id: string;
  config: JsonObject;
  secrets_ref: string | null;
  updated_at: string;
}

export interface ResolveSource {
  kind: string;
  name: string;
  version: string;
  runtime_pool: string;
  bundle_uri: string;
  checksum: string;
  config: JsonObject;
}

export interface ResolveUser {
  config: JsonObject;
  secrets_ref: string | null;
}

export interface ResolveResponse {
  source: ResolveSource;
  user: ResolveUser;
}

export interface InvokePayload {
  agent: string;
  version: string;
  input: unknown;
  session_id?: string;
  principal: string;
}

export interface CordisPluginRow {
  id: string;
  name?: string;
  config?: JsonObject;
  disabled?: boolean;
  inject?: string[] | JsonObject;
}

export interface ManifestPackLayout {
  baseCordisYml: string;
  patches: string[];
  pluginFiles: Record<string, string>;
}
