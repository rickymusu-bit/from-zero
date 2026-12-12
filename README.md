# From Zero · Sandbox fisica

**[Apri la sandbox 3D su GitHub Pages · S8](https://rickymusu-bit.github.io/from-zero/milestones/s8/)**

Anteprime precedenti della sandbox · [S0](https://rickymusu-bit.github.io/from-zero/milestones/s0/) · [S1](https://rickymusu-bit.github.io/from-zero/milestones/s1/) · [S2](https://rickymusu-bit.github.io/from-zero/milestones/s2/) · [S3](https://rickymusu-bit.github.io/from-zero/milestones/s3/) · [S4](https://rickymusu-bit.github.io/from-zero/milestones/s4/) · [S5](https://rickymusu-bit.github.io/from-zero/milestones/s5/) · [S6](https://rickymusu-bit.github.io/from-zero/milestones/s6/) · [S7](https://rickymusu-bit.github.io/from-zero/milestones/s7/)

Prototipo 3D a scala metrica. Il branch `prototype/physics-sandbox` segue il [piano S0–S4](docs/physics-sandbox-plan.md). La vista iniziale apre un piano d’appoggio fisso a quota zero. Trascina sullo spazio libero per orbitare, usa la rotella o due dita per lo zoom, il tasto destro o due dita per spostare il centro. **Passo singolo** avanza di 1/60 s. **Ripristina** torna alla configurazione di costruzione.

In **Solidi** scegli **Legno** e **Parallelepipedo**, poi tocca il terreno. Appare subito un pezzo di legno opaco. Tocca il pezzo per selezionarlo. Trascinalo per spostarlo sul piano orizzontale. Il trascinamento iniziato sul terreno libero ruota la vista.

Nella barra sotto la vista 3D trovi **Sposta**, **Ruota**, **Dimensioni**, **Collega**, **Duplica** ed **Elimina**. Seleziona uno dei primi tre strumenti e trascina nella vista. La camera si blocca automaticamente. Il pulsante con il lucchetto permette anche di bloccare o sbloccare la vista a mano. Le guide colorate mostrano gli assi X, Y e Z del mondo. In **Dimensioni** seguono l’orientamento del pezzo.

- **Sposta**. Un dito muove il pezzo lateralmente e in altezza. Due dita trascinate insieme avanti o indietro regolano la profondità. I tasti **X**, **Y** e **Z** limitano il movimento a un asse del mondo.
- **Ruota**. Trascina un dito per inclinare e girare il pezzo. Torci due dita per ruotarlo attorno alla direzione di vista. Puoi anche scegliere un asse.
- **Dimensioni**. Allarga o avvicina due dita, oppure trascina un angolo della cornice per cambiare scala. Per modificare una sola dimensione del parallelepipedo, scegli **X**, **Y** o **Z** e trascina. Per cilindri e dischi puoi scegliere diametro o altezza/spessore. Una sfera conserva il suo diametro uniforme.

Il rilascio conferma il gesto. Con un asse selezionato, un trascinamento a destra o in alto aumenta il valore. **Duplica** crea e seleziona una copia libera accanto al pezzo. **Elimina** rimuove il pezzo selezionato. In **Progetto** trovi **Annulla** e **Ripeti**. Per impostare valori esatti apri **Strumenti → Solidi → Editor numerico e maniglie**.

Con **Collega**, scegli il tipo di giunto e tocca la faccia del secondo pezzo. Le opzioni del collegamento compaiono nella stessa barra. Unione rigida e cerniera accostano il primo pezzo alla faccia scelta. La corda lega le due superfici rivolte l’una verso l’altra e conserva le posizioni dei pezzi. Il pannello **Giunti** consente anche di scegliere liberamente entrambi gli attacchi, l’asse della cerniera, il lasco e il diametro della corda.

**Editor numerico e maniglie** contiene pose assolute, snap, duplicazione e cancellazione. **Misure** contiene metro, goniometro e cronometro. Il pulsante **Strumenti** richiude il pannello per liberare la vista sul telefono.

Per costruire una rampa, crea un parallelepipedo in legno o roccia, ridimensionalo e inclinalo fino a farlo poggiare sul piano. Il piano d’appoggio ha attrito, resta a quota zero e prosegue fino all’orizzonte visibile.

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
