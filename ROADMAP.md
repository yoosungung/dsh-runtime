# ROADMAP.md

본 로드맵은 `dsh-runtime` 멀티테넌트 Cordis 플랫폼 구축을 위한 마일스톤 및 세부 체크리스트를 정의한다. 설계 정본은 [ARCHITECTURE.md](ARCHITECTURE.md).

**합의된 설계 방향**: AOT 컴파일 · invoke마다 child spawn(SI-1) · Redis/Postgres 무상태 세션 · deploy-api는 config **미병합**(pool materializer가 L1→L2→L3 merge) · Postgres 스키마는 agents-runtime 필드명 호환.

## 마일스톤 요약
- [x] **M0: 문서 및 스캐폴드** (선행)
- [x] **M1: Cordis 로컬 런타임 코어**
- [x] **M2: Manifest Pack & Resolve API**
- [x] **M3: dsh-base Pool Worker (Materializer + Redis 세션 연동)**
- [x] **M4: Control Plane Gateway (Auth + ext-authz + Envoy)**
- [x] **M5: Admin Backend (BFF + Dry-run Validator + AOT 컴파일러)**
- [x] **M6: K8s 배포 및 개발 오버레이 (Kustomize + Garage)**
- [x] **M7: MVP 안정성 확보 (Supervisor + Waterfall Lint + Diagnostics)**

---

## 세부 마일스톤 계획

### M0 — 문서 및 스캐폴드
- [x] `ARCHITECTURE.md` 작성 (아키텍처 10대 계약, ERD, 시퀀스 정의 완료)
- [x] `ROADMAP.md` 작성 (본 파일)
- [x] `README.md` 작성 (Quickstart 및 기본 가이드)
- [x] pnpm monorepo 구조 구축
- **완료 기준**: `pnpm test` 실행 시 오류 없이 테스트 결과가 리포트되는 상태.

### M1 — Cordis 로컬 런타임 코어
- [x] `@deepseek-ai/cordis@4.0.1` + loader/include plugin pin
- [x] `configs/cordis.yml` + `vendor/cordis/bin.js`
- [x] `plugins/hello/` — apply/dispose, `!!js` env fallback 테스트
- **완료**: `pnpm cordis:local` (configs 디렉터리에서 실행)

### M2 — Manifest Pack & Resolve API
- [x] `backend/migrations/0001_init.sql`
- [x] manifest pack 규격 — [ARCHITECTURE.md §2.1](ARCHITECTURE.md)
- [x] `services/deploy-api` `/v1/resolve` — source/user 분리 반환
- **완료**: `services/deploy-api/src/app.spec.ts`

### M3 — dsh-base Pool Worker
- [x] `runtimes/dsh-base` `/invoke` + deploy-api resolve
- [x] materializer L1→L2→L3 merge + LRU cache (`@dsh/common`)
- [x] MemorySessionStore + RedisSessionStore (REDIS_URL)
- [x] SI-1 child spawn via `scripts/invoke-runner.mjs`
- **완료**: `runtimes/dsh-base/src/app.spec.ts`

### M4 — Control Plane Gateway
- [x] `services/auth` — `/login`, `/verify`, JWT `access[]`
- [x] `services/ext-authz` — `x-pod-addr`, `x-resolve` 주입
- [x] `deploy/envoy/envoy.yaml` — ext_authz HTTP 필터 샘플
- [ ] K8s NetworkPolicy — MVP 매니페스트 후속 (overlay patch)

### M5 — Admin Backend
- [x] `backend/` — `POST /api/admin/agents`
- [x] AOT — `@dsh/common` `compilePluginSources` (esbuild)
- [x] dry-load — `validatePatchList`, `validateSiblingPatches`
- **완료**: `backend/src/app.spec.ts`

### M6 — K8s 배포 및 개발 오버레이
- [x] `deploy/k8s` — base + overlays/dev, namespace `dsh-runtime`
- [x] Postgres, Redis 매니페스트
- [x] `deploy/DESIGN.md`, `deploy/SETUP.md`, `Makefile`, `scripts/e2e-local.sh`
- [ ] Garage S3 — overlay 후속 (manifest store; 로컬은 `packs/` file URI)

### M7 — MVP 안정성 확보
- [x] `CordisSupervisor` — stderr/stdout 캡처 (`packages/common`)
- [x] `tools/waterfall-lint` + `pnpm waterfall-lint`
- [x] dev HMR — `pnpm cordis:local` (prod K8s 비활성)

---

## 향후 계획 (MVP 이후 후보)

(MVP 이후 SI-2~SI-4, Garage, NetworkPolicy, frontend SPA — 기존 표 유지)

### Cordis 실행 격리 전략

| 후보 | 개요 | 기대 효과 | 리스크 |
|------|------|-----------|--------|
| **SI-1: invoke마다 child spawn** (MVP 기본) | 매 `/invoke`마다 새 Node child → Cordis 기동 → 종료 | tenant/invoke 간 상태·크래시 격리 최대 | Cordis 부팅 지연·CPU churn |
| **SI-2: session-scoped child 재사용** | 동일 `(agent, version, session_id, principal)` 연속 invoke는 **같은 child** 유지 | multi-turn cold start 감소 | dispose·메모리 누수 — idle TTL 필요 |
| **SI-3: warm child pool** | idle queue에서 child 할당 | 피크 지연 감소 | pool 크기·reset 신뢰성 |
| **SI-4: pool 프로세스 내 Cordis 재사용** | Context만 재생성 | 지연 최소 | 멀티테넌트 상태 섞임 |

**권장 검토 순서**: MVP(SI-1) → SI-2 → SI-3.
