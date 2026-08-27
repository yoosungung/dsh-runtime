# ARCHITECTURE.md

## 1. 아키텍처 계약 (Architecture Contracts)

본 프로젝트에 참여하는 모든 에이전트와 기여자는 다음 10가지 불변의 설계 규칙을 준수해야 한다.

1. **AOT 플러그인 컴파일 (Ahead-of-Time)**: TypeScript custom plugin은 Admin BFF(`backend/`) 업로드 단계에서 JavaScript로 사전 컴파일되어 **manifest pack**에 포함된다. 런타임(`dsh-base`)은 컴파일 도구 없이 바닐라 Node.js만 사용한다.
2. **단순 격리 (Simple Isolation)**: MVP는 동일 Pod 내 **invoke마다 `child_process` spawn**(SI-1). 테넌트·invoke 간 Cordis 상태·크래시 격리. V8 VM 등 추가 sandbox는 1차 스코프 밖. session-scoped child 재사용(SI-2) 등은 [ROADMAP.md](ROADMAP.md) §향후 계획.
3. **무상태 세션 (Stateless Session)**: Cordis 세션 상태는 `/invoke` 시작 시 Redis 또는 Postgres에서 Pull, 종료 시 Push. Pod는 무상태 — 로컬 SQLite·영구 in-memory 세션 금지.
4. **runtime_pool 통일**: pool pod `RUNTIME_KIND=dsh`, `source_meta.runtime_pool='agent:dsh'`.
5. **resolve 단일 경로**: pool·gateway는 Postgres 직접 접근 금지. `deploy-api GET /v1/resolve`만 read. **deploy-api는 config 병합하지 않음** — `source`·`user`를 분리 반환(agents-runtime 동일).
6. **L1~L4 Config 병합**: L1(manifest pack YAML+patches) → L2(`source_meta.config`) → L3(`user_meta.config`, user wins) 순 **Deep Merge는 pool materializer**가 Cordis spawn 직전에 수행. L4(K8s Secret/ConfigMap → `process.env`)는 Cordis `!!js` at load time.
7. **Sibling Patch List**: nested include 오버레이 금지. `base.cordis.yml` 대상 sibling patch 목록만.
8. **Fail Loud & Supervisor**: Cordis 구성 오류 시 즉시 종료. spawn wrapper가 stderr·manifest path·checksum을 로깅.
9. **Waterfall `next()` 의무**: observer 리스너도 반드시 `next()` 호출.
10. **TDD**: 테스트 선행. 컴포넌트별 `DESIGN.md` `## Commands`로 검증 가능해야 한다.

---

## 2. 컴포넌트 간 인터페이스 및 흐름

### 2.1 manifest pack (배포 단위)

agents-runtime zip 번들에 대응. **plugin pack만이 아님.**

| 구성 | 필수 | 역할 |
|------|------|------|
| `base.cordis.yml` | O | plugin mount·inject·기본 `config:` |
| `patches/*.yml` | 선택 | sibling patch (환경/tenant) |
| `plugins/*.js` | 선택 | AOT 컴파일된 custom plugin만. harness 내장 plugin은 pool 이미지 참조 |
| harness 코어 | pack 밖 | pool 이미지 + vendor (Loader·세션·LLM adapter) |

### 2.2 config 계층

| 계층 | 저장 위치 | resolve 포함 | Cordis 반영 |
|------|-----------|--------------|-------------|
| L1 | manifest pack | `bundle_uri`(manifest URI) | Loader YAML parse |
| L2 | `source_meta.config` | `source.config` | materializer patch (plugin `id` 키) |
| L3 | `user_meta.config` | `user.config` | L2 위 merge (user wins) |
| L4 | pod env (K8s Secret) | 미포함 | `!!js process.env.*` |

L2/L3 JSONB 규약: 키 = Cordis plugin `id`, 값 = 해당 row `config` fragment.

### 2.3 E2E Invoke 시퀀스

```mermaid
sequenceDiagram
    autonumber
    actor Client as Client
    participant Envoy as Envoy
    participant EA as ext_authz
    participant DA as deploy_api
    participant Pool as dsh_base
    participant Redis as Redis

    Client->>Envoy: POST /v1/agents/invoke JWT
    Envoy->>EA: ext_authz
    EA->>DA: resolve agent version
    DA-->>EA: ResolveResponse source user unmerged
    EA-->>Envoy: x_pod_addr x_resolve
    Envoy->>Pool: invoke payload
    Pool->>DA: resolve if no x_resolve
    DA-->>Pool: source manifest_uri configs user config
    Pool->>Pool: materialize manifest L1 merge L2 L3
    Pool->>Redis: session pull
    Pool->>Pool: child_process spawn Cordis
    Pool-->>Client: SSE
    Pool->>Redis: session push
    Pool->>Pool: terminate child
```

---

## 3. 데이터베이스 스키마 (agents-runtime 호환)

필드명·resolve 형태는 [agents-runtime ARCHITECTURE.md](../../works/agents-runtime/ARCHITECTURE.md)와 맞춘다. DSH 전용 의미만 아래에 명시.

### 3.1 `source_meta`

```sql
CREATE TABLE source_meta (
    id                 BIGSERIAL PRIMARY KEY,
    kind               VARCHAR(16)  NOT NULL DEFAULT 'agent',  -- MVP: 'agent' only
    name               VARCHAR(128) NOT NULL,
    version            VARCHAR(64)  NOT NULL,
    runtime_pool       VARCHAR(128) NOT NULL DEFAULT 'agent:dsh',
    bundle_uri         VARCHAR(512) NOT NULL,   -- manifest pack URI (S3/Garage zip/tar)
    checksum           VARCHAR(128) NOT NULL,
    config             JSONB        NOT NULL DEFAULT '{}',  -- L2
    user_meta_template JSONB        NOT NULL DEFAULT '{}',  -- admin UI template, merge 제외
    retired            BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_source_meta_nv UNIQUE (kind, name, version)
);
```

`entrypoint`·`deploy_mode=image` 등 Python 번들 전용 컬럼은 MVP에서 생략. manifest pack만 등록.

### 3.2 `user_meta`

```sql
CREATE TABLE user_meta (
    id             BIGSERIAL PRIMARY KEY,
    source_meta_id BIGINT       NOT NULL REFERENCES source_meta(id) ON DELETE CASCADE,
    principal_id   VARCHAR(128) NOT NULL,
    config         JSONB        NOT NULL DEFAULT '{}',  -- L3
    secrets_ref    VARCHAR(512),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_user_meta_source_principal UNIQUE (source_meta_id, principal_id)
);
```

### 3.3 `/v1/resolve` 응답 (개요)

deploy-api는 **병합하지 않고** 반환:

```json
{
  "source": { "kind", "name", "version", "runtime_pool", "bundle_uri", "checksum", "config" },
  "user":   { "config", "secrets_ref" }
}
```

L1+L2+L3 합성·Cordis argv 생성은 `dsh-base` materializer 책임.
