# DeepSeek Harness(DSH) 기반의 Cloud-Native 아키텍처 구현 전략: CLI-Cordis-K8s 통합 구성

## 1. 서론: AI 에이전트 인프라의 전략적 현대화

AI 에이전트 인프라는 단순한 스크립트 실행 환경을 넘어, 비즈니스 로직과 기술 스택이 고도로 결합된 복잡한 시스템으로 진화하고 있습니다. 기존의 모놀리식(Monolithic) 에이전트 구조는 확장성과 유지보수 측면에서 한계에 직면해 있으며, 이를 타개하기 위해 리눅스 시스템과 유사한 모듈형 런타임 구조로의 전환이 필수적입니다.

DeepSeek Harness(DSH)는 AI 모델, 도구(Tools), 세션 등을 플러그인 형태로 구성(Compose)할 수 있는 유연한 아키텍처를 제공합니다. 이 시스템의 핵심 엔진인 Cordis 프레임워크는 선언적 명세를 통해 에이전트의 기능을 동적으로 로드하고 관리합니다. 본 보고서에서는 Cordis의 내부 메커니즘을 분석하고, 이를 Kubernetes(K8s) 오케스트레이션과 통합하여 비즈니스 가치를 극대화하는 전략적 구현 방안을 제시합니다.

## 2. 구조적 타당성 분석: Linux 아날로지를 통한 DSH 런타임 이해

DSH의 설계 철학은 현대 운영체제의 구조와 궤를 같이합니다. 특히 `shell -> (program + lib)` 아날로지는 DSH 환경에서 `UI -> (cordis.yml + plugin)`으로 완벽하게 치환됩니다.


| Linux OS 계층        | DSH / Cordis 아키텍처 대응    | 기술적 아날로그 및 역할                                           |
| ------------------ | ----------------------- | ------------------------------------------------------- |
| Linux Shell        | DSH CLI / Web UI        | 명령 전달 계층. 시스템 상태 제어 및 인터페이스 제공                          |
| Linux Program      | `cordis.yml`              | 애플리케이션 구성을 정의하는 선언적 명세 (Application Manifest)           |
| Standard Libraries | DSH Plugins             | Service 및 Event를 제공하는 기능 단위. (Shared Objects와 유사)       |
| Linux Kernel / OS  | DSH Runtime on K8s Pods | 자원 할당 및 격리된 실행 환경. Context Isolation은 K8s Namespace와 대응 |


Cordis의 `Loader` 플러그인이 `cordis.yml`을 읽고 자식 플러그인을 마운트하는 과정은 리눅스의 동적 라이브러리 로딩 메커니즘과 유사합니다. 아키텍트 관점에서 주목할 점은 Context Isolation과 Service Injection입니다. 이는 K8s의 Namespace를 통한 자원 격리나 Sidecar 패턴을 통한 기능 주입과 기술적 정합성을 가집니다. 플러그인이 언로드될 때 관련 서비스가 자동으로 제거되는 Disposable/Disposer 패턴은 Cloud-Native의 핵심인 자가 치유(Self-healing) 특성을 시스템 내부에서 구현합니다.

## 3. 가치 제안: 플러그인 기반 분산 런타임의 이점 (So What?)

이 아키텍처가 조직에 제공하는 실질적인 경쟁력은 단순한 '모듈화' 이상의 가치를 포함합니다.

- 유연성 및 Hot Module Replacement (HMR): `inject` 시스템과 `Service` 추상화를 통해 LLM 어댑터나 도구를 코드 수정 없이 `cordis.yml` 패치만으로 런타임 중에 교체할 수 있습니다. HMR 기능을 활용하면 서비스 중단 없이 비즈니스 로직을 실시간으로 업데이트할 수 있습니다.
- 협업형 멀티 에이전트 시스템 (AgentTeams): `@nanmicoder/dsh-agent-teams` 플러그인을 도입하면, 단일 에이전트를 넘어선 Captain-led delegation 구조를 확립할 수 있습니다. 이는 복잡한 목표를 Dependency-aware tasks로 분할하여 관리하며, 자동 재사용 및 안전한 태스크 인계(Safe Takeover) 기능을 통해 비즈니스 워크플로우의 가동률을 극대화합니다.
- Cloud-Native 및 엣지 최적화: K8s Pod 상에서 실행되는 DSH는 특히 k3s와 같은 경량 배포판과 결합할 때 강력한 시너지를 냅니다. 100MB 미만의 바이너리와 SQLite 기반의 데이터스토어를 사용하는 k3s는 자원이 제한된 엣지 컴퓨팅 환경에서 전체 AI 에이전트 스택을 구동하기 위한 최적의 전략적 선택입니다.



## 4. 기술적 구현 계획 (Roadmap)

Phase 1: Core Runtime 구축

기본 환경은 `node --import tsx ../../vendor/cordis/bin.js` 명령을 통해 구동됩니다. 루트 `Context가` 생성되면 `Loader` 플러그인이 즉시 초기화되어 설정 파일을 읽을 준비를 마칩니다.

Phase 2: 플러그인 및 서비스 개발

`apply(ctx)` 함수를 통해 플러그인을 등록합니다. 공유 기능은 `Service` 서브클래싱으로 구현하며, 소비자(Consumer) 플러그인에서는 inject 필드를 사용하여 의존성을 명시합니다. 이때 플러그인 언로드 시 자원이 깨끗하게 회수되도록 `ctx.on('dispose', ...)`와 같은 Disposer 패턴을 엄격히 준수해야 합니다.

Phase 3: 선언적 구성 및 패칭 전략

`base.cordis.yml`과 실행 환경별 오버레이(Web/TUI)를 분리하는 'Patch List' 전략을 적용합니다.

- 주의 사항: Cordis의 메커니즘상 Include 패치는 Include 경계를 절대 넘을 수 없습니다. 따라서 오버레이를 중첩된 include로 구성하면 하위 base의 row에 접근하지 못합니다. 반드시 Sibling Patch List 전략(동일 계층에서 패치 목록 적용)을 사용하여 모든 패치가 base row에 도달할 수 있도록 설계해야 합니다.
- 구성 기법: `!!js` 태그를 활용하여 `!!js process.env.K8S_SECRET`과 같이 K8s의 ConfigMap이나 Secret을 런타임에 동적으로 바인딩합니다.

Phase 4: K8s 오케스트레이션 통합

Docker 컨테이너 내에서 런타임을 패키징하고, K8s의 자원 관리 및 오토스케일링 기능을 활용합니다. 각 에이전트 인스턴스는 독립적인 Pod로 관리되며, 서비스 간 통신은 Cordis의 이벤트를 K8s의 서비스 메시와 연계하여 확장합니다.

## 5. 결론 및 향후 과제

DSH 기반의 Cloud-Native 아키텍처는 AI 인프라의 운영 효율성을 혁신적으로 개선합니다. 그러나 안정적인 시스템 운영을 위해 다음의 기술적 제약 사항을 반드시 관리해야 합니다.

- Waterfall 이벤트 제어의 규율: `waterfall` 모드에서 특정 리스너가 `next()`를 호출하지 않고 반환(Veto)하면 하위 모든 워크플로우가 차단됩니다. 특히 로깅이나 관찰 목적의 리스너가 `next()` 호출을 누락하여 시스템 동작을 'Silent Swallowing' 하는 현상이 발생하지 않도록 엄격한 코드 가이드라인을 적용해야 합니다.
- Fail Loud 특성 및 진단 전략: Cordis는 구성 오류 시 프로세스를 즉시 종료하는 'Fail Loud' 방식을 취합니다. 특히 **모듈 해석 오류(오타 등)**는 부팅 초기 로거 서비스가 시작되기 전에 발생하여 에러 메시지가 유실될 수 있습니다. 초기 도입 시 철저한 맞춤법 검사와 초기화 로그 가시성 확보가 필수적입니다.

이 구현 전략은 DSH를 단순한 도구가 아닌, 비즈니스 가치를 지속적으로 창출하고 기술 부채를 최소화하는 견고한 인프라로 정의하는 초석이 될 것입니다.