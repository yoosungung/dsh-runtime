# dsh-runtime

DeepSeek Harness(DSH) 및 Cordis 프레임워크 기반의 클라우드 네이티브 멀티테넌트 AI 에이전트 런타임 플랫폼입니다. 

기존 Python 기반의 `agents-runtime` 플랫폼 패턴(인증, 리졸브, ext-authz 관문 패턴, Envoy 등)을 Node.js 및 Cordis 스택으로 재구현하여 선언적 구성 및 유연한 플러그인 생태계를 제공합니다.

---

## 1. 문서 레이아웃 (Documentation Layout)

이 저장소의 아키텍처 및 작업 프로세스 규칙을 준수하기 위해 아래 문서들을 먼저 참고하십시오.

*   [**`AGENTS.md`**](AGENTS.md): 본 저장소에서 작업을 수행하는 방법, 현황, AI 에이전트 개발 규칙 정보가 명시되어 있습니다.
*   [**`ARCHITECTURE.md`**](ARCHITECTURE.md): 10대 계약, manifest pack·config 4계층, agents-runtime 호환 DB 스키마, Invoke 시퀀스.
*   [**`ROADMAP.md`**](ROADMAP.md): 전체 마일스톤 계획 및 세부 체크리스트가 명시되어 있습니다.

---

## 2. 기술 스택 (Tech Stack)

*   **Runtime Core**: Node.js v20+, [Cordis Framework](https://cordis.js.org/)
*   **Package Manager**: `pnpm` monorepo
*   **Language**: TypeScript
*   **Database & Cache**: PostgreSQL (Metadata), Redis (Session State)
*   **Infrastructure**: Kubernetes (Kustomize), Envoy (Gateway), Garage (Object Store / Manifest)
*   **Test Runner**: Vitest

---

## 3. 로컬 개발 환경 구축 (Quickstart)

### 3.1 사전 요구사항
로컬 환경에 다음 도구들이 설치되어 있어야 합니다.
*   Node.js (v20 이상 권장)
*   pnpm (v8 이상 권장)

### 3.2 저장소 설정 및 빌드
```bash
# 의존성 패키지 설치
pnpm install

# 전체 패키지 빌드
pnpm build
```

### 3.3 테스트 실행
```bash
pnpm test
pnpm waterfall-lint
./scripts/e2e-local.sh
```

### 3.4 Cordis 로컬 기동 (M1)
```bash
pnpm cordis:local   # configs/cordis.yml + hello plugin
```
