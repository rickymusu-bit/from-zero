# From Zero — Piano di implementazione del sandbox fisico

**Stato:** specifica operativa del nuovo prototipo. Sostituisce integralmente il precedente piano a cinque minigiochi, conservato nella cronologia Git.

## 1. Visione, correzione di rotta e ambito

From Zero è un gioco di ingegneria 3D per browser in cui uno scienziato contribuisce a ricostruire una civiltà tecnologica dopo una catastrofe. I problemi nascono dai bisogni delle persone (costruire, trasportare, sollevare, ottenere energia e acqua), non da un elenco di argomenti scolastici. Il giocatore deve inventare soluzioni combinando materiali, manodopera, ambiente e tecnologie. La fisica determina le conseguenze delle sue azioni. L'ispirazione generale è Dr. Stone, ma storia, personaggi e asset sono originali.

Il precedente prototipo della bilancia non ha validato questa visione: porte/slot predefiniti, configurazioni specifiche per una prova e stima numerica della massa trasformano la fisica in un esercizio guidato. Non sviluppare ulteriormente quel formato. La bilancia potrà ricomparire come uno strumento costruito liberamente quando sarà utile per un problema reale.

**Unica missione del nuovo prototipo:** erigere un monolite di pietra da 1.000 kg inizialmente disteso a terra, disponendo esclusivamente di corde, pali di legno, terra e quattro lavoratori. Il mondo deve consentire soluzioni emergenti. Nessuna leva prefabbricata, nessun dispositivo obbligatorio, nessun quiz, nessuna sequenza di azioni prescritta. Non creare un minigioco per ogni meccanismo: tutti gli elementi appartengono allo stesso mondo fisico persistente e interagiscono tra loro.

Nel prototipo non servono villaggio esplorabile, avatar controllabile, campagna, crafting a ricette, NPC narrativi, raccolta ripetitiva, multiplayer, backend, PWA, asset AI o simulazioni delle altre branche della fisica. Priorità assoluta: interazioni, stabilità numerica, libertà ingegneristica e validazione.

## 2. Punto di partenza e strategia di migrazione

Il branch codex/from-zero-prototype contiene la precedente implementazione TypeScript/Vite/Babylon.js/Havok, con runtime, modelli scientifici, editor a porte, missioni, UI, persistenza e test; main contiene la documentazione iniziale. Partire dal branch che contiene il codice, non da main vuoto. Prima di modificare, leggere AGENTS.md, package.json, lockfile, docs/physics-models.md e docs/milestones.md; verificare stato e test esistenti. Creare un branch di lavoro a partire dal prototipo esistente. Non sovrascrivere il branch precedente, non cancellare storia, non toccare gh-pages e non eseguire deploy senza autorizzazione. Il nuovo piano prevale sulle istruzioni di prodotto precedenti; aggiornare AGENTS.md, README e documentazione dei modelli coerentemente durante l'implementazione. Registrare le nuove milestone separatamente da quelle storiche.

Riutilizzare se validi bootstrap WASM, runtime fisico, build statica, supporto touch, lifecycle, utilità matematiche e infrastruttura test. Sostituire il sistema Board/Port/Blueprint a slot fissi, le scene di prova specifiche per minigioco e le condizioni di successo dipendenti da componenti installati. Il nuovo ingresso dell'app deve essere direttamente il cantiere del monolite. Non chiamare una soluzione hardcoded «sandbox». Conservare la vecchia versione in Git, senza mantenerne inutilmente due interfacce attive.

Stack confermato: Babylon.js, Physics V2/Havok WASM, TypeScript strict, Vite, WebGL 2, HTML/CSS, Vitest e Playwright. Conservare package-lock.json e verificare API nella versione realmente installata. Non cambiare motore senza motivazione documentata e confronto sperimentale. Riferimenti: https://doc.babylonjs.com/features/featuresDeepDive/physics/ ; https://doc.babylonjs.com/features/featuresDeepDive/physics/shapes ; https://doc.babylonjs.com/features/featuresDeepDive/physics/rigidBodies .

## 3. Specifica del cantiere

Ambiente iniziale indicativo: area di 24 × 24 m, luce diurna, terreno deformabile con lieve variazione altimetrica, confini naturali leggibili. Tutto ciò che può sostenere, ostacolare o guidare il monolite deve avere un comportamento fisico; gli elementi puramente decorativi non devono sembrare utilizzabili. Nessun ostacolo invisibile nella zona di lavoro.

Configurazione iniziale proposta (da verificare e calibrare, non requisiti storici):
- Monolite parallelepipedo omogeneo di 3,0 × 0,40 × 0,32 m; volume 0,384 m³ e densità circa 2.604 kg/m³ per massa 1.000 kg. Corpi con inerzia coerente, spigoli e base chiaramente distinguibili; inizialmente disteso sulla superficie.
- Pali cilindrici di legno di varie lunghezze e diametri, con quantità finita (es. 8 pali da 2 m, 6 da 4 m, 4 da 6 m; diametri iniziali nell'intervallo 0,12–0,24 m). Parametri iniziali modificabili dopo test di fattibilità, senza concedere risorse illimitate.
- Corda vegetale in spezzoni o matassa a lunghezza totale finita (es. 80 m); diametro, densità lineare, rigidità, carico di rottura e riduzione per legature espliciti. Taglio/giunzione con conservazione della lunghezza, nessuna generazione gratuita.
- Terra scavabile in quantità finita data dall'area e dalla profondità consentita; nessuna terra creata dal nulla.
- Quattro lavoratori; nessun quinto agente implicito, forza infinita, gru nascosta o intervento gratuito della UI.
- Utensili manuali di scavo considerati disponibili implicitamente ai lavoratori; non sono componenti strutturali aggiuntivi.
- Una zona di destinazione ben visibile di alcuni metri quadrati, a distanza modesta. Definire inizialmente l'obiettivo come erigere il blocco con base nella zona (se necessario, posizione vicina per limitare la traslazione). Mostrare «Metti in piedi il monolite» e il numero di lavoratori disponibili, non la soluzione.

La stessa massa e geometria devono reagire allo stesso modo a contatti, forze e ancoraggi indipendentemente da missione, posizione e stato della progressione.

## 4. Architettura e simulazione unificata

Separare modelli matematici puri da adapter Havok, stato del mondo, comandi, rendering e UI. Schema indicativo:

    src/
      physics/       runtime, corpi, contatti, scheduler, telemetria
      science/       materiali, statica, resistenza, corde, terreno, lavoro
      terrain/       griglia, scavi, trasporto, colliders, cedimenti
      construction/  entità, connessioni, legature, ancoraggi
      labor/         lavoratori, compiti, forze, fatica, tempi
      world/         stato unificato, scena, rendering, reset
      gameplay/      scenario monolite, obiettivo, valutazione
      input/         interazione 3D, mouse, touch
      ui/            HUD, comandi, strumenti, feedback
      persistence/   snapshot e migrazioni

Adattare ai moduli esistenti senza duplicare responsabilità. Entità persistenti con ID, geometria, materiale, massa, pose e stato di danno. Connessioni con riferimenti locali alle entità, punti e direzioni di applicazione, legge costitutiva, limiti e stato. Lo stesso stato genera mesh, corpi, collider e risultati; no copie divergenti. Definire unità SI: 1 unità = 1 m, kg, s, N, Pa, J, W, rad; g = 9,81 m/s². Assi e convenzioni dichiarati.

Havok gestisce gravità, contatti, urti, inerzie e dinamica dei corpi rigidi. Non assume automaticamente deformazione, frattura, geotecnica o corde realistiche. Modelli dedicati integrano tali effetti solo dove necessario; evitare doppia applicazione di forze, reazioni o energia. Non usare interpolazioni di trasformazione per imitare una forza durante l'esecuzione.

Passo fisso nominale 1/60 s; prove con passi più piccoli e convergenza. Definire ordine esplicito: acquisire azioni → aggiornare compiti e comandi di terreno → valutare forze e vincoli → applicare forze/impulsi → avanzare solver → leggere contatti e reazioni → aggiornare danni/cedimenti e accodare modifiche → valutare obiettivo → pubblicare stato grafico. Verificare che hook e stepping effettivi corrispondano al modello; non contare due volte lo stesso passo. Modificare topologia e collider soltanto fra passi sicuri. Limitare catch-up, sospendere tab in background, supportare pausa e singolo passo. Non promettere determinismo bit-per-bit tra piattaforme.

Prima di implementare la fisica avanzata, fare uno spike sulle API disponibili per forze a punti, reazioni dei giunti, impulsi di contatto, filtraggio, sleep/wake, heightfield e sostituzione di shape. Se non è possibile leggere una reazione, usare un modello dedicato calibrato o limitare e dichiarare il caso supportato; non inventare forze a partire dal colore o dalla pose. Verificare il comportamento con rapporto di massa tra monolite, pali e corde; evitare aggiustamenti che cambiano artificialmente i pesi.

## 5. Materiali, contatti e rottura

Catalogo fisico versionato nei dati. Ogni materiale ha densità, proprietà elastiche ove modellate, resistenze coerenti con il modo di carico, coefficienti di attrito (preferibilmente per coppia di superfici), restituzione, e note di provenienza/variabilità. Il legno è anisotropo: almeno distinguere lungo e trasversalmente alla fibra; la corda non resiste a compressione; pietra forte a compressione ma meno a trazione. Non assegnare HP arbitrari o una singola resistenza universale. Valori iniziali plausibili per materiali generici, documentati come ipotesi e non certificazioni. L'attrito statico/dinamico dipende dalle superfici, dalla forza normale e dalla combinazione configurata nel solver; verificare il criterio di innesco dello scorrimento. Non applicare un secondo attrito tangenziale se quello del solver è già sufficiente.

Massa da densità × volume e inerzia coerente. Per pali e connessioni prevedere:
- sforzo normale N/A; flessione M*c/I; taglio secondo modello appropriato; instabilità di aste compresse (Euler Pcr = pi²*E*I/(K*L)² come modello ideale, K dipendente dai vincoli, con limiti di validità); eventuale torsione se necessaria.
- sezioni geometriche reali (per sezione circolare A = pi*d²/4, I = pi*d⁴/64). Una lunghezza maggiore può aumentare il braccio ma ridurre la stabilità. Controllare interazioni fra sollecitazioni o usare un criterio conservativo dichiarato.
- rappresentazione macroscopica: trave rigida con compliance/segmentazione opzionale e rottura legata alle sollecitazioni calcolate. Se si supportano solo alcuni schemi di carico, documentarli e impedire che combinazioni non supportate passino come valide; non affermare di aver risolto un FEM generale.
- ottenere carichi da forze note e reazioni/impulsi misurabili, con filtraggio in tempo fisico e trattamento separato degli urti. Non confondere N e Pa o impulso e forza. Per reti iperstatiche, non sommare semplicemente forze ignorando le reazioni: usare modello elastico discreto o equivalente validato.
- superata una soglia coerente, rompere il collegamento o suddividere il palo in frammenti con massa e velocità coerenti, aggiornare i collider e lasciare che la gravità determini gli effetti. Nessun sostegno invulnerabile, salvo confini fuori dall'area di gioco.
- pietra: almeno resistenza a compressione di contatto con area effettiva stimata e criterio semplificato di danno da urti; frattura di pietra come sottosistema calibrato se i carichi del prototipo la rendono rilevante. Non fingere una simulazione completa di propagazione delle cricche. Il blocco danneggiato in modo critico non soddisfa l'obiettivo.

Test quantitativi: massa e inerzia, slittamento su piano inclinato con angolo di innesco circa arctan(mu_s), asta in compressione, trave su due appoggi con carico centrale (Mmax = F*L/4), rottura corda e differenza tra palo sottile e spesso. Testare valori appena sotto/sopra soglia e sensibilità a passo temporale. Separare limiti del modello da difetti di implementazione.

## 6. Corde, legature e strutture libere

Il giocatore deve poter scegliere i punti di attacco in 3D sulle superfici, non soltanto porte predisposte. Pali appoggiati o infilati nel terreno, accostati, legati tra loro, utilizzati come fulcri, leve e rulli. Gli ancoraggi devono avere posizione, geometria, portanza, profondità e resistenza; un punto vuoto nell'aria o il terreno generico non può essere un ancoraggio infinito. Le legature devono consumare corda e avere capacità limitata, slittamento/rottura secondo un modello dichiarato. Consentire più connessioni sulla stessa entità e percorsi di corda con punti intermedi fisici.

Implementazione progressiva:
1. Corda tesa/lasca tra due punti di attacco locali con lunghezza a riposo L0, allungamento e tensione non negativa. Modello unilaterale elastico-smorzato o vincolo di distanza unilaterale con misura della reazione, scelto dopo spike. Niente forza di spinta; applicare tensione uguale e opposta ai punti, incluse coppie; limite di rottura dipendente da sezione e legature. Se modello elastico, k = E*A/L0 (o curva calibrata per corda intrecciata), energia elastica e smorzamento non negativi; gestire rigidità con substep/solver appropriato senza clamp energeticamente scorretto.
2. Corda instradata tramite guide fisiche/pali e punti intermedi definiti dal giocatore. Modello di lunghezza totale, deviazione e reazione sulle guide, attrito se supportato, nessun vantaggio meccanico gratuito. Non far attraversare corde tese attraverso pietra/legno/terreno: gestire contatti o rifiutare i percorsi geometricamente invalidi con feedback. Esplicitare limiti di avvolgimento e auto-collisione; non promettere una corda deformabile generale.
3. Legature e connessioni fra pali: giunti con gradi di libertà e resistenza limitati, attacchi verificati geometricamente. Una struttura deve reggersi per i propri contatti e vincoli. Non trasformare strutture in singoli corpi invulnerabili o fissare automaticamente i pali al mondo.
4. Ancoraggi nel suolo e loro estrazione/rotazione in funzione di profondità, superficie di contatto, terreno e carico. Il cedimento libera la connessione o sposta l'ancoraggio. La rimozione del terreno deve influenzare immediatamente gli ancoraggi.

Le geometrie visibili delle corde devono riflettere lunghezza, tensione e percorso fisico; una corda lasca può avere forma approssimata, non simulazione integrale delle fibre. I test verificano corda lasca senza trazione, trazione in entrambe le estremità, carico su rinvio, lavoro/energia, rottura, rilascio, perdita di ancoraggio e assenza di intersezioni non supportate.

## 7. Ambiente interattivo: terreno come materiale e risorsa

Obbligatorio nel prototipo: scavare, trasportare, depositare, livellare, accumulare e compattare terra; usare il terreno come rampa, fossa, sostegno, fulcro, trincea e ancoraggio. Il blocco e tutti i corpi devono reagire alle modifiche. Un cumulo non è soltanto una mesh decorativa.

### Rappresentazione

Heightfield dinamico con griglia regolare e coordinate mondo coerenti, risoluzione iniziale 0,15–0,25 m da profilare (area 24 m). Stato del suolo per cella/colonna con altezza, massa solida, densità apparente, materiale e compattazione; estensibile a strati. Modello di superficie singola: non permette gallerie, cavità coperte, sottosquadri o tetti di terra; limite esplicito. Non introdurre voxel volumetrici fino a quando un problema reale richieda tale rappresentazione.

Una sola fonte di dati genera mesh, normali e shape di collisione. PhysicsShapeHeightField è documentato, ma mutabilità live e costo di rebuild vanno verificati sulla versione installata. Alternativa: ricostruzione delle shape per tile in batch, evitando seam/discontinuità; non assumere aggiornamento automatico della collisione modificando i vertici. Rigenerare collider solo ai confini dei passi, svegliare i corpi interessati e lasciare che cadano sotto gravità dopo una rimozione. Evitare sollevamenti magici o compenetrazioni quando si aggiunge terra vicino a un corpo: validare spazio disponibile, depositare progressivamente o ridistribuire. Il rendering non deve anticipare una superficie collisionale diversa senza indicazione di preview. Scavi e accumuli sono operazioni nel tempo simulato.

### Modello del suolo

- Materiali iniziali: terreno granulare e terreno più coesivo, oppure un solo tipo ben caratterizzato con due stati di compattazione se necessario per ridurre complessità. Parametri: densità apparente, attrito interno/superficiale, coesione, capacità portante, angolo di riposo per terreno incoerente, compattazione; umidità come parametro fisso iniziale, non simulare infiltrazione. Non confondere attrito interno con attrito pietra-terra.
- Conservazione della massa: scavo sottrae massa dal terreno, la trasferisce a carico trasportabile/scorta locale e deposito la restituisce. Volume = massa/densità apparente. La compattazione può ridurre volume senza cambiare massa; vietare massa negativa e conteggiare anche materiale in transito. Nessuna modifica gratuita dell'altezza.
- Stabilità dei pendii: rilassamento conservativo tra celle vicine quando una pendenza supera il limite del materiale. Per sabbia/terreno incoerente, differenza di quota critica circa distanza*tan(phi). Per coesione, modello di stabilità distinto o dichiarare intervallo di validità; non usare un angolo di riposo universale per pareti coesive. Trasferire massa verso valle, con velocità finita e convergenza controllata; il rilassamento non deve produrre massa, oscillazioni infinite o innalzare energia potenziale senza lavoro. Nessuna simulazione granulo per granulo.
- Portanza: stimare carico normale e area effettiva di appoggio da contatti o da un'approssimazione geometrica validata. Usare pressione q = F/A, capacità portante e legge di cedimento calibrata con compattazione. Reagire a pressioni eccessive con abbassamento e ridistribuzione/compattazione di terreno, aggiornando i contatti. Non attribuire a una sola cella l'intera forza quando il carico è distribuito; nessun cedimento artificiale per semplice presenza di un corpo. Separare impatto transitorio e carico persistente. Il prototipo non è un calcolo geotecnico certificato.
- Attrito di superficie e cambi di materiale: testare pietra/legno su terra, pendenza, scorrimento e contatti dopo deformazione; se Havok non supporta materiali distinti per triangolo, adottare tile/shape omogenee o modello esplicito validato, non duplicare l'attrito.
- Scavo vicino a sostegni, ancoraggi e monolite: rimozione progressiva del supporto, reazione fisica e possibile collasso. Una fossa può modificare la traiettoria, il braccio delle forze e l'appoggio finale. Valutare stabilità anche dopo la cessazione dei lavori.
- Separare dislivello naturale da volume scavabile e profondità minima del dominio; nessuna terra infinita sotto il piano.

Test obbligatori: conservazione massa dopo scavo/deposito e compattazione; frana conservativa di un cumulo incoerente; pietra che cade quando viene rimosso l'appoggio; palo che cede o viene estratto; portanza maggiore dopo compattazione con parametri coerenti; stesso carico su area piccola e grande; corpo che collide con la rampa nuova e non con la superficie precedente; nessun salto artificiale durante rebuild; regressione sui confini tra tile.

## 8. Manodopera: quattro agenti fisici

I quattro lavoratori sono risorse, non cursori a forza illimitata. Rappresentarli con modelli semplici, posizione, massa/aderenza, portata, velocità, forza di picco e sostenuta, potenza, fatica/recupero. Parametri ergonomici illustrativi da documentare e calibrare (ad esempio forza sostenuta circa 150–250 N per lavoratore e picco breve maggiore; non valori universali). Forza effettiva limitata dalla direzione, postura semplificata, aderenza, supporto e disponibilità. Un agente che tira una corda deve avere una posizione e reagire al carico; se usa controllo cinematico, impedire che esso diventi un motore infinito tramite modello di trazione/reazione/contatto. Limitare anche la potenza F·v e lavoro accumulato; a velocità zero non inferire fatica nulla. Fatica indicativa e recupero coerenti col tempo; non aggiungere complessità fisiologica.

Compiti generici assegnabili: raggiungi posizione, tira una corda da un punto in una direzione, spingi/applica una forza su un punto accessibile, mantieni una posizione entro capacità, trasporta pali o terra, scava una zona, deposita e compatta. Lavoro simultaneo di agenti differenti; uno stesso lavoratore non può svolgere due compiti. Compiti di squadra per masse trasportabili entro capacità. Percorsi raggiungibili, collisioni con ostacoli e vincoli di pendenza (pathfinding semplificato aggiornato dopo modifiche del terreno); niente trazione da una posizione irraggiungibile. Evitare intersezioni degli agenti col monolite. Rischi di caduta/urto rappresentati da stop/ritiro e perdita di controllo, senza necessità di violenza grafica.

Il giocatore pianifica e comanda, non trascina il monolite con mouse. Scavo e trasporto richiedono tempo e capacità finiti, ma supportare accelerazione del tempo senza alterare le leggi (più passi fisici, non forze maggiorate). Non far scavare sotto carichi o in zone pericolose senza gestione esplicita del rischio; permettere modifiche del sostegno attraverso zone accessibili. Compiti possono essere interrotti o riassegnati durante simulazione.

## 9. Interfaccia e controllo

Camera orbitale/pan/zoom attorno al cantiere con vista libera, visibilità degli attacchi, sezioni/occlusione quando utile; nessun avatar obbligatorio. Mouse/tastiera e touch: selezione, rotazione camera, zoom, menu contestuale minimale, anteprime per posizione/punto di attacco, direzione di forza e zone di scavo. Distinguere gesti della camera e azioni. Oggetti piccoli selezionabili anche su smartphone.

Pannello essenziale: obiettivo, 4 lavoratori, materiali rimasti, comandi di pausa/esecuzione/velocità, reset. Strumenti contestuali: seleziona lavoratore/compito, lega/slega, taglia corda, sposta/ruota pezzo tramite lavoratori, scava/deposita/compatta. Consentire punti liberamente scelti con snap facoltativo e precisione assistita, non socket che prescrivono la soluzione.

Modalità pianificazione in pausa: ghost e ordini modificabili senza effetti fisici; al play gli agenti eseguono gli ordini e gli oggetti si muovono solo per azioni fisiche. Non consentire teletrasporto di carichi, pali già sotto sforzo, modifica istantanea di terreno o accorciamento di una corda tesa gratuitamente. Allestimento iniziale ammesso solo per materiali non impegnati e in area accessibile, con costo di trasporto rispettato. Pausa e ripresa mantengono lo stato; reset/undo tramite snapshot coerenti del mondo, non manipolazioni che aggirano limiti. Nessun modo di far apparire un sostegno dentro il monolite.

Feedback osservabile: corda si tende, palo si flette (se modellato) o si rompe, terreno cede, lavoratore slitta o si ferma; indicare la causa in modo breve e contestuale. Strumenti di analisi opzionali: metro, angolo, massa, forza, tensione, pressione di contatto stimata, vettori, baricentro, energia e tempo. Non sommergere il giocatore di formule; taccuino scientifico facoltativo solo quando utile. Nessun tutorial che svela la soluzione del monolite; tutorial di soli comandi su oggetti neutri.

Estetica provvisoria stilizzata ma leggibile: terreno con texture semplice, pietra distinta dal legno, corde visibili, lavoratori chiaramente identificati, luci e ombre che aiutano a giudicare profondità e contatto. Niente pannelli che sostituiscono il mondo 3D con un esercizio numerico.

## 10. Criteri fisici di missione

Obiettivo: il monolite raggiunge posizione verticale, appoggia sulla propria base in zona destinazione ed è stabilmente eretto senza essere sostenuto da lavoratori o corde attivamente in trazione. Ammessi terreno di rincalzo, base e sostegni passivi permanenti se effettivamente stabili e risorse contabilizzate; il monolite non può essere sospeso. Parametri iniziali: deviazione dalla verticale <= 3°, velocità lineare < 0,03 m/s e angolare < 0,02 rad/s per almeno 10 s di tempo simulato; contatto portante con terreno/base, nessuna frattura critica. Verificare che non sia sospeso o mantenuto in piedi da un vincolo invisibile. Dopo cessazione dei lavori, simulare ulteriore assestamento e controllo della stabilità; eventuale perturbazione di test interna non deve diventare una condizione arbitraria del gameplay.

Valutatore indipendente dalle azioni, ordine, numero o posizione dei pali e identità delle corde. Legge stato fisico e risorse; nessuna whitelist di configurazioni, nessun flag «leva corretta». Condizioni del successo visibili e comprensibili: monolite in piedi e stabile.

Validare internamente almeno due strategie sostanzialmente differenti, senza inserirle come soluzioni predefinite. Esempi di famiglie da esplorare: sollevamento progressivo con leve e sostegni; scavo/terrapieno con rotazione controllata e corde; strutture di sollevamento assemblate con legature. Queste sono ipotesi da dimostrare con geometria, forze, lavoro e disponibilità reali: non garantirne la riuscita a priori. Dimostrare anche almeno tre fallimenti fisicamente distinti: trazione diretta insufficiente, cedimento di palo/corda/ancoraggio, instabilità del terreno. Aggiungere una prova di configurazione non preparata dal codice (sessione libera di un tester). Non tarare il solver per far vincere una soluzione esatta. Se nessuna strategia funziona, correggere modello/risorse esplicitamente sulla base di calcoli, non introdurre eccezioni.

## 11. Milestone e gate di verifica

Ogni milestone produce un incremento eseguibile nel browser, test riproducibili, documentazione delle ipotesi, risultati e limiti. Non saltare i gate. Usare commit piccoli e CI. I test automatici non sostituiscono la sessione manuale di gameplay. Riferire le prove non eseguite.

**M0 — Audit e spike.** Verificare baseline precedente, capacità effettive Havok (forze, contatti, vincoli, terreno), benchmark semplice su rapporti di massa e aggiornamento collider. Documentare decisioni, alternative e limiti. Creare branch di lavoro e ingresso nuovo sandbox. Gate: scena avviabile e prove minime di API realmente eseguite.

**M1 — Cantiere e manipolazione.** Un solo mondo 3D con monolite, pali, suolo iniziale, camera, selezione, pausa, comandi e visualizzazione delle forze. Collisioni, masse, attrito, rotolamento e contatti coerenti; niente slot. Gate: test caduta, scorrimento, leva elementare, reset e touch di base.

**M2 — Materiali e connessioni.** Catalogo, forze e momenti, modello delle aste, giunti e legature limitati, rottura osservabile, test di trave e instabilità. Corde unilaterali, rinvii e percorsi validi, rotture e bilanci. Gate: risultati quantitativi e confronto con casi analitici; non proseguire con sostegni invulnerabili o corde che spingono.

**M3 — Terreno vivo.** Heightfield da stato fisico, scavo/deposito/livellamento/compattazione, massa conservata, portanza e cedimento, rilassamento pendii, aggiornamento collider e ancoraggi. Prima test in scena isolata, poi interazione con monolite e pali. Gate: scavo sotto un carico provoca caduta, cumulo frana, pressione modifica terreno, ancoraggio cede, collisioni concordano con rendering. Nessun terreno solo grafico.

**M4 — Manodopera.** Quattro agenti, compiti e limiti di forza/potenza/aderenza, scavo e trasporto a tempo, trazione su corde, applicazione di forze e sostegni. Integrare UI di assegnazione e interruzione, fatica semplificata. Gate: impossibilità di forza gratuita, quantità e tempo coerenti, prova con più agenti simultanei.

**M5 — Integrazione e missione.** Unificare tutti i sistemi nello stesso stato, introdurre obiettivo e valutazione generica, salvare e ripristinare mondo, rendere utilizzabile da mouse/touch. Verificare due famiglie di soluzioni, tre fallimenti distinti e prova libera non scriptata. Gate: sessione completa realmente giocata, non animazione o test che inserisce direttamente la posa finale. Registrare risorse, lavoro, eventi e condizioni di stabilità.

**M6 — Robustezza, grafica e consegna.** Profilazione, ottimizzazione, accessibilità, leggibilità, test su browser desktop e smartphone reale se disponibile. Build statica, screenshot/video di sessioni reali, documentazione e report. Rilasciare solo dopo accettazione tecnica; non deployare in automatico. Se un gate non è superato, riportare il problema, mantenere il lavoro e non dichiarare il prototipo completo.

## 12. Test, prestazioni e persistenza

Vitest: modelli puri (materiali, tensione, lavoro, energia, massa, pendii, portanza, stabilità); test analitici con tolleranze motivate, casi limite e proprietà (massa conservata, tensione >= 0, forza interna uguale/opposta, energia non creata, unità coerenti). Playwright: integrazione browser con WASM e WebGL 2 reale quando possibile, test e2e di comandi e scene, replay di azioni generiche, mai teletrasporto della posa finale. Controllare rendering e collisione, reset ripetuti, salvataggi, gestione del tab e regressioni. Registrare baseline e tolleranze su diverse risoluzioni e passi. Non confondere test del modello puro con test del solver. Usare fixture di laboratorio interne, non minigiochi nel prodotto.

Budget indicativo: area limitata, griglia e chunk dimensionati dopo misura, circa 60 corpi dinamici attivi nella prima configurazione più eventuali frammenti, collider semplici, batch di rebuild, limiti espliciti sulle corde/connessioni. Non ridurre qualità fisica al variare della grafica senza documentazione; mantenere passo fisso e ridurre qualità visiva o velocità di simulazione se necessario. Obiettivi indicativi 60 fps desktop e 30 fps mobile; non affermare di averli raggiunti senza profilazione su hardware. Misurare separatamente frame time, tempo physics, aggiornamenti suolo e memoria. Usare worker solo dopo benchmark e con sincronizzazione esplicita. Evitare simulazione FEM/DEM generale e voxel ad alta risoluzione nel primo prototipo.

Salvataggio IndexedDB o infrastruttura esistente se adeguata: schema versionato, terreno (masse/densità/quote), scorte, corpi, velocità, legature, lavoratori, compiti, fatica, danni e tempo. Non serializzare handle Havok; ricostruire e validare; documentare limiti nel ripristino di vincoli dinamici e preferire snapshot in pausa/stati stabili. Reset riproduce scenario iniziale. Non lasciare corpi, shape, observer o worker orfani. Nessun account o rete obbligatoria durante la sessione; nessuna promessa offline all'avvio senza service worker.

## 13. Definizione di completato e documentazione

Il prototipo è accettabile se si può liberamente interagire con materiali, corde, strutture, lavoratori e terreno nella stessa scena, e le azioni fisiche producono effetti verificabili anche quando non conducono al successo. Le risorse non sono astratte statistiche, non compaiono gratis, non si trasformano in soluzioni automatiche. Almeno due strategie distinte funzionano senza regole specifiche per soluzione. Il giocatore vede perché un tentativo fallisce. Il cantiere funziona su browser con input desktop e touch. Il gioco non mostra i precedenti minigiochi come percorso obbligatorio.

Consegnare README aggiornato con comandi riproducibili (npm ci, dev, typecheck, lint, test, build, test:physics, test:e2e se già presenti), AGENTS.md allineato, docs/physics-models.md con equazioni, unità, fonti dei parametri, ipotesi e limiti (compresi casi non simulabili), docs/milestones.md con risultati nuovi distinti da quelli precedenti, e report con test positivi/negativi, procedure di riproduzione, metriche, piattaforme effettivamente testate e rischi aperti. Documentare i parametri del cantiere in dati leggibili. Non dichiarare realismo ingegneristico completo; non usare risultati del gioco come indicazioni per sollevamenti reali.

## 14. Mandato per Codex

Implementare per milestone e validare prima di estendere. Il nucleo è la simulazione integrata, non la costruzione di molte missioni. Iniziare con M0 e M1, poi affrontare materiali, terreno, corde e lavoro umano sulla base dei risultati misurati. Se un modello è troppo costoso o non supportato dall'API, proporre e testare un'approssimazione macroscopica dichiarata che conservi il significato fisico; non sostituire interazioni con animazioni o script di successo. Non reintrodurre quiz, slot, risposte numeriche obbligatorie o meccanismi prefabbricati come scorciatoia. Le nuove missioni verranno progettate soltanto dopo la validazione del monolite.

Principio guida permanente: **il gioco definisce un problema reale e mette a disposizione risorse finite; il giocatore inventa la soluzione, e sono le leggi della fisica del mondo a determinare se funziona.**
