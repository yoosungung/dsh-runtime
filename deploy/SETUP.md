# dsh-runtime 배포 SETUP

## 사전 요구

- Node.js 20+, pnpm 8+
- (K8s 배포 시) kubectl, kustomize, 로컬 클러스터(k3d/minikube)

## 로컬 개발 (K8s 없이)

```bash
pnpm install
pnpm build
pnpm test
./scripts/e2e-local.sh
```

## K8s dev overlay

```bash
make k8s-apply-dev
# /etc/hosts: 127.0.0.1 dsh.k8s-test  (Ingress LB IP에 맞게 조정)
```

## 환경 변수

| 서비스 | 변수 | 기본 |
|--------|------|------|
| auth | JWT_SECRET | dev-jwt-secret |
| deploy-api | PORT | 8002 |
| dsh-base | DEPLOY_API_URL | http://127.0.0.1:8002 |
| dsh-base | REDIS_URL | (미설정 시 in-memory 세션) |

## dev-only HMR

로컬 Cordis 개발: `cd configs && pnpm cordis:local`. K8s prod overlay에서는 HMR 비활성.
