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

## Comandi del cantiere M1

Trascina per orbitare, usa la rotella o il pizzico per lo zoom. Per spostare il centro della vista usa il trascinamento col tasto destro o due dita. **Centra vista** ripristina l’inquadratura.

Tocca una superficie per scegliere il punto di applicazione. L’elenco consente di selezionare anche i pali più piccoli da tastiera o telefono. Il punto chiaro segue l’oggetto. **Spingi per 0,4 s** impegna un lavoratore a portata, con reazione fisica sul suo corpo. In pausa l’ordine resta in attesa. **Un passo** avanza di 1/60 s. Durante l’esecuzione puoi cambiare velocità, mettere in pausa e osservare massa, velocità, peso e spinta. **Ricomincia** ricostruisce il cantiere iniziale.

Il contorno tratteggiato indica la destinazione. Gli 80 m di corda sono scorta per M2. Il terreno di M1 è rigido e la manodopera permette la sola spinta locale. Il completamento della missione, i compiti di squadra e i salvataggi appartengono alle tappe successive.

[Parametri modificabili del cantiere](src/world/scenario.ts)
