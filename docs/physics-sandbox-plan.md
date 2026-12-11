# From Zero — Prototipo della sandbox fisica

## 1. Direzione del progetto

Il prossimo prototipo è una sandbox tridimensionale che combina la libertà di costruzione di Minecraft con gli strumenti di modellazione essenziali di un CAD. Il giocatore crea oggetti di materiali diversi, ne modifica le dimensioni, li dispone e li collega in un ambiente fisicamente interattivo. Può quindi osservare come si comportano sotto gravità, contatti e carichi.

Non sviluppare un'altra missione, un laboratorio a esercizi, un villaggio o una casa da completare. La ricostruzione della civiltà sarà una fase successiva: le missioni dovranno usare le stesse primitive della sandbox, senza motori o regole fisiche specifici per scenario.

Questa specifica prevale sui precedenti piani del monolite e della casa comune per il nuovo branch. Conservare quei piani, i sorgenti recuperabili e le relative verifiche come patrimonio tecnico e regressione. Il prototipo non richiede realismo industriale: deve però distinguere ciò che il solver simula da ciò che il gioco approssima.

## 2. Base tecnica e riuso obbligatorio

Branch di partenza: `codex/monolite-m0-m1`. Branch del nuovo prototipo: `prototype/physics-sandbox`. La base documentata usa Node 24, TypeScript strict, Vite, Babylon.js 9.39.0, Physics V2 e Havok WASM 1.3.14; mantenere lo stack e il lockfile salvo necessità dimostrata.

Prima di modificare il codice:
- leggere AGENTS.md, README.md, docs/physics-models.md, docs/milestones.md e il precedente docs/prototype-plan.md; verificare i sorgenti effettivi e le istruzioni nelle sottocartelle;
- eseguire i test di baseline e compilare un inventario dei componenti con percorso, responsabilità, scelta (riuso diretto, generalizzazione, isolamento o sostituzione) e motivazione;
- rendere questa specifica il piano attivo nelle istruzioni del branch, preservando le convenzioni tecniche valide e la cronologia.

Privilegiare il riuso dei seguenti componenti, già descritti e in parte verificati nelle milestone M0–M4:
- inizializzazione Babylon/Havok, adapter fisico, clock a passo fisso, pausa, reset, risveglio dei corpi, gestione delle risorse e build WASM statica;
- picking, camera orbitale, input mouse/touch, anteprima e orientamento degli oggetti del catalogo C1;
- catalogo SI (`src/science/materials.ts`), formule di massa e inerzia, collisioni, attrito e misurazione delle reazioni (`physics/reaction.ts`, percorso completo da verificare);
- modello dei pali a sezioni rigide con cedimento, modello delle corde a sola trazione con lasco e punti locali, dove compatibili con le nuove regole;
- terreno M3: colonne/griglia, scavo, deposito, portanza, frana, aggiornamento sincronizzato di mesh e collider per porzioni;
- salvataggi, test unitari, banchi fisici e suite Playwright, se applicabili.

Separare il core riutilizzabile dalla logica di missione, dai lavoratori e dal piano di lavoro C1. Non riscrivere modelli funzionanti per il solo cambio di direzione. Non mantenere nella UI della sandbox vincoli di scenario, inventario, manodopera o progressione. Non eliminare i test storici per far passare la nuova implementazione: isolare eventuali fixture obsolete e spiegare le incompatibilità.

## 3. Mondo e materiali

Un unico mondo fisico iniziale di circa 24 × 24 m, a scala metrica, con superficie piana, un rialzo e una zona in pendenza. Camera libera orbitale con pan e zoom. Gravità terrestre (9,81 m/s²) e illuminazione diurna. La gravità è indipendente dall'atmosfera: scegliere il vuoto non significa eliminare la gravità.

Due ambienti atmosferici selezionabili in costruzione e salvati nel progetto:
- **Aria:** atmosfera terrestre immobile, densità di riferimento 1,225 kg/m³. Implementare una resistenza aerodinamica traslazionale semplificata F = −½ ρ C_D A |v| v, con area proiettata nella direzione del moto derivata da forma e orientamento e coefficienti di resistenza indicativi documentati. Applicarla al centro di massa, con integrazione stabile e senza inversioni spurie della velocità; per i solidi omogenei includere la spinta di Archimede ρ V g al centro del volume.
- **Vuoto:** densità zero; resistenza dell'aria e spinta di Archimede nulle. Gravità, attrito di contatto, collisioni e collegamenti restano invariati.

Non limitarsi a cambiare lo sfondo: i due ambienti devono produrre effetti fisici misurabili. Il modello non risolve flussi, portanza aerodinamica, momenti aerodinamici, schermatura tra corpi, vento o effetti sulle corde. Documentare queste approssimazioni. Acqua, vento, temperatura e fluidodinamica completa restano estensioni successive.

Tre configurazioni di terreno selezionabili prima dell'avvio o del reset:
| Terreno | Comportamento |
| --- | --- |
| Terra compatta | Scavabile e depositabile; portanza relativamente elevata e compattazione limitata. Riusare il modello M3. |
| Sabbia asciutta | Scavabile, più cedevole e con ridistribuzione per frana; riusare la struttura M3 con parametri distinti e test specifici. |
| Roccia | Superficie rigida non scavabile nel prototipo; contatto e attrito diversi dai suoli granulari. |

Usare una sola struttura dati delle quote per la superficie visibile, picking e collider. Consentire scavo, riporto e livellamento delle superfici deformabili, con indicazione della profondità. Conservare massa del suolo durante i trasferimenti, usando un deposito virtuale esplicito per la terra rimossa e riutilizzabile; nessun operaio richiesto. Per i test si può predisporre un deposito iniziale noto. La griglia a quote non rappresenta grotte, tunnel, sottosquadri o interi corpi sepolti: non fingere che lo faccia. Evitare di aggiungere terreno dentro oggetti esistenti. Durante una modifica in pausa, le nuove quote devono essere pronte prima del prossimo passo fisico.

Catalogo minimo dei solidi:
| Materiale | Densità indicativa (kg/m³) | Proprietà |
| --- | ---: | --- |
| Legno asciutto generico | 520 | Attrito, resistenza dipendente dalla fibra per aste e travi, cedimento a sezione. |
| Pietra generica | 2.600 | Densa, rigida e fragile; riusare i criteri di danno esistenti e documentarne i limiti. |
| Ferro generico | 7.850 | Denso, con resistenza finita; modello elastico semplificato per elementi snelli e criterio di cedimento esplicito. |

I numeri sono ipotesi rappresentative per il prototipo, non specifiche ingegneristiche certificate. Adottare parametri esistenti quando compatibili; motivare e documentare ogni modifica. Per il ferro definire un unico set coerente di proprietà, con fonte tecnica e ipotesi dichiarate, prima di abilitare i test di cedimento. Ogni materiale possiede densità, parametri di contatto, modulo e resistenze pertinenti al modello. Attrito di coppia definito in modo univoco e documentato. Non inferire la massa dalla grafica.

La corda vegetale è un elemento flessibile separato: lunghezza, diametro, lasco, rigidezza e carico di rottura. Riusare il modello M2 a sola trazione e dichiarare limiti di peso proprio, collisioni, rinvii e lasco.

## 4. Costruzione libera

Il catalogo consente di scegliere il materiale e la forma indipendentemente. Quattro forme iniziali, presentate separatamente nel catalogo: parallelepipedo (blocco, lastra o trave mediante le proporzioni), cilindro (palo o rullo), sfera e disco. Il disco è un cilindro pieno di spessore ridotto, con diametro e spessore indipendentemente modificabili e positivi; riusare lo stesso modello parametrico di volume, massa, inerzia e collisione del cilindro. Il disco non è una superficie senza massa né una ruota con foro implicito. Deve poter essere utilizzato come ruota collegandolo a un altro corpo mediante una cerniera coassiale. Dimensioni parametriche in metri, modificabili mediante campi numerici e maniglie ove pratico. Definire limiti di dimensione e rapporto tra masse in base ai benchmark del solver; valori esterni devono essere rifiutati con una spiegazione, non corretti silenziosamente.

Per ogni oggetto:
- identificatore stabile, materiale, parametri geometrici, posizione e orientamento;
- volume, massa e inerzia derivati dai dati, con collider coerente con la geometria;
- anteprima prima della posa, traslazione sui tre assi, rotazione libera con snap opzionale (inclusi 90°), duplicazione, ridimensionamento e cancellazione;
- possibilità di accostare superfici e selezionare punti di collegamento liberamente, senza slot specifici.

Evitare sovrapposizioni di volume non intenzionali. L'accostamento assistito delle superfici è un aiuto di precisione, non un vincolo di libertà. Una modifica alle dimensioni di un pezzo collegato deve aggiornare coerentemente gli attacchi, oppure richiedere lo scollegamento esplicito. Vietare trasformazioni che creano collider invalidi. Nessun costo o limite di scorta per la creazione di solidi nel prototipo.

## 5. Collegamenti e resistenza strutturale

L'unione rigida è ideale e non cede, a prescindere dal materiale dei pezzi. Due travi di legno collegate a 90° devono quindi comportarsi come un assemblaggio rigido senza che occorra simulare viti, colle, saldature, incastri o bulloni. Lo stesso vale per una trave di ferro unita a un blocco di pietra. Non trattare l'identità di materiale come fusione geometrica obbligatoria. Mantenere identità, massa, geometria e materiale dei singoli pezzi.

Tipi minimi:
- **Unione rigida:** blocca i sei gradi di libertà relativi e conserva la posa relativa; resistenza del collegamento idealmente illimitata, salvo tolleranze numeriche.
- **Cerniera/perno:** consente una rotazione attorno all'asse scelto e blocca gli altri gradi di libertà, senza attrito del perno nel primo modello.
- **Corda:** trasferisce trazione, non compressione; segue i punti locali selezionati, ammette lasco e può rompersi.

Unione rigida e cerniera non hanno soglie di rottura del giunto in questo prototipo. Il corpo materiale, invece, ha resistenza finita dove il modello è qualificato. Il terreno non è un corpo al quale saldare gratuitamente oggetti: appoggi e ancoraggi devono dipendere da contatti, gravità, attrito e geometria (ad esempio un palo in una trincea aperta).

Rappresentazione: un grafo di pezzi e connessioni con riferimenti locali, assi e trasformazioni. Usare vincoli bloccati del solver o aggregati rigidi equivalenti solo se preservano i carichi, i punti di attacco e la possibilità di cedimento dei materiali. Valutare i cicli di vincoli, il jitter, le collisioni interne e le tolleranze; non eliminare le collisioni tra parti mobili non adiacenti. Un collegamento infinito è un'idealizzazione, non un vincolo numerico di stiffness infinita.

Per il primo prototipo generalizzare il modello M2 delle sezioni interne di travi/pali (circolari e rettangolari): sforzo normale, taglio, flessione, torsione e instabilità nel campo validato. Usare sezioni e proprietà geometriche appropriate; distinguere asse della fibra nel legno. Con sovraccarico rilasciare una sezione interna del materiale, non il collegamento ideale. Conservare massa, posizione e velocità dei frammenti e mantenere gli attacchi associati ai frammenti corretti. Documentare la risoluzione e la dipendenza dal passo temporale. Se non è possibile generalizzare un criterio in modo attendibile, limitare la geometria interessata, segnalare il limite e registrare il lavoro residuo.

I blocchi, le sfere e i dischi possono inizialmente restare rigidi con indicatori di danno dichiaratamente approssimati; non presentarli come simulazione di frattura volumetrica. Deformazione elastica visibile, frattura arbitraria, plasticità e fatica sono fuori dal perimetro iniziale. Non simulare la deformazione semplicemente scalando la mesh.

## 6. Interazione e modalità

**Costruzione (tempo fisico fermo).** Posare, spostare, orientare, ridimensionare, cancellare, collegare e scollegare; modificare il terreno; impostare il mondo. La modifica diretta è una facoltà dell'editor e non un lavoro fisico. Nessuna forza fittizia applicata dal solver durante l'editing. Mantenere un undo/redo delle modifiche all'editor.

**Simulazione (tempo fisico attivo).** Tutti i corpi liberi cadono e interagiscono; le connessioni vengono risolte dal solver. Il giocatore può applicare una forza finita a un punto di un corpo (intensità e direzione modificabili), interromperla e misurare il comportamento. Non trascinare un corpo teletrasportandolo durante la simulazione. Forze dell'utente sono sorgenti esterne dichiarate, non lavoro di operai. Consentire pausa, ripresa, passo singolo e ripristino della configurazione iniziale.

Separare snapshot iniziale, stato fisico corrente ed eventuale nuovo progetto ottenuto dopo una prova. La pausa/ripresa senza editing conserva posizioni, orientamenti e velocità. Il ritorno all'editor non deve accidentalmente azzerare o incorporare lo stato corrente; distinguere esplicitamente ripristino della configurazione di prova e adozione dello stato corrente come nuovo progetto (nuova prova da fermo). Salvataggio locale di almeno un progetto completo, compresi terreno, atmosfera e connessioni, con formato dati versionato internamente e validazione al caricamento. Riusare la persistenza esistente se adatta.

UI italiana essenziale, con vista 3D dominante, catalogo, comandi contestuali, gizmo e pulsanti Costruisci/Simula/Pausa/Ripristina. Nel pannello dell'oggetto mostrare materiale, dimensioni e massa; misure scientifiche avanzate in un pannello facoltativo. Supportare mouse/tastiera e touchscreen senza hover. Selezioni multiple, misurazioni di distanza e angolo e snap devono facilitare il montaggio. Niente menu di missione, obiettivi imposti, punteggi, operai o testi didattici obbligatori.

### Strumenti di misura

Gli strumenti sono accessibili direttamente dalla vista 3D, utilizzabili con mouse e touch, senza dover costruire oggetti di misura fisici. Non esercitano forze e non alterano la simulazione.
- **Metro:** scegliere due punti liberi del mondo, del terreno o delle superfici dei pezzi; mostrare segmento e distanza tridimensionale in metri o centimetri. I punti su corpi mobili sono ancorati alle loro coordinate locali e la lettura si aggiorna durante il moto. Consentire più misure, cancellazione e uso in costruzione, pausa e simulazione. Invalidare chiaramente gli ancoraggi rimossi o non più risolvibili.
- **Cronometro:** avvio, arresto, ripresa e azzeramento indipendenti dai comandi generali del mondo. Misurare esclusivamente il tempo fisico trascorso (somma dei passi effettivamente simulati), in secondi, senza contare tempo reale in pausa o a scheda sospesa. Il passo singolo incrementa il cronometro della durata esatta del passo se in marcia; il ripristino della prova lo azzera. Riutilizzare l'orologio fisico esistente, senza un timer parallelo basato sul rendering.
- **Goniometro digitale:** misura dell'angolo tra due direzioni o tre punti selezionati, in gradi, riusando gli stessi riferimenti geometrici del metro; utile per l'assemblaggio e il controllo della rotazione.

Le letture derivano dalle coordinate e dal tempo del modello fisico, non da pixel o fotogrammi. La precisione mostrata deve essere coerente con la risoluzione e il passo della simulazione. Le misure sono strumenti generali, non interfacce specifiche per una missione.

## 7. Architettura

Separare dati puri SI, geometrie parametriche, modello di progetto, grafo connessioni, modello terreno, comandi editor/undo, adapter fisico, strumenti di misura, rendering/input e persistenza. Mesh e collider derivano dagli stessi dati. Usare passi fissi; mantenere compatibilità con i benchmark a 60/120 Hz e misurare il costo delle nuove scene. Le modifiche strutturali al mondo fisico avvengono tra passi. Garantire cleanup di corpi, shape, constraint, mesh e listener a cancellazione e reset.

Non introdurre un secondo motore fisico parallelo o nuove dipendenze importanti senza necessità dimostrata. Evitare la duplicazione della simulazione in UI o in fixture. I test devono esercitare le stesse operazioni disponibili al giocatore.

## 8. Milestone e gate

### S0 — Audit e ingresso sandbox
Inventario del codice, baseline dei test, documentazione del riuso e aggiornamento delle istruzioni attive del branch. Aprire direttamente un mondo vuoto navigabile con terreno, senza missioni. Preservare l'accesso alle regressioni storiche. Verificare avvio desktop/touch emulato, pausa e reset.

### S1 — Oggetti e strumenti CAD essenziali
Catalogo di tre materiali solidi e quattro forme (incluso disco), creazione parametrica, posizionamento libero, rotazione, snap, duplicazione, modifica e cancellazione. Implementare modalità costruzione e simulazione con massa e inerzia corrette e collisioni, selezione aria/vuoto, metro e cronometro. Verificare volume, massa e inerzia per ciascuna forma, caduta in aria e nel vuoto, scorrimento su pendenza, rotolamento del disco e differenze di massa a parità di volume. Verificare le misure di distanza e tempo secondo la sezione 9. L'editor non deve muovere i corpi sotto gravità.

### S2 — Connessioni e materiali
Unione rigida ideale, cerniera e corda, collegamenti su punti liberi. Sezioni interne delle travi/pali e indicatori di danno nei limiti dichiarati. Verificare unione legno-legno a 90° e unione legno-ferro sotto carico (nessun cedimento del giunto), pendolo con cerniera, disco montato su asse mediante cerniera coassiale (rotazione libera senza separazione dall'asse), corda lasca e tesa, rottura interna di una trave e di una corda. Verificare che gli attacchi sopravvivano al cedimento sul frammento pertinente.

### S3 — Terreno interattivo
Terra compatta, sabbia e roccia; scavo, riporto e livellamento con deposito virtuale. Adattare frana/portanza ai parametri del suolo. Verificare bilancio di massa, aggiornamento mesh/collider, caduta di un corpo dopo rimozione dell'appoggio, comportamento diverso di un carico identico su suoli diversi e rifiuto dello scavo sulla roccia.

### S4 — Prototipo integrato
Comandi di forza, completamento degli strumenti di misura (incluso goniometro), undo/redo, ripristino e salvataggio/caricamento. Verificare da interfaccia reale almeno le costruzioni della sezione 9, oltre a ripetuti reset e una scena di riferimento di almeno 30 pezzi con più connessioni; misurare prestazioni e stabilire limiti espliciti. Test desktop e touch emulato, prova su telefono reale se disponibile. Pubblicare una preview dedicata su GitHub Pages senza sovrascrivere le preview storiche: preservare l'homepage esistente salvo autorizzazione esplicita, usare un percorso separato per S1–S4 e verificare il deploy effettivo. Non dichiarare una preview disponibile se non verificata.

## 9. Criteri di accettazione finali

Costruzioni libere da eseguire manualmente e riprodurre in test; non costituiscono modalità di gioco o livelli preconfezionati:
1. Due travi a 90° connesse rigidamente: mantenimento di angolo e posa relativa sotto carico; stesso test con materiali diversi.
2. Una struttura in legno sotto carico crescente: un carico subcritico non produce cedimenti, un carico supercritico rompe il materiale nella sezione prevista, senza rottura artificiale del giunto ideale.
3. Una leva su fulcro libero, un pendolo e una corda che solleva o trascina un carico: comportamento prodotto da geometria e vincoli, senza script di soluzione.
4. Un blocco di pietra da 1.000 kg (volume coerente con densità) e una rampa/trincea costruita liberamente: la modifica del terreno cambia appoggi e movimento del blocco. Non è necessario erigere il blocco per superare una missione.
5. Confronto di uno stesso carico su terra e sabbia; roccia non scavabile.
6. Salvataggio e ripristino di un assemblaggio con geometrie, terreno, atmosfera e connessioni equivalenti; assenza di errori o perdita sistematica di risorse dopo ripetuti reset.
7. Disco con diametro e spessore impostati dall'utente: massa e momenti d'inerzia confrontati con quelli del cilindro omogeneo; rotolamento sul terreno e rotazione su una cerniera coassiale verificati senza script specifici per ruote.
8. Caduta libera di due sfere di uguale diametro e materiali di densità diversa, da ferme alla stessa quota: nel vuoto stessa accelerazione e stesso tempo di caduta entro le tolleranze del solver; in aria differenza misurabile e coerente con drag e spinta di Archimede. Scegliere dimensioni e quota che rendano la differenza maggiore della risoluzione temporale; confrontare anche la traiettoria in vuoto con y(t) = y₀ − ½gt² prima del contatto. Nessuna modifica della gravità tra le due prove.
9. Metro: misurare la distanza tra punti con separazione (3, 4, 0) m, attesi 5 m, e seguire un punto su un oggetto in movimento; verificare anche la distanza nota fra superfici e la cancellazione di un ancoraggio. Cronometro: 120 passi da 1/120 s o 60 passi da 1/60 s devono dare 1 s; una pausa reale non deve incrementare la lettura; verificare arresto, ripresa, passo singolo e azzeramento. Goniometro: verificare direzioni perpendicolari (90°) e un angolo noto non ortogonale. Eseguire anche le operazioni dalla UI su touch emulato.

Per le verifiche quantitative definire prima riferimenti e tolleranze (massa/volume analitici, moto sotto gravità, momento flettente, equilibrio delle reazioni, trazione, portanza e bilancio di massa). Eseguire i banchi a 60 e 120 Hz, riportare misure e differenze. Come gate iniziale dei collegamenti, in un fixture quasi statico specificato e non prossimo alla singolarità richiedere deriva relativa inferiore a 1 cm e 1° per 10 s; se non raggiunto, non nascondere la deriva e motivare modifiche del solver o del modello. Nessuna pretesa di validità per ogni struttura arbitraria.

Per ogni milestone: `npm ci` alla preparazione dell'ambiente; `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:physics` e `npm run test:e2e` (installare Chromium se necessario). Registrare esiti reali, limiti, eventuali test bloccati e passaggi per riprodurli in docs/milestones.md; aggiornare docs/physics-models.md con nuove ipotesi e parametri. Commit piccoli e coerenti. La prima consegna è un prototipo usabile, non una raccolta di mockup o una dimostrazione di una sola costruzione.

## 10. Esclusioni esplicite

Nessuna storia, progressione tecnologica, sopravvivenza, raccolta risorse, ricette, NPC, gestione della manodopera, missioni, multiplayer, simulazione completa dei fluidi (oltre alle forze aerodinamiche e alla spinta di Archimede semplificate previste), termodinamica, elettricità, demolizione volumetrica o CAD industriale. Non sviluppare queste funzioni prima di aver validato la sandbox meccanica. Il passaggio successivo sarà aggiungere fenomeni fisici e scenari emergenti attraverso gli stessi sistemi.
