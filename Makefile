.PHONY: build test k8s-apply-dev waterfall-lint cordis-local

build:
	pnpm build

test:
	pnpm test

k8s-apply-dev:
	kubectl apply -k deploy/k8s/overlays/dev

waterfall-lint:
	node tools/waterfall-lint/index.mjs .

cordis-local:
	cd configs && node --import tsx ../vendor/cordis/bin.js
