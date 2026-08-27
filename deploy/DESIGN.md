# deploy

Kustomize 매니페스트(`k8s/`) 및 배포 런북. 네임스페이스 `dsh-runtime`.

## 레이아웃

```
deploy/k8s/
  base/           # Postgres, Redis, auth, deploy-api, ext-authz, backend, agent-pool-dsh
  overlays/dev/   # Ingress dsh.k8s-test
envoy/envoy.yaml  # ext_authz HTTP 필터 (로컬/클러스터 공용 샘플)
```

## Commands

```bash
# dev overlay 적용 (클러스터 필요)
make k8s-apply-dev

# 로컬 E2E (서비스 in-process)
./scripts/e2e-local.sh

# DB 마이그레이션 (Postgres 접근 가능 시)
psql "$DATABASE_URL" -f backend/migrations/0001_init.sql
```
