# from-zero

From Zero è un prototipo 3D per browser in cui il giocatore usa la meccanica per ricostruire un villaggio.

## Avvio

Richiede Node 24, npm e un browser con WebGL 2.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

## Verifiche

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run build
npm run test:physics
npm run test:e2e
```

Per usare Chromium di sistema, impostare `PLAYWRIGHT_CHROMIUM_EXECUTABLE` al percorso del binario. Il server dei test serve la build anche sotto `/from-zero/`.

[Piano del prototipo](docs/prototype-plan.md)
