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

## Comandi di gioco

Nel villaggio, usa WASD o le frecce e premi E vicino a una postazione per interagire. Su touchscreen usa il pad e il pulsante di interazione. Nel laboratorio, trascina la vista per orbitare o usa i pulsanti della camera. Scegli un componente e un ancoraggio, poi usa **Posa e aggancia**. **Anteprima** consente di verificare la posizione prima dell’aggancio. Nel banco, R ruota, Invio posa e Ctrl/Cmd-Z annulla.

Le costruzioni e le tecnologie si salvano in IndexedDB nel browser in uso. Il supporto WebGL 2 e WASM è necessario. Per il browser su smartphone è consigliato l’orientamento orizzontale.

[Modelli fisici](docs/physics-models.md) · [Verifiche e limiti](docs/milestones.md)
