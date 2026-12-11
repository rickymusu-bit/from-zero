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

## Anteprime delle milestone

La [preview principale](https://rickymusu-bit.github.io/from-zero/) apre la milestone più recente. Le versioni sono giocabili agli indirizzi [M0](https://rickymusu-bit.github.io/from-zero/milestones/m0/), [M1](https://rickymusu-bit.github.io/from-zero/milestones/m1/), [M2](https://rickymusu-bit.github.io/from-zero/milestones/m2/), [M3](https://rickymusu-bit.github.io/from-zero/milestones/m3/) e [M4](https://rickymusu-bit.github.io/from-zero/milestones/m4/).

Alla chiusura di ogni milestone di `codex/monolite-m0-m1`, parti dal checkout pulito della revisione validata, con le dipendenze del lockfile installate. Per il primo utilizzo crea un worktree separato con `git fetch origin gh-pages` e `git worktree add ../from-zero-pages gh-pages`. Per pubblicare, sostituisci M4 con la milestone appena validata.

```sh
git -C ../from-zero-pages pull --ff-only origin gh-pages
node scripts/commit-preview.mjs M4 ../from-zero-pages
git -C ../from-zero-pages push origin gh-pages
```

GitHub Pages pubblica dalla radice di `gh-pages`. Ogni commit identifica la revisione sorgente. Verifica il completamento di **pages build and deployment** e l’avvio del gioco su `/from-zero/milestones/mN/`.

## Comandi del cantiere

Trascina per orbitare, usa la rotella o il pizzico per lo zoom. Per spostare il centro della vista usa il trascinamento col tasto destro o due dita. **Centra vista** ripristina l’inquadratura.

Tocca una superficie per scegliere il punto di applicazione. L’elenco consente di selezionare anche i pali più piccoli da tastiera o telefono. Il punto chiaro segue l’oggetto. **Spingi per 0,4 s** impegna un lavoratore a portata, con reazione fisica sul suo corpo. In pausa l’ordine resta in attesa. **Un passo** avanza di 1/60 s. Durante l’esecuzione puoi cambiare velocità, mettere in pausa e osservare massa, velocità, peso e spinta. **Ricomincia** ricostruisce il cantiere iniziale.

Il contorno tratteggiato indica la destinazione. La scorta iniziale è di 80 m di corda. I quattro lavoratori possono operare insieme. La valutazione della missione e i salvataggi sono previsti in M5.

[Parametri modificabili del cantiere](src/world/scenario.ts)

### Corde e legature

Apri **Corde e legature**, seleziona un oggetto, tocca un punto della superficie e premi **Aggiungi punto**. Ripeti per l’altra estremità. I punti intermedi diventano rinvii mobili. **Punto superiore** aiuta a selezionare la superficie da tastiera o touch. Puoi regolare il lasco prima di legare. Scegli un **Addetto al cordame** e premi **Assegna legatura**. L’operaio deve raggiungere e lavorare ogni nodo. Il collegamento entra in funzione al termine, se i pezzi sono fermi e il percorso è libero.

Per legare due pali scegli **Legatura tra pali** e indica due sezioni vicine a contatto. La legatura consuma due avvolgimenti e può ruotare o cedere sotto carico. Il pannello mostra la forza in N. Selezionando un palo con **Mostra forze** attivo puoi leggere sforzo assiale, momento flettente e utilizzo della sezione centrale.

**Slega** recupera lo spezzone. **Taglia a metà** ne restituisce due. **Giunta spezzoni** unisce i due più lunghi, impegna 0,36 m nella sovrapposizione e riduce la resistenza al nodo. Il contatore indica i metri liberi. Un palo spezzato lascia due frammenti dinamici selezionabili.

[Catalogo dei materiali](src/science/materials.ts) · [Misure e limiti di M2](docs/milestones.md#m2--materiali-e-connessioni)

### Lavori di terra

Apri **Lavori di terra**, scegli un lavoratore e tocca un punto del suolo oppure inserisci X e Z. Il cerchio indica la zona scelta. **Scava** carica fino a 18 kg sul lavoratore. Per trasferirli scegli **Cammina al punto**, indica una destinazione libera e assegna l’ordine. Arrivato sul posto, scegli **Deposita** e indica un punto a portata di mano. **Livella** sposta terra fra colonne vicine e **Compatta** ne riduce il volume a massa costante.

**Assegna lavoro** prepara l’azione anche in pausa. Il terreno si aggiorna ogni 0,1 s simulati, equivalenti a sei passi singoli. **Interrompi** conserva il carico e il lavoro già svolto. Il pannello mostra quota, portanza, pressione d’appoggio e terra trasportata. Un palo adagiato in una trincea può trattenere una corda finché le sponde reggono il tiro.

[Modello del terreno](src/science/soil.ts) · [Misure e limiti di M3](docs/milestones.md#m3--terreno-vivo)

### Squadra

Apri **Squadra** o tocca un operaio nel mondo. Scegli un compito e un punto sulla superficie. **Punto vicino all’operaio** aiuta a trovare una faccia esposta anche sui pali lunghi. Per spingere scegli anche l’inclinazione, da −90° verso il basso a +90° verso l’alto. **Assegna compito** sostituisce il suo ordine al passo successivo. Gli altri proseguono. **Ferma operaio** libera la presa e consente il recupero. Il pannello mostra forza, potenza, lavoro e fatica individuali.

Per trasportare un palo in squadra, assegna **Trasporta il palo** a due operai a portata, scegliendo per ciascuno la presa e una destinazione libera. Per tirare, scegli un nuovo spezzone oppure l’ultimo capo di una corda scarica già installata. La posizione del lavoratore e gli eventuali rinvii determinano la direzione del tiro. La presa si perde se manca l’appoggio o se il carico supera la capacità disponibile.
