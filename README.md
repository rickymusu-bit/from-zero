# From Zero · La casa comune

Sandbox ingegneristico nell’Italia centrale dell’VIII secolo a.C. Il primo problema è costruire un riparo per due famiglie e verificarlo sotto pioggia, vento e durante la vita domestica. La prima tappa rende provabile il catalogo sul pianoro.

[Apri la preview C1](https://rickymusu-bit.github.io/from-zero/milestones/c1/)

## Prova il cantiere

Scegli un materiale, indica una posizione sul terreno e regola l’orientamento. La sagoma e la stima di manodopera cambiano prima della conferma. In **Strumenti** scegli la pala per delimitare lo scavo con due tocchi o un trascinamento, oppure la corda per indicare un punto sul legno. **Aggiungi al piano** registra la proposta. **Piano** elenca le voci e permette di rimuovere l’ultima. Il piano dura per la sessione corrente. Esecuzione dei lavori, casa finita e verifiche di abitabilità fanno parte delle tappe successive.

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

## Pubblicazione

Il branch di lavoro è `codex/monolite-m0-m1`. Le preview della casa usano gli identificativi C1, C2 e successivi. La radice di GitHub Pages apre la più recente. I percorsi storici del laboratorio M0–M4 restano consultabili, per esempio [M4](https://rickymusu-bit.github.io/from-zero/milestones/m4/).

Dopo aver validato e committato i sorgenti, usare il worktree separato del branch Pages.

```sh
git -C ../from-zero-pages pull --ff-only origin gh-pages
node scripts/commit-preview.mjs C1 ../from-zero-pages
git -C ../from-zero-pages push origin gh-pages
```

Verificare il completamento del deploy, poi aprire il catalogo sia dalla radice sia dal percorso dedicato.
