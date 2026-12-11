# From Zero · Sandbox fisica

**[Apri la sandbox 3D su GitHub Pages · S5](https://rickymusu-bit.github.io/from-zero/milestones/s5/)**

Anteprime precedenti della sandbox · [S0](https://rickymusu-bit.github.io/from-zero/milestones/s0/) · [S1](https://rickymusu-bit.github.io/from-zero/milestones/s1/) · [S2](https://rickymusu-bit.github.io/from-zero/milestones/s2/) · [S3](https://rickymusu-bit.github.io/from-zero/milestones/s3/) · [S4](https://rickymusu-bit.github.io/from-zero/milestones/s4/)

Prototipo 3D a scala metrica. Il branch `prototype/physics-sandbox` segue il [piano S0–S4](docs/physics-sandbox-plan.md). La vista iniziale apre il terreno vuoto. Trascina sullo spazio libero per orbitare, usa la rotella o due dita per lo zoom, il tasto destro o due dita per spostare il centro. **Passo singolo** avanza di 1/60 s. **Ripristina** torna alla configurazione di costruzione.

In **Solidi** scegli **Legno** e **Parallelepipedo**, poi tocca il terreno. Appare subito un pezzo di legno opaco. Tocca il pezzo per selezionarlo. Trascinalo per spostarlo sul piano orizzontale. Il trascinamento iniziato sul terreno libero ruota la vista.

Vicino al pezzo trovi **Dimensioni**, **Sposta**, **Ruota** e **Collega**. In **Dimensioni** scrivi le misure in metri. Per un movimento preciso scegli un asse e inserisci la distanza con segno o l’angolo in gradi. Ad esempio, con **Sposta**, asse **Y**, distanza **3**, sollevi il pezzo di tre metri. Premi **Simula** per lasciarlo cadere. La quota del centro è visibile durante la prova. Per creare un altro pezzo usa **Nuovo pezzo** o scegli un altro materiale o forma.

Con **Collega**, scegli il tipo di giunto e tocca la faccia del secondo pezzo. Unione rigida e cerniera accostano il primo pezzo alla faccia scelta. La corda lega le due superfici rivolte l’una verso l’altra e conserva le posizioni dei pezzi. Il pannello **Giunti** consente anche di scegliere liberamente entrambi gli attacchi, l’asse della cerniera, il lasco e il diametro della corda.

**Editor numerico e maniglie** contiene pose assolute, snap, duplicazione e cancellazione. **Misure** contiene metro, goniometro e cronometro. Il pulsante **Strumenti** richiude il pannello per liberare la vista sul telefono.

In **Terreno** scegli il suolo e un’area circolare con raggio e profondità. Lo scavo alimenta il deposito virtuale; il riporto ne utilizza i chilogrammi disponibili. La quota e la massa del deposito sono visibili sotto i comandi.

In **Forza** scegli il pezzo e il punto di applicazione, indica la direzione nel mondo e l’intensità in newton. Usa **Applica forza** e **Interrompi forza** durante la prova, anche per preparare un passo singolo in pausa. **Misure del solver** mostra pose e velocità. Il goniometro in **Misure** usa tre punti: il secondo è il vertice.

**Progetto** conserva un salvataggio locale e permette di annullare o ripetere le modifiche. **Costruisci** durante una prova permette di scegliere fra ripristino iniziale e adozione delle pose attuali come nuovo progetto da fermo. Per traslare più pezzi insieme, includili nella selezione multipla del progetto. Le maniglie 3D agiscono sulla sagoma di anteprima; **Posa** o **Applica** confermano la modifica.

Le regressioni sono disponibili aggiungendo `?laboratorio=casa`, `?laboratorio=monolite` o `?diagnostica=1` all’URL locale. [Inventario del riuso](docs/sandbox-audit.md) · [Anteprima storica C1](https://rickymusu-bit.github.io/from-zero/milestones/c1/)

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

[Piano operativo](docs/physics-sandbox-plan.md) · [Modelli e unità](docs/physics-models.md) · [Rapporto delle verifiche](docs/milestones.md)

## Pubblicazione

Dopo la verifica e il commit dei sorgenti, aggiornare il worktree separato di gh-pages. Per esempio, per S1:

```sh
git -C ../from-zero-pages pull --ff-only origin gh-pages
node scripts/commit-preview.mjs S1 ../from-zero-pages
git -C ../from-zero-pages push origin gh-pages
```

Per le milestone S lo script crea una cartella dedicata `milestones/sN/`. Verificare che il documento pubblico e il WASM corrispondano alla build prima di annunciare la preview.
