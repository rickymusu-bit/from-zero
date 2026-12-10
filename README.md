# From Zero

Sandbox ingegneristico 3D per browser. Si entra direttamente nel cantiere del monolite. Il problema è erigere una pietra di 1.000 kg con risorse finite.

## Avvio

Richiede Node 24, npm e un browser con WebGL 2 e WebAssembly.

```sh
npm ci
npm run dev
```

Per servire la build statica usare `npm run build` e `npm run preview`. Il WASM viene distribuito insieme ai file del gioco.

## Verifiche

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:physics
npm run test:e2e
```

Per usare Chromium di sistema impostare `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium`. La CI esegue le stesse suite su push e pull request.

[Piano operativo](docs/prototype-plan.md) · [Modelli e unità](docs/physics-models.md) · [Rapporto delle verifiche](docs/milestones.md)
