# From Zero — Piano di implementazione del prototipo

## 1. Visione e obiettivo

From Zero è un videogioco 3D per browser in cui uno scienziato contribuisce alla ricostruzione di una civiltà dopo una catastrofe. La progressione tecnologica si fonda sull'applicazione pratica della fisica, non sulla risposta a quiz o sullo sblocco arbitrario di ricette. L'ispirazione narrativa generale è Dr. Stone; ambientazione, personaggi, nomi, grafica e storia devono essere originali.

Il prototipo è una vertical slice giocabile in singolo: un piccolo insediamento sulle rive di un fiume, un laboratorio e cinque sfide di meccanica collegate tra loro. Deve dimostrare che progettare, assemblare, misurare, collaudare e correggere una macchina è divertente anche senza finalità scolastiche.

Non implementare l'intera civiltà. La priorità è la qualità dell'interazione con gli oggetti e la coerenza fisica. La progressione futura seguirà prevalentemente l'ordine didattico misura → meccanica → fluidi → termodinamica → elettricità e magnetismo → onde e ottica → fisica moderna, senza imporre una cronologia tecnologica artificiale.

## 2. Vincoli di prodotto

- Gioco 3D per browser, single player, senza account, backend, multiplayer o telemetria nel prototipo.
- Utilizzabile con mouse/tastiera e touchscreen, anche in orizzontale su smartphone. Verificare anche la leggibilità in verticale; se necessario offrire un invito non bloccante a ruotare il dispositivo.
- Ambiente circoscritto, non open world; nessuna generazione procedurale, raccolta ripetitiva, combattimento, gestione di fame/sete, economia o simulazione sociale complessa.
- Interfaccia italiana, testi essenziali, suggerimenti scientifici facoltativi. Separare le informazioni tecniche dal normale HUD.
- Estetica originale low-poly/stilizzata: natura rigogliosa, rovine, legno, pietra, metallo recuperato. Usare primitive e asset procedurali per la prima versione; nessuna dipendenza da servizi di generazione esterni. Asset artistici GLB sostituibili successivamente, con provenienza e licenze documentate.
- Le tecnologie riuscite diventano oggetti funzionanti nel villaggio; non occorre ricostruirle ripetutamente. Non usare punti ricerca, quiz obbligatori o ricette che sostituiscano il problema fisico.

## 3. Stack e decisioni architetturali

- TypeScript in modalità strict, Vite, Babylon.js (pacchetti modulari @babylonjs/core e loader glTF ove necessario), Physics V2 con @babylonjs/havok.
- WebGL 2 come requisito base; WebGPU non obbligatorio. Gestire in modo esplicito inizializzazione asincrona di Havok, caricamento WASM, errori di compatibilità e percorsi degli asset in build statica.
- Interfaccia HTML/CSS accessibile sopra il canvas (Babylon GUI solo se utile per elementi nel mondo).
- Vitest per modelli, validazione e logica; Playwright per flussi browser e test di integrazione fisica. Usare versioni stabili compatibili verificate nella documentazione al momento dell'implementazione e conservare il lockfile. Non assumere che esista una specifica API o funzionalità Havok senza verificarla.
- IndexedDB per snapshot locali versionati; nessun servizio remoto necessario a partita caricata. Non promettere il riavvio offline prima di implementare e verificare un service worker; PWA rinviata.
- Build statica senza segreti o credenziali lato client, compatibile con un eventuale hosting sotto un sottopercorso. Non attivare pubblicazioni esterne senza richiesta.

Riferimenti tecnici: https://doc.babylonjs.com/features/featuresDeepDive/physics/ ; https://github.com/BabylonJS/havok ; https://vite.dev/guide/ ; https://vitest.dev/ ; https://playwright.dev/ .

### Separazione dei livelli

Struttura proposta (adattabile motivando le modifiche):

    src/
      app/              bootstrap, lifecycle, configurazione
      world/            scena, villaggio, illuminazione, avatar
      input/            comandi desktop e touch, modalità camera
      physics/          adattatore Havok, corpi, vincoli, fixed step
      science/          modelli numerici puri, unità, misure
      construction/     catalogo, ancoraggi, assemblaggio, blueprint
      gameplay/         inventario, missioni, collaudo, progressione
      content/          descrizioni e parametri delle sfide
      persistence/      snapshot, validazione e migrazioni
      ui/               HUD, strumenti, manuale, feedback
    tests/
      unit/
      integration/
      e2e/
    docs/

I modelli scientifici puri non devono dipendere da Babylon.js, dal DOM o dalla frequenza di rendering. Definire contratti tipizzati per componenti, porte meccaniche, collegamenti, stato delle missioni e misure. Gli oggetti visuali riflettono lo stato simulato, senza duplicare la fonte di verità. Il motore rigido è responsabile dei corpi dinamici; un modello analitico dedicato è responsabile delle grandezze che Havok non simula con accuratezza sufficiente. Evitare di applicare due volte la stessa forza o energia.

Non introdurre subito ECS, motori di scripting, framework di rete o sistemi universali di simulazione. Estendere i moduli quando le missioni ne dimostrano la necessità.

## 4. Gameplay e interazioni

Ciclo di gioco: individuare un bisogno del villaggio → osservare l'ambiente e il materiale disponibile → costruire → misurare → provare → correggere → ottenere un risultato utile → passare alla sfida successiva.

Due modalità:

1. Esplorazione: camera in terza persona, movimento semplice, interazione con laboratorio, abitanti (anche rappresentati da semplici segnaposto) e infrastrutture. Un obiettivo corrente e indicatori discreti.
2. Progettazione: camera orbitale attorno al banco/area di lavoro, selezione di un componente, traslazione, rotazione, allineamento agli ancoraggi, collegamento, rimozione e duplicazione entro la disponibilità dei materiali. Supportare selezione touch senza hover, pulsanti equivalenti ai comandi da tastiera, rotazione e zoom espliciti. Impedire che i gesti sulla UI muovano la camera.

Prevedere tre stati distinti: modifica (simulazione sospesa per l'assemblaggio, corpi preview non fisici), collaudo (corpi e vincoli attivi), risultato (misure e feedback). Una modifica durante il collaudo richiede arresto e ritorno allo stato editabile. Riavviare il collaudo dallo stesso blueprint. Reset, annulla/ripeti e recupero dei pezzi dopo il fallimento devono ridurre la frustrazione. Evitare interpenetrazioni e segnalare ancoraggi incompatibili prima di avviare.

Componenti minimi: masse note, blocchi di materiali diversi, travi con lunghezze selezionabili, fulcri, supporti, assi, ruote, cerniere, carrelli, elementi di collegamento rigidi, contrappesi, molla, strumenti di misura. Corde, pulegge e ingranaggi possono essere realizzati con modelli semplificati verificati nella fase tecnica: non promettere corde deformabili, denti simulati o attrito di trasmissione realistico. Evitare che la loro complessità blocchi il prototipo.

Strumenti: bilancia, righello/metri, dinamometro, cronometro, tachimetro quando utile. Mostrare unità SI e precisione coerente. Visualizzazioni di forze, baricentro, momenti, velocità e potenza sono facoltative e attivabili, non sempre presenti. Il manuale scientifico offre spiegazioni e formule contestuali, mai una soluzione obbligatoria.

## 5. Le cinque missioni

Le quantità seguenti sono parametri iniziali di progetto, da tarare dopo il collaudo. Conservare i parametri in dati leggibili, non sparsi nel codice. Ogni missione deve avere almeno due configurazioni differenti valide e almeno un caso negativo significativo. Il successo dipende da misure e condizioni fisiche, non da una sequenza prescritta di pezzi.

### M1 — Costruire una bilancia

Bisogno: il villaggio deve pesare materiali per commercio e costruzione. Banco con trave, fulcro, masse campione e corpo ignoto; il giocatore colloca le masse e regola i bracci. La bilancia deve raggiungere l'equilibrio con masse note e poi permettere di stimare una massa ignota. Introdurre misure, unità, incertezza, massa e peso, momento delle forze. Il valore vero non appare prima della misura.

Criterio iniziale: trave entro 2° dall'orizzontale, velocità angolare inferiore a 0,03 rad/s per 3 s, stima della massa entro il 5% rispetto al riferimento. La prova della massa ignota può essere ripetuta; usare almeno due oggetti di prova. Verificare i momenti analiticamente e impedire che il contatto con un supporto esterno simuli un equilibrio.

### M2 — Sollevare e trasportare un masso

Bisogno: liberare una zona di costruzione. Con una leva, contrappesi e/o una macchina a ruote, sollevare un masso di riferimento e spostarlo in una zona di consegna senza trascinarlo con il cursore. La forza disponibile è limitata e misurabile. Dimostrare vantaggio meccanico, attrito, equilibrio, lavoro e conservazione dell'energia.

Criterio iniziale: masso da 50 kg, sollevamento di almeno 0,20 m e trasporto nella zona bersaglio, forza applicata massima 200 N, masso stabile a fine prova. Definire distanze e componenti in modo che siano effettivamente possibili almeno due soluzioni. Non usare forze nascoste, teletrasporti o ancoraggi al masso durante il test. Includere il costo energetico e le distanze percorse: vantaggio meccanico non significa guadagno di energia.

### M3 — Costruire un ponte

Bisogno: attraversare un piccolo corso d'acqua con materiali. Assemblare travi, sostegni e collegamenti. Consentire più geometrie e un carrello di prova. Il ponte deve sostenere carico proprio e carico mobile; distinguere ribaltamento, perdita di supporto e sovraccarico.

Criterio iniziale: luce di 4 m, carico di prova di 40 kg trasportato da una sponda all'altra senza cedimenti o cadute, carico finale stabile per 5 s. Modello strutturale dichiarato: corpi rigidi e controllo semplificato di carichi/soglie dei collegamenti e delle travi, eventualmente con statica di elementi semplici. Non chiamarlo analisi strutturale ingegneristica completa; non fingere deformazioni o resistenze che non vengono calcolate. Assicurare che un ponte senza sostegno o sovraccarico non passi solo per effetto di giunti infinitamente rigidi.

### M4 — Costruire una ruota idraulica

Bisogno: ottenere energia meccanica dal fiume per ridurre il lavoro manuale. Posizionare asse e ruota, scegliere raggio, numero/tipo di pale e immersione entro un catalogo limitato. Il fiume fornisce un flusso stabile nel prototipo. Misurare coppia, velocità angolare e potenza sotto carico.

Non simulare fluidi 3D. Usare un modello di ruota alimentata da un flusso con salto idraulico e portata assegnati: potenza disponibile P = rho*g*Q*H, potenza meccanica non superiore a eta*P, con rendimento limitato tra 0 e 1. Definire una curva coppia-velocità continua con coppia di stallo finita, velocità a vuoto e limite energetico in ogni punto; usare carico e perdite espliciti. Applicare la coppia all'asse o usare un modello dedicato autorevole, senza pilotare la rotazione gratuitamente. Non far dipendere la potenza dalla sola dimensione grafica della ruota.

Criterio iniziale: erogare almeno 30 W di potenza meccanica a un carico di prova per 10 s, entro il budget energetico del flusso. Tarare portata, salto, rendimenti e carico per rendere possibile la prova. Nessun successo per semplice rotazione a vuoto.

### M5 — Alimentare una macchina

Bisogno: usare la ruota idraulica per azionare una macina. Assemblare un albero di trasmissione con ingranaggi o una trasmissione equivalente e collegarlo al carico. Il giocatore deve conciliare coppia minima, velocità di rotazione e potenza disponibile. Usare rapporti discreti, ingranaggi visualmente coerenti e un modello cinematico/energetico validato; non simulare denti singoli.

Criterio iniziale: macina in funzionamento sotto carico per 10 s in una fascia di velocità e coppia definita dai parametri (per esempio 30–60 rpm e 8 N·m di coppia resistente; verificare la fattibilità energetica prima di fissare la configurazione). Con rapporto di riduzione i, omega_out = omega_in/i, tau_out = eta*i*tau_in e P_out = eta*P_in per trasmissione in regime; non moltiplicare simultaneamente coppia e velocità. Considerare la coppia resistente riflessa alla sorgente. Un rapporto troppo basso non deve garantire coppia sufficiente; uno troppo alto può risultare troppo lento.

Dopo il successo, rappresentare nel villaggio un mulino operativo. Mostrare la progressione raggiunta, consentire di tornare al laboratorio e ripetere liberamente le sfide.

## 6. Coerenza scientifica e simulazione

- SI: 1 unità spaziale = 1 m, kg, s, N, rad, J, W; gravità terrestre 9,81 m/s². Massa, geometria e inerzia devono essere coerenti; densità e dimensioni definiscono la massa per materiali omogenei.
- Passo temporale fisso di riferimento 1/60 s, indipendente dal rendering; verificare l'effettivo stepping di Physics V2/Havok, limitare recupero temporale e sospendere quando la scheda è nascosta. Usare tolleranze numeriche; non promettere determinismo bit per bit tra browser e dispositivi.
- Modellare coefficienti d'attrito, smorzamento, masse e giunti con valori espliciti e documentati. Definire intervalli di massa e dimensione testati; evitare rapporti estremi che destabilizzano il solver.
- Criteri di successo basati su intervalli stabili e grandezze fisiche campionate nel tempo simulato. Niente confronti in virgola mobile per uguaglianza esatta, niente tempo reale del browser come sostituto del tempo fisico.
- Conservazione dell'energia: in modelli ideali verificare bilanci entro tolleranza; con dissipazione l'energia utile non aumenta senza sorgente. Non attribuire a Havok la capacità di fare verifiche ingegneristiche di precisione.
- Le misure didattiche possono includere risoluzione e arrotondamento; distinguere internamente valore simulato e valore visualizzato. I feedback devono spiegare il fenomeno osservabile (per esempio ribaltamento, slittamento, coppia insufficiente), non solo mostrare «errore».
- Documentare in docs/physics-models.md ipotesi, equazioni, limiti, unità, parametri, condizioni di validità e casi di test. Non nascondere semplificazioni nella documentazione tecnica; non sovraccaricare la UI.

## 7. Salvataggio, prestazioni e robustezza

Salvare blueprint, trasformazioni dei componenti a riposo, ID dei collegamenti, inventario, missioni completate e configurazione del giocatore. Versionare lo schema e validare gli snapshot all'apertura; evitare di serializzare handle Havok o oggetti Babylon. Ricostruire la scena dai dati. Salvare dopo una prova completata o una modifica esplicita, non ad ogni frame. Gestire storage indisponibile o quota esaurita senza perdita silenziosa e offrire reset con conferma.

Budget iniziale da verificare: scena piccola, massimo 60 corpi dinamici attivi nella zona di costruzione, limitare ombre e risoluzione su dispositivi mobili, qualità adattabile, mesh riutilizzate, collider semplici. Disporre correttamente mesh, observer, vincoli e corpi al reset. Misurare su almeno un desktop e uno smartphone Android reale se disponibile, indicando dispositivo e browser; obiettivo indicativo 60 fps desktop e 30 fps mobile durante il collaudo. Se mancano dispositivi reali, riportare esplicitamente la lacuna: l'emulazione Playwright non prova le prestazioni hardware. Non introdurre worker per Havok senza una prova di necessità; eventuali modelli numerici pesanti possono migrare in Web Workers.

## 8. Sequenza operativa per Codex

Procedere in milestone ordinate; a fine milestone eseguire i test pertinenti e produrre commit piccoli e leggibili. Leggere AGENTS.md esistenti prima delle modifiche; se assenti, crearne uno con convenzioni, comandi, vincoli scientifici e regole UI essenziali coerenti con questo piano. Non copiare codice o asset da altri progetti senza autorizzazione. Non rimuovere contenuti preesistenti.

- **A — Fondazioni.** Inizializzare Vite/TypeScript, dipendenze, lint, test, build e README con comandi riproducibili. Creare una scena e verificare inizializzazione WASM in dev e nella build statica. Testare caduta, attrito, giunto e motore di prova su WebGL 2. Se una funzionalità non è disponibile o sufficientemente stabile, documentare una soluzione semplificata invece di inventare API.
- **B — Laboratorio meccanico.** Catalogo, inventario, selezione, preview, ancoraggi, controlli orbit, modalità modifica/test, reset, undo/redo. Implementare adapter fisico, misure e feedback. Verificare desktop e touch. Prima di procedere, provare che la costruzione è manipolabile e ripetibile senza errori.
- **C — Misura e statica.** M1 e M2 complete, almeno due soluzioni per sfida, test positivi/negativi, feedback scientifico. Non procedere alla grafica definitiva prima della validazione del ciclo di gioco.
- **D — Strutture.** M3, carichi, limiti di resistenza, attraversamento del carrello e persistenza delle costruzioni. Testare il fallimento di soluzioni instabili.
- **E — Energia e trasmissione.** Modelli puri della ruota e della trasmissione, unit test su bilanci energetici, M4 e M5 con visualizzazione coerente sotto carico.
- **F — Vertical slice.** Piccolo villaggio, percorso delle cinque missioni, ambiente originale stilizzato, modalità esplorazione/progettazione, manuale contestuale, salvataggi, sandbox dopo la conclusione. Ottimizzare dopo profilazione, non prima.
- **G — Validazione e consegna.** Eseguire build di produzione, test automatici e sessione manuale completa; correggere regressioni. Documentare limiti e backlog, allegare screenshot o evidenze di test dove possibile, senza dichiarare verifiche non eseguite.

Configurare CI per installazione riproducibile, typecheck, lint, unit test, build e test browser compatibili con l'ambiente (se WebGL/WASM in CI non funziona, mantenere il test ed esplicitare la limitazione con una procedura manuale). Non effettuare deploy senza richiesta.

## 9. Criteri di accettazione

Il prototipo è concluso quando:

- un clone del repository permette di eseguire npm ci, npm run dev, npm run build e i comandi documentati per lint/typecheck/test senza configurazioni segrete;
- il giocatore entra nel villaggio, completa tutte e cinque le missioni e vede le tecnologie persistenti, senza quiz obbligatori né soluzioni preconfezionate;
- per ciascuna missione almeno due configurazioni valide diverse e almeno una configurazione fisicamente errata sono riproducibili; i risultati derivano dalla simulazione, non dall'identità dei componenti;
- masse, momenti, vantaggio meccanico, limiti di potenza e rapporti di trasmissione sono verificati da test analitici e, dove pertinenti, da integrazione con il solver;
- reset/undo e caricamento del salvataggio non duplicano risorse, vincoli o corpi e non perdono la progressione; un salvataggio invalido produce un errore gestito;
- il gioco è utilizzabile con mouse/tastiera e controlli touch senza affidarsi a hover; nessuna sovrapposizione critica della UI;
- il report finale distingue test riusciti, non eseguiti, limiti fisici, prestazioni misurate e problemi aperti.

Test di riferimento: leva ideale 10 kg a 1 m bilanciati da 5 kg a 2 m (trave simmetrica e fulcro centrale); rapporto ideale 2:1 dimezza velocità e raddoppia coppia a parità di potenza; con rendimento 0,8 la potenza d'uscita è l'80% di quella d'ingresso; ruota senza flusso non fornisce potenza motrice; sotto carico eccessivo non raggiunge il criterio di successo; ponte privo di appoggi non supera il test. Usare fixture con configurazioni e tolleranze documentate.

## 10. Fuori ambito e sviluppo futuro

Rinviare simulazioni di fluidi generaliste, termodinamica, elettricità, ottica, onde, chimica, scienza dei materiali avanzata, mondi estesi, NPC complessi, generazione AI di asset, multiplayer, backend, PWA e distribuzione negli store. In seguito introdurre tali sistemi per necessità di gioco, attraverso modelli modulari interconnessi e progressione tecnologica persistente. Le altre discipline possono essere rappresentate da collaboratori e forniture del villaggio.

## 11. Mandato di implementazione

Usa questo documento come specifica di progetto, non come richiesta di implementare tutte le funzionalità future. Analizza il repository, verifica le dipendenze e avvia l'implementazione per milestone. Preferisci soluzioni semplici, testabili e scientificamente difendibili; se un'ipotesi tecnica non regge, documenta il compromesso e adatta il piano preservando l'obiettivo di gameplay. Non dichiarare completato un criterio senza evidenza. Mantieni i nomi dei file senza versioni artificiali: la cronologia è gestita da Git. Consegna un prototipo realmente giocabile, non una raccolta di schermate, animazioni pilotate o dimostrazioni senza interazione.
