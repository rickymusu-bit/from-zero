# Verifica del cantiere del monolite

La base è `ccec24c` sul branch `codex/from-zero-prototype`. Il [registro storico](milestones-historical.md) riguarda il precedente prototipo. Su questa base sono stati rieseguiti installazione da lockfile, typecheck/build, lint e 14 test unitari.

## M0 · Audit e spike

Gate verificato in Chromium 156 su Linux x86_64, WebGL 2 con SwiftShader, Node 24.22.3. La build sotto `/from-zero/` apre direttamente il cantiere. Sette test browser passati, compresi WASM in dev/build, frame rate ridotto, assenza di WebGL e i due passi del banco. Riproduzione con `npm run build` e `npm run test:physics -- --reporter=line`. Le misure grezze sono anche negli allegati Playwright.

| Grandezza misurata | 1/60 s | 1/120 s |
| --- | ---: | ---: |
| Δω, cubo con 12 N a 0,5 m (rad/s) | 0,3000 | 0,1500 |
| Impulso verticale al giunto con 10 kg (N·s) | 1,634 | 0,816 |
| Impulso massimo di un evento, caduta della pietra (N·s) | 590,3 | 592,4 |
| Quota del carico 100:1, ideale 0,400 m | 0,379 | 0,395 |
| Quota della pietra sul piano (m) | 0,1601 | 0,1600 |
| Quota dopo modifica in RAM (m) | 0,1601 | 0,1600 |
| Quota dopo rebuild e wake (m) | −0,3399 | −0,3400 |
| Mediana di 12 rebuild di 14.641 campioni (ms), un run | 0,2 | 0,2 |

La prova respinge l’ipotesi di una heightfield mutabile in-place e quantifica l’errore sotto forti rapporti di massa. Il caso con filtro disabilita il contatto e cade sotto −2 m, il controllo non filtrato si addormenta sul piano. Il confronto con la reazione mg Δt usa una tolleranza assoluta di 0,05 N·s. Limite per la penetrazione dell’appoggio di benchmark 3 cm. Il protocollo non misura il frame rate su GPU fisica.

[Decisioni sui modelli](physics-models.md)

## M1 · Cantiere e manipolazione

La riesecuzione della baseline su Chromium di sistema ha superato anche i 32 test browser storici (22 di integrazione e 10 end-to-end). Nel nuovo ramo l’ingresso è il cantiere, con selezione per superficie, camera libera, passo singolo, pausa, accelerazione, reset e vettori di peso e spinta.

Misure ottenute applicando lo stesso protocollo in due mondi Havok indipendenti. La caduta parte da y = 3 m. I piani inclinati usano lo stesso modello di pietra e di palo del gioco. La leva è un palo libero con contatto su un fulcro piano largo 0,10 m. Si applicano 80 N verso il basso per 0,15 s con braccio di 0,90 m. Invertendo il lato della spinta si inverte il moto dell’estremità osservata. Il fulcro è una fixture del laboratorio.

| Misura | 1/60 s | 1/120 s |
| --- | ---: | ---: |
| Quota della pietra a 0,5 s, analitica 1,774 m | 1,765 m | 1,770 m |
| Quota a 3 s, attesa 0,160 m | 0,1599 m | 0,1600 m |
| Pietra su pendenza di 25°, percorso a 1 s | 0,70 mm | 0,18 mm |
| Pietra su pendenza di 34°, percorso a 1 s | 0,571 m | 0,517 m |
| Palo su pendenza di 10°, percorso a 1 s | 0,539 m | 0,537 m |
| Velocità del palo / r·ω a 1 s | 1,082 / 1,100 m/s | 1,082 / 1,096 m/s |
| Leva, alzata al capo opposto | +0,190 m | +0,180 m |
| Leva, abbassamento invertendo il punto | −0,174 m | −0,166 m |
| Quota del carico sul supporto da 0,2 kg, attesa 0,400 m | 0,2001 m | 0,2000 m |

**Limiti osservati.** La soglia teorica pietra–terra di 28,8° cade fra le due inclinazioni provate. Lo scorrimento sopra soglia è sensibile al passo. A 120 Hz, leggendo la pietra a 1 s dal rilascio, si osserva ancora un transitorio a 0,233 m. Il test di riposo campiona a 3 s e richiede anche velocità inferiore a 0,01 m/s. Nel caso estremo 5.000:1 l’appoggio leggero perde praticamente l’intera altezza utile a entrambi i passi. Il test usa un supporto rigido della stessa geometria di quello da 10 kg per isolare il rapporto di massa. Quel risultato sconsiglia di discretizzare la futura corda in segmenti rigidi leggeri senza una nuova validazione.

**Tolleranze.** Per la caduta a 0,5 s sono ammessi 6 cm tra integrazione discreta, smorzamento e soluzione continua. A riposo sono ammessi 5 mm. Sulla pendenza bassa sono ammessi 3 cm di assestamento, su quella alta sono richiesti almeno 20 cm di scorrimento. Nel rotolamento lo scarto fra v e r·|ω| deve essere inferiore a 0,08 m/s. Nella leva i due segni devono risultare opposti e superare 8 cm in modulo.

**Sessione manuale.** In Chromium grafico con SwiftShader sul desktop Linux, selezione di un punto sulla superficie del primo palo da 2 m, spinta e passo singolo. Dopo 0,017 s il pannello indicava 11,8 kg, 0,25 m/s, peso 115 N e spinta 180 N da parte del secondo lavoratore. La rotazione della camera ha mantenuto la selezione. La verifica manuale ha permesso di correggere la registrazione del picking Babylon nella build. La suite ripete ora anche il click/tap sul canvas. Il browser Cloud predefinito mostrava il messaggio per WebGL 2 indisponibile. La sessione grafica riuscita ha usato il renderer software esplicito.

**Ambito verificato.** Chromium 156 desktop e profilo touch Pixel 7 emulato, inclusi comandi da schermo, punto fuori portata, pausa con ordine pendente, scheda nascosta simulata e reset. Nel test separato di lifecycle si ricreano cinque cantieri, ciascuno con 24 corpi, e si controllano il conteggio dei corpi e delle mesh dopo il rilascio. Smartphone fisici, Safari, prestazioni GPU e giocabilità della missione completa restano da verificare nelle tappe dedicate. La build mantiene l’avviso Vite sulla dimensione del chunk del motore.

Per ripetere i gate eseguire i comandi del [README](../README.md). I test di integrazione allegano le misure JSON al report Playwright e le stampano nel log. Il registro conserva i risultati dello spike iniziale e del nuovo scenario separatamente.

**Esito M1.** Passati typecheck, lint, build statica, 2 test Vitest, 10 test browser di integrazione e 4 end-to-end. Gate di caduta, scorrimento, leva, reset e touch superati per il perimetro descritto.

## M2 · Materiali e connessioni

**Esito.** Superato il gate per le corde a trazione, le legature e la resistenza dei pali nel modello a due sezioni rigide. Il cantiere usa i medesimi componenti del banco prova. Il giocatore sceglie punti, percorso e lasco sulle superfici degli oggetti. Le configurazioni dei test sono riproduzioni di carichi noti.

**Misure in browser.** Babylon.js 9.39.0 e Havok WASM 1.3.14, Chromium con WebGL 2 software. Ogni colonna corrisponde a un’esecuzione separata con il passo fisico indicato.

| Prova | Riferimento | 60 Hz | 120 Hz |
|---|---:|---:|---:|
| Momento al centro di un palo di 4 m su due appoggi distanti 3,6 m, carico centrale di 600 N più peso proprio | 632,31 N·m | 636,29 N·m | 636,14 N·m |
| Reazione assiale a compressione a 0,97 del carico critico di Eulero | −13.703 N | −13.703,46 N | −13.703,42 N |
| Reazione di una legatura con due forze opposte da 500 N | 500 N | 500,00 N | 500,00 N |
| Trazione della corda prima del recupero del lasco | 0 N | 0 N | 0 N |
| Trazione di picco dopo il recupero del lasco tra due corpi da 1.000 kg | sotto il limite del nodo di 1.368 N | 683,38 N | 694,42 N |
| Massimo di energia cinetica relativa ed elastica, corda singola | 62,5 J iniziali | 62,50002 J | 62,50002 J |
| Massimo di energia relativa, rotazionale ed elastica, due corde parallele | 10 J iniziali | 9,896 J | 9,960 J |
| Errore sulla variazione di velocità del rinvio mobile rispetto alla somma vettoriale delle due trazioni | < 0,000001 m/s | 0,00000033 m/s | 0,00000011 m/s |

Il confronto di flessione usa la media sull’ultimo mezzo secondo dopo un secondo di assestamento. Lo scarto è inferiore allo 0,7%, entro la tolleranza dell’8% per larghezza finita degli appoggi, contatti discreti e transitori. Per il rinvio anche il residuo della quantità di moto totale è risultato nullo alla precisione misurata. L’attacco eccentrico ha prodotto rotazione. Il piccolo eccesso nel bilancio della corda singola è circa 0,000015 J.

**Cedimenti osservati.** A entrambi i passi la trave ha ceduto aumentando il carico di 4.000 N/s. Le due metà sono cadute, con massa totale di 23,524 kg e salto di velocità nullo al rilascio del giunto. La prova assiale segue l’asse del palo durante il moto. Il palo ha retto al 97% della soglia di Eulero di 14,13 kN e ha ceduto al 105%. Sovraccaricando la corda, la trazione richiesta al passo di rottura era 1.440 e 1.374 N. La legatura ha ceduto sopra la propria capacità di 2.736 N. Il banco ha riprodotto sia lo slittamento di un avvolgimento assiale sia l’interruzione del percorso per un ostacolo mobile. Dopo il rilascio erano di nuovo disponibili tutti gli 80 m di cordame in spezzoni. Una giunta impegna 0,36 m di sovrapposizione.

**Sensibilità e limiti.** Il momento quasi statico converge nei due passi provati. La velocità di un frammento al cedimento in flessione varia invece da 1,70 a 0,85 m/s. La traiettoria successiva va interpretata qualitativamente. La prova assiale verifica il criterio di Eulero con fattore di lunghezza efficace 2, senza risolvere la forma postcritica. Il legno può spezzarsi nella sezione centrale. Un carico locale oltre il limite risolvibile arresta la simulazione con una diagnosi. Per la pietra, una caduta da 2 cm di luce libera ha dato un indicatore d’urto di 20 e 27 J, sotto la soglia di 125 J. Una caduta con centro a 3 m ha dato 3.883 e 5.008 J e ha segnalato un danno critico. L’indicatore dipende dal passo e la frattura interna della pietra resta irrisolta. Il modello considera la corda priva di massa dinamica, con rinvii ideali e verifica discreta degli ostacoli sulla linea media. [Equazioni, parametri e limiti geometrici](physics-models.md)

**Verifica interattiva.** In Chromium grafico è stata montata una corda passante su tre pali scelti nel cantiere. Con 0,05 m di lasco, al primo passo sono stati impegnati 3,79 m di corda compresi gli avvolgimenti. Il pannello indicava 76,21 m liberi e 0 N. Le prove automatiche verificano anche l’ordine in pausa, il recupero, il taglio, la giunzione e il reset da desktop e touch emulato. Cinque ricostruzioni del cantiere verificano il rilascio dei 42 corpi e delle mesh. L’hardware mobile fisico resta da provare.

**Riproduzione.** Con Node 24, seguire i comandi del [README](../README.md). Dopo la build, per i soli due banchi quantitativi usare `npm run test:physics -- --grep M2 --reporter=line`. Ogni banco stampa le misure JSON. La suite completa comprende 5 test unitari, 12 test di integrazione in browser e 6 end-to-end.

## M3 · Terreno vivo

**Ambito del gate.** Un solo suolo deformabile di 24 × 24 m sostiene pietra, pali e lavoratori. Scavo, deposito, livellamento, compattazione, frana e cedimento modificano la geometria di contatto. Il lavoratore porta fisicamente la terra fra due punti scelti dal giocatore. La verifica ha usato prima una scena isolata e poi l’ingresso normale del cantiere.

**Banco Havok.** Chromium con WebGL 2 software. Ogni colonna corrisponde a un’esecuzione indipendente. Le piastre partono ferme, hanno entrambe massa 1.000 kg e poggiano su materiale con portanza iniziale di 47,5 kPa. Il confronto con F/A riguarda il primo intervallo persistente su superficie piana.

| Grandezza misurata | 60 Hz | 120 Hz |
|---|---:|---:|
| Pressione su piastra da 1 × 1 m, attesi 9,81 kPa | 10,13 kPa | 10,07 kPa |
| Pressione su piastra da 0,25 × 0,25 m, attesi 156,96 kPa | 155,39 kPa | 155,38 kPa |
| Abbassamento del centro della piastra piccola a 3 s | 21,6 mm | 25,6 mm |
| Abbassamento della piastra grande | meno di 0,1 mm in modulo | meno di 0,1 mm in modulo |
| Quota del centro del blocco prima → dopo lo scavo di 0,32 m | +0,160 → −0,160 m | +0,160 → −0,160 m |
| Salto di velocità del blocco nel sostituire i collider | 0 m/s | 0 m/s |
| Deriva del palo in trincea con 2 N trasversali per 0,5 s | 0,041 mm | 0,027 mm |
| Spostamento con 100 N dopo aver rimosso la sponda | 1,17 m | 1,23 m |
| Estrazione di un secondo palo con sponde intatte e 260 N | 1,18 m | 1,14 m |
| Scarto massimo fra raycast e superficie triangolata, attraversando la giunzione di due porzioni | 0,55 mm | 0,55 mm |
| Rotolamento del palo sulla rampa costruita con terra scavata, a 0,8 s | 0,38 m | 0,40 m |

La rampa ha interrotto anche una campata preesistente che passava lungo una riga della griglia. Il collegamento è stato rilasciato nello stesso aggiornamento, recuperando gli 80 m di scorta. Il blocco di prova sulla rampa si trovava a circa 0,27 m di quota al campione di 0,8 s, contro circa 0,10 m che avrebbe avuto a riposo sul vecchio piano. La prova della trincea leggeva una profondità trasversale di circa 0,175 m e un tiro stimato di 67 N per semipalo. Con la sponda rimossa la stima scende a zero e l’ancoraggio si muove. Un tiro sufficientemente forte estrae anche il palo dalla trincea intatta.

**Frana e bilanci.** Aggiungendo 110 kg all’apice nel banco granulare, la quota passa da 1,214 a 0,271 m in 20 s. La variazione di massa misurata è 0 kg e l’energia potenziale cala di 575 J. Nella prova nel cantiere il quarto lavoratore scava 6 kg in 2 s, passa da 72 a 78 kg, percorre 1,81 m e deposita tutto il carico. Il fondo dello scavo scende di 6,0 cm. Il deposito raggiunge 6,6 cm, passa a 5,1 cm con la compattazione e a 4,5 cm con il livellamento. Il bilancio include il carico in transito. Il test richiede un errore inferiore a 0,000001 kg. Il deposito sotto il monolite e lo scavo fuori portata sono rifiutati.

**Prova manuale.** Dal pannello della build in Chromium grafico, il primo lavoratore ha scavato nel punto X −1,00 m, Z −1,25 m. Il carico è passato da 0 a 18 kg e il pannello indicava quota −0,160 m dopo il rilassamento. La prova ha anche evidenziato una texture stirata ai bordi delle porzioni. È stata corretta la ripetizione della texture sul terreno.

**Costo locale.** Nella sessione a 60 Hz gli aggiornamenti con almeno una porzione modificata hanno richiesto 3,1 ms di mediana e 15,8 ms al 95° percentile. A 120 Hz i valori erano 2,0 e 13,8 ms. La misura include ricostruzione delle mesh, sostituzione delle shape e risveglio dei corpi. Esclude il solver e il rendering del fotogramma.

**Limiti osservati.** La differenza fra i cedimenti delle due frequenze è circa 4 mm. I picchi successivi di pressione della piastra piccola sono sensibili alla discretizzazione mentre l’impronta perde contatto. Nella prima prova la stima dell’area dipendeva dal materiale grafico e sottostimava anche la piastra grande. Il campionamento ora usa direttamente i triangoli inferiori. Per evitare depositi dentro un corpo, si conserva spazio anche intorno ai vertici che contribuiscono alla sua superficie d’appoggio. Nel caso provato, un deposito a 0,50 m dal lavoratore era respinto e uno a 0,75 m era accessibile. L’ancoraggio verificato è un palo in trincea aperta. I corpi interamente sepolti, gli strati coesivi e le cavità richiedono un altro modello. Il trasporto risolve tratti diretti liberi. La verifica touch usa un profilo emulato, su hardware Linux.

**Riproduzione.** Con Node 24, seguire i comandi del [README](../README.md). Dopo la build, `npm run test:physics -- --grep M3 --reporter=line` esegue i due banchi temporali e il ciclo di lavoro. I risultati numerici sono nel log. Il workflow conserva i report JSON delle suite in directory separate. [Equazioni e parametri](physics-models.md#m3--terra-granulare-asciutta)

## M4 · Manodopera

Le misure sono state raccolte nel cantiere iniziale, con Chromium e Havok WASM, su due passi del solver. La prova aziona gli stessi ordini della UI. Dopo ogni esperimento il mondo viene ricreato.

| Misura | 60 Hz | 120 Hz |
|---|---:|---:|
| Impulso di reazione sul lavoratore per una spinta di 270 N | 4,509 N·s | 2,254 N·s |
| Residuo di quantità di moto sul sistema prima del contatto col suolo | 0,0113 N·s | 0,0056 N·s |
| Tiro massimo della corda fra lavoratore e monolite | 234 N | 229 N |
| Spostamento del monolite nei primi 1,5 s di tiro | 0,20 mm | 0,10 mm |
| Spostamento di un semipalo prendendo il capo di una corda già installata | 0,154 m | 0,168 m |
| Trasporto a due del palo da 2 m, sollevamento massimo medio dei punti campionati | 0,189 m | 0,228 m |
| Avanzamento lungo Z dello stesso palo dopo 3 s | 0,818 m | 1,163 m |
| Deviazione laterale per aggirare il monolite a piedi | 1,717 m | 1,718 m |
| Errore finale sulla destinazione dopo l’aggiramento | 4,8 mm | 2,6 mm |

**Tempo e lavoro.** Due operai scavano mentre gli altri sostengono e spingono pali. Tutti e quattro applicano forza nello stesso passo per 0,250 s a 60 Hz e 0,225 s a 120 Hz. Dopo 0,5 s entrambi gli scavatori hanno caricato 1,5 kg. Fermato il primo, il secondo raggiunge 3 kg a 1 s e, riassegnato al deposito, restituisce 2 kg nei successivi 0,5 s. La potenza massima misurata per operaio è 120 W. Un ordine in pausa lascia invariata la quantità di moto. Inclinando la spinta di −35° si misurano 155 N verso il basso. La reazione della prima spinta differisce dal valore nominale di meno dello 0,2% e il residuo sul sistema è circa lo 0,25% dell’impulso. Il banco unitario verifica anche un sostegno immobile che consuma riserva con lavoro meccanico nullo. Un secondo di riposo ripristina 45 J equivalenti.

**Corde e insuccessi.** Il tiro diretto impegna 2,025 m di spezzone. Il lavoratore recupera circa 2 cm sotto carico. Il rilascio riporta lo stock a 80 m. Su una corda già installata la presa trasferisce lo stesso spezzone, con picchi di 56 e 64 N sul palo. La rotazione del pezzo ostruisce poi il tratto e interrompe il tiro. Un ordine da un operaio lontano viene rifiutato. Nel trasporto a due, a 120 Hz una presa perde l’appoggio dopo circa 1,55 s. La corsa successiva del palo varia sensibilmente con il passo. Il test richiede sollevamento, avanzamento e un intervallo di lavoro simultaneo, senza imporre una traiettoria o una posa finale. Nel benchmark di aggiramento un primo controllore oscillava all’angolo del monolite. Il percorso ora avanza al successivo punto visibile e riduce la velocità vicino ai cambi di direzione.

**Prova manuale.** In Chromium grafico, dal pannello Squadra, una spinta sul punto vicino del monolite ha dato 270 N e circa 10 W al primo passo (0,017 s). Dopo **Ferma operaio** e un altro passo (0,033 s) il pannello indicava «A riposo», 0 N e 0 W. La suite della build esegue anche assegnazione simultanea, arresto individuale, legatura, interruzione e reset con mouse e con touch emulato.

**Limiti.** I piedi e le mani sono modelli aggregati. Il cammino usa ingombri rettangolari conservativi e può rifiutare passaggi stretti o tra pali obliqui. La squadra coordina prese e destinazioni individuali. L’equilibrio e la caduta del carico restano sensibili agli urti, all’ordine dei contatti e al passo del solver. Il test touch è stato eseguito su Linux con emulazione di un Pixel 7.

**Riproduzione.** Dopo la build, eseguire `npm run test:physics -- --grep M4 --reporter=line` per stampare le misure e `npm run test:e2e` per verificare i comandi su entrambi i profili. [Modello e parametri](physics-models.md#m4--manodopera)

## C1 · La casa comune, catalogo sul pianoro

Nuova serie di preview ambientata nell’Italia centrale tirrenica dell’VIII secolo a.C. Il punto d’ingresso apre un terreno di 28 × 28 m, un deposito e sei schede illustrate. Quattro materiali consentono di provare pose e orientamenti. La pala e la corda hanno comandi distinti. La conferma registra una proposta per la sessione e riserva il lotto nel piano. La corda registra il punto scelto sul legno. Costruzione, esecuzione fisica degli ordini e abitabilità saranno collaudate nelle tappe successive.

**Prova manuale in Chromium.** Una superficie scelta con due click misurava 1,99 m². A 15 cm il pannello indicava 0,298 m³ e circa 2,6 min per una persona. Portando la profondità a 30 cm, lo stesso tracciato indicava 0,596 m³ e circa 5,3 min. Prima della conferma il piano conteneva zero voci. Dopo la conferma la voce conteneva il secondo volume. Al primo avvio della finestra grafica locale Havok ha richiesto una ricarica. Il successivo caricamento e le prove automatiche sono riusciti.

**Verifica riproducibile.** La suite della build seleziona tutte le schede, pianifica un palo, rifiuta una seconda posa sovrapposta, sceglie un attacco sul palo e delimita uno scavo. Controlla variazione della stima, ordini e rimozione dell’ultima voce. Eseguita con mouse desktop e touch emulato Pixel 7 in verticale. Durante la prima ispezione la dimensione interna del canvas usava l’intera finestra. Il ridimensionamento ora segue la vista del terreno. Nessun dispositivo mobile fisico è stato usato in questa verifica.

Typecheck, lint e build completati. Superati 13 test unitari, 17 prove d’integrazione fisica e 12 prove di interfaccia. Per isolare il nuovo percorso usare `npm run test:e2e -- --grep 'casa comune'`. [Piano di sviluppo](prototype-plan.md) · [Parametri delle stime](physics-models.md#c1--il-pianoro-della-casa-comune)

**Precisione touch.** La prima esecuzione remota ha rilevato un tocco mancato al bordo di un palo sottile. Per la corda, se il raggio centrale manca il legno, si cercano intersezioni visibili in un raggio di 12 pixel CSS attorno al dito. Il punto registrato appartiene alla superficie colpita.

## S0 · Ingresso della sandbox

Baseline su `257a595`, Node 24.22.3, Chromium di sistema su Linux. Dopo `npm ci`, typecheck, lint e build riusciti, 13 test unitari, 17 prove fisiche e 12 prove end-to-end superate. Il WASM proviene dal lockfile. In questo ambiente i server di Playwright richiedono l’accesso alla rete locale.

L’ingresso predefinito apre il terreno di 24 × 24 m. I test C1 che aprivano la radice ora usano `?laboratorio=casa`. Asserzioni storiche conservate. Il test della sandbox aziona centra vista, passo, ripresa, pausa e reset con mouse e tocco. Il telefono è emulato con il profilo Pixel 7. Per riprodurre le verifiche di browser impostare `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium` e usare i comandi del README.

[Inventario prima dell’implementazione](sandbox-audit.md)

### Riferimenti per i gate successivi

- S1: analitica di volume, massa e momenti principali con errore relativo inferiore a 10⁻⁹. Nel vuoto, sfere di legno e ferro di diametro 0,10 m da Y=18 m: scarto tra i tempi di contatto al massimo un tick. Alla quota dopo 0,5 s: errore rispetto alla parabola inferiore a g × 0,5 × Δt, determinato dall’integrazione semi-implicita. In aria la sfera leggera deve arrivare almeno un tick più tardi. Sul pendio di pendenza 0,55 un blocco di legno (μ=0,45) deve scendere; un disco in appoggio sul bordo deve traslare e ruotare. Metro di 5 m entro 1 mm, tempo di 1 s entro 1 µs.
- S2: deriva relativa sotto 1 cm e 1° per 10 s su un assemblaggio quasi statico; carico sotto soglia e sovraccarico alla sezione interna distinti. Trazione nulla nel lasco, positiva all’ingaggio. Misurare il moto del perno separatamente dalla deriva delle ancore.
- S3: scarti inferiori a 10⁻⁶ kg nel bilancio colonne + deposito e a 2 mm tra raycast e triangoli editati. Confrontare lo stesso carico e impronta sui tre suoli.
- S4: angoli di 90° e 60° entro 0,1°, confronti del progetto salvato e riaperto, conta di corpi e mesh dopo reset. Riportare tempi per passo separati dal rendering.

**Esito S0.** Typecheck, lint e build riusciti. Superati 13 test unitari, 17 test fisici e 14 test end-to-end. Dopo un passo la UI indica 0,017 s e dopo il ripristino 0,000 s su entrambi i profili. La build mantiene l’avviso di Vite sul bundle Babylon superiore a 500 kB.

**Deploy S0.** Sorgenti `cd9098a`, Pages `b142fbe`, stato GitHub `built`. HTML, entry point JavaScript e WASM pubblici verificati byte per byte; SHA-256 della homepage prima e dopo `e090901653f80d4697fe7f0f69dc31546c121d1a0e74aaa9f7fa890bed0c5cd7`. [Apri S0](https://rickymusu-bit.github.io/from-zero/milestones/s0/)

## S1 · Solidi, atmosfera e misure

| Misura | 60 Hz | 120 Hz |
|---|---:|---:|
| Sfere legno/ferro da 18 m, primo contatto nel vuoto | 1,917 / 1,917 s | 1,917 / 1,917 s |
| Stessa prova in aria immobile | 1,967 / 1,917 s | 1,967 / 1,917 s |
| Quota nel vuoto a 0,5 s (analitica 16,774 m) | 16,765 m | 16,770 m |
| Traslazione lungo X del blocco di legno sul pendio in 1 s | −0,480 m | −0,443 m |
| Traslazione lungo X del disco sul pendio in 1 s | −1,358 m | −1,385 m |
| Velocità angolare del disco dopo 1 s | 10,599 rad/s | 10,572 rad/s |
| Distanza tra superfici di sfere da 10 cm con centri a 1 m | 0,900 m | 0,900 m |

Il primo banco richiedeva esplicitamente il materiale Babylon prima di costruire il terreno; corretto il bootstrap del banco. I test unitari confrontano dodici combinazioni geometria/materiale e il conteggio temporale a entrambe le frequenze. Il banco WASM usa l’adapter e le operazioni del giocatore. La differenza fra i tempi di caduta in aria è di 50 ms a entrambe le frequenze.

Il test con un punto scelto sulla mesh ha rilevato l’assenza del modulo di ray picking nella build sandbox. Dopo l’import esplicito, il punto selezionato segue il solido in caduta e la cancellazione del pezzo invalida la lettura. Il banco di posa ha verificato il rifiuto della copia esattamente sovrapposta e di una dimensione nulla: resta un solo corpo alla quota iniziale di 2 m. Ispezione della build a 1280 × 720 e nel viewport Pixel 7 in verticale con un cubo sospeso e il pannello aperto.

**Esito S1.** Typecheck, lint e build riusciti, 16 unitari, 19 prove fisiche e 18 prove dell’interfaccia superate. Il telefono usato nel gate è emulato.

**Deploy S1.** Sorgenti `6a745e5`, Pages `89f15c6`. HTML, entry point JavaScript, WASM e homepage verificati con SHA-256. [Apri S1](https://rickymusu-bit.github.io/from-zero/milestones/s1/)

## S2 · Collegamenti e materiali

| Banco Havok | 60 Hz | 120 Hz |
|---|---:|---:|
| Unione a 90°, legno–legno, deriva massima in 10 s | 0,025 mm / 0,024° | 0,006 mm / 0,006° |
| Stessa prova legno–ferro | 0,032 mm / 0,025° | 0,008 mm / 0,006° |
| Pendolo su base libera, scarto massimo fra attacchi | 1,99 mm | 0,27 mm |
| Disco su asse, velocità e scarto massimo | 2,76 rad/s / 0,31 mm | 2,76 rad/s / 0,08 mm |
| Momento sotto carico subcritico, trave di legno, attesi 90 N·m | 97,118 N·m | 97,161 N·m |
| Massa delle due metà dopo il cedimento della trave | 13,312 kg | 13,312 kg |
| Corda, picco prima del sovraccarico | 394 N | 435 N |

Il banco del giunto applica 8 N eccentrici mentre i due pezzi poggiano sul suolo. Il pendolo e la base sono entrambi dinamici. La prova del disco applica una forza tangenziale per 0,25 s. La corda inizialmente lasca ha trazione nulla, poi trascina il pezzo di 0,46–0,47 m e cede al sovraccarico. Nel legno rettangolare (4 × 0,08 × 0,08 m) e nel ferro circolare (2 m × Ø 0,08 m) un attacco rigido all’estremità continua a riferirsi alla seconda metà dopo il cedimento centrale. I due corpi conservano massa e velocità perché al cedimento si rimuove soltanto il vincolo interno.

**Limite osservato.** Un primo fixture in legno lungo 2 m applicava coppie impulsive troppo grandi per la dinamica delle metà leggere. Il momento misurato a 60 Hz raggiungeva circa 1.666 N·m e la sezione restava integra. Il banco qualificato usa una trave da 4 m e coppie subcritiche misurabili di 90 N·m. Al sovraccarico misura 8,77 e 8,70 kN·m nel gate completo. Nel ferro i picchi impulsivi al cedimento differiscono (22,9 e 44,7 kN·m): il test qualifica il rilascio del materiale, senza assegnare a questi picchi il significato di resistenza dinamica misurata.

Il ciclo chiuso di quattro cubi con quattro vincoli ideali ha mostrato una deriva massima di 0,105 mm a 60 Hz e 0,026 mm a 120 Hz in 10 s. Il banco S2 isolato prima di aggiungere il ciclo misurava 90,000 N·m nel legno; nel banco completo la differenza dal riferimento sale a circa l’8%. La risoluzione dei vincoli è sensibile all’ordine e alla storia del mondo.

**Esito S2.** Typecheck, lint e build riusciti, 16 unitari, 21 test fisici e 20 test end-to-end superati. L’interfaccia su desktop e touch ha creato l’unione, richiesto lo scollegamento prima della cancellazione e rilasciato il giunto.

**Deploy S2.** Sorgenti `b279a84`, Pages `748b60a`. Verificati homepage, HTML, entry point JavaScript e WASM pubblici. [Apri S2](https://rickymusu-bit.github.io/from-zero/milestones/s2/)

## S3 · Terreno interattivo

| Prova | 60 Hz | 120 Hz |
|---|---:|---:|
| Scavo su raggio 1 m a profondità 0,35 m | 1.715 kg | 1.715 kg |
| Riporto / trasferimento per livellamento | 176,719 / 103,065 kg | 176,719 / 103,065 kg |
| Residuo del bilancio colonne + deposito | −3,5 × 10⁻¹⁰ kg | −3,5 × 10⁻¹⁰ kg |
| Differenza fra raycast e nuova superficie in pausa | 0,391 mm | 0,391 mm |
| Caduta del blocco dopo rimozione dell’appoggio | 0,350 m | 0,350 m |
| Abbassamento della sabbia al centro sotto 1.000 kg dopo 3 s | 49,97 mm | 46,61 mm |
| Abbassamento di terra compatta e roccia al centro | 0 mm | 0 mm |

Il blocco da 1.000 kg ha base 0,50 × 0,50 m, altezza 1,53846 m e densità 2.600 kg/m³. Lo stesso blocco resta a Y = 0,769 m sulla terra compatta e a Y = 0,751/0,756 m sulla sabbia: l’appoggio residuo coinvolge più colonne. Scavo sulla roccia e deposito nello spazio occupato respinti a entrambe le frequenze. Il livellamento trasferisce terra all’interno dell’area e lascia invariato il deposito. Riproduzione con `npm run test:physics -- --grep S3`.

**Esito S3.** Typecheck, lint e build riusciti, 16 unitari, 23 test fisici e 22 test end-to-end superati. Scelta del punto dalla vista, scavo, riporto e rifiuto della roccia provati con mouse e con tocco.

**Deploy S3.** Sorgenti `16b181a`, Pages `1827fc4`. Verificati homepage, HTML, entry point JavaScript e WASM pubblici. [Apri S3](https://rickymusu-bit.github.io/from-zero/milestones/s3/)

## S4 · Prototipo integrato

**Prova grafica.** Nel browser condiviso privo di WebGL 2 è comparso il messaggio previsto. In una seconda finestra di Chromium grafico con SwiftShader, usando il mouse sul desktop, la maniglia verde ha spostato il centro di un cubo di legno da Y = 0,500 m a circa 1,648 m. La posa ha confermato il cubo da 520 kg. Dopo un passo la UI mostrava Pausa e 0,017 s. I banchi riproducibili usano Chromium headless; il profilo touch emula un Pixel 7 in verticale. Nessun telefono fisico disponibile.

**Progetto e costruzioni.** La suite parte dalla pagina statica vuota. Costruisce i pezzi dai campi dell’editor e collega gli attacchi tramite la UI. La leva pivota su un cilindro libero; il pendolo scende su una base mobile; il disco ruota sul perno coassiale. I test confrontano le squadre sotto carico a 90° in legno–legno e legno–ferro e il trascinamento con corda. Sul terreno confrontano la trincea e i tre appoggi dello stesso blocco da 1.000 kg. Verificano la caduta delle sfere in aria e vuoto, il goniometro a 60° e 90°, il cronometro a 120 passi e il metro su un solido mobile.

**Cedimento e adozione.** Nella prova da UI un primo comando lasciava attiva la forza di 40 kN per otto passi: il frammento accelerato usciva dal dominio e l’adozione veniva rifiutata. Il test adesso interrompe il carico al primo cedimento rilevato, adotta i quattro corpi e verifica nel progetto salvato che la connessione dell’estremità appartenga alla metà corretta. Il caricamento del progetto conserva forme, terreno, atmosfera e connessioni. La ripresa dopo pausa conserva la dinamica; l’adozione ricrea la scena a riposo.

**Scena di riferimento.** Trenta travi su roccia in cinque file di sei, 15 unioni esterne e 30 sezioni interne. Il banco esegue quattro cicli da un secondo per frequenza e misura ciascun passo con `performance.now()`. Il tempo comprende forze, solver e campionamento delle sezioni ed esclude il rendering.

| Misura locale | 60 Hz | 120 Hz |
|---|---:|---:|
| Tempo per passo, mediana | 0,7 ms | 0,7 ms |
| 95° percentile | 2,7 ms | 1,7 ms |
| Massimo osservato | 46,2 ms | 29,7 ms |
| Corpi Havok / mesh a ogni ricostruzione | 76 / 77 | 76 / 77 |
| Corpi Havok / mesh dopo smontaggio | 0 / 0 | 0 / 0 |
| Errore di posizione alla riapertura dello snapshot | 0 m | 0 m |

I 76 corpi comprendono 16 tile statici. Nel banco atmosferico aggiunto, una trave integra a due sezioni e un solido omogeneo equivalente, avviati con velocità assiale di 12 m/s, hanno conservato lo stesso spostamento del centro a 0,5 s entro 1 mm ad ambedue le frequenze. Una posa interamente sotto il ripiano viene respinta anche quando il collider non interseca la sola pelle triangolare del terreno. La scena costruita via UI usa 30 pezzi, tre giunti esterni, selezione multipla, tre reset e riapertura del salvataggio.

**Riproduzione S4.** Dopo i comandi di preparazione del README, `npm run test:physics -- --grep S4` esegue il banco dei 30 pezzi a 60/120 Hz. `npm run test:e2e -- --grep S4` ricostruisce le scene dalla UI; aggiungere `--project=touch` per il solo profilo Pixel 7. Le configurazioni dei banchi vivono esclusivamente nei test. [Costruzioni dalla UI](../tests/e2e/assemblies.spec.ts) · [Banco e conteggi](../tests/integration/assembly.ts) · [Parametri e limiti](physics-models.md)

**Esito S4 sulla build di rilascio.** Typecheck, lint e build completati. Sono passati 17 test unitari, 25 prove di integrazione fisica e 38 prove dell’interfaccia, 19 su desktop e 19 sul profilo touch. Nella scena da 30 pezzi gli intervalli tra frame (mediana / 95° percentile) erano 66,7 / 100,1 ms sul profilo desktop e 16,7 / 50,1 ms sul profilo touch. Questi tempi provengono da Chromium con rendering software e viewport differenti. La velocità su telefoni fisici resta da misurare.

**Pubblicazione S4.** La build deriva da `f2409e5`; il commit Pages `ceed7f3` aggiunge esclusivamente `milestones/s4/`. GitHub Pages ha completato il deploy. HTML, JavaScript principale e WASM Havok serviti corrispondono agli artefatti locali per SHA-256. La homepage mantiene il digest storico `e090901653f80d4697fe7f0f69dc31546c121d1a0e74aaa9f7fa890bed0c5cd7`. Nelle anteprime pubbliche S0–S4, Chromium desktop e il profilo touch Pixel 7 hanno caricato pagina e WASM con HTTP 200 e completato un passo fisico (0,017 s); da S1 è stata verificata anche la posa di un pezzo. [Apri il prototipo S4](https://rickymusu-bit.github.io/from-zero/milestones/s4/)

## S5 · Costruzione diretta da mouse e touch

In S4 l’anteprima era traslucida e il tocco sul terreno ne modificava soltanto la posizione. Avviare **Simula** prima di **Posa** la eliminava. Cambiare atmosfera o profilo di portanza conservava gli stessi colori. Il flusso principale ora inserisce il solido fisico al primo tocco. **Simula** acquisisce anche una posa numerica o un’anteprima valida rimasta aperta. Una posa invalida lascia la prova ferma e mostra il motivo.

Le prove ripetono dall’interfaccia la creazione in legno, la deselezione e la presa dello stesso pezzo, il trascinamento con mouse o contatti touch, il ridimensionamento e una rotazione di 30° attorno a Y. Una trave alta 0,40 m, sollevata di 3 m, cade premendo **Simula** e si appoggia con il centro a circa 0,20 m. I test provano anche la posa iniziale sospesa dall’editor numerico e il rifiuto della posa sotto la superficie. L’unione rigida e la cerniera accostano due pezzi tramite la faccia toccata. La corda conserva le posizioni. L’annullamento ripristina lo stato precedente al collegamento.

Per l’aspetto visivo, i test campionano i pixel renderizzati di cielo, terra compatta, sabbia e roccia. Uno scavo di 0,70 m deve mostrare un fondo più scuro della superficie iniziale. Il colore del legno resta stabile cambiando lo sfondo da chiaro a scuro, sia sul pezzo posato sia sull’anteprima. Nel banco a 60 e 120 Hz un raggio orizzontale intercetta la parete esterna a X = −12 m e uno verticale dal basso intercetta il fondo a Y ≈ −1,1504 m. Un blocco largo 2 m posato sul raccordo fra rampa e pianoro ha il centro a 2,501 m. Il modello conserva il limite di 0,90 m di suolo iniziale scavabile e la griglia a colonne.

Per riprodurre le nuove prove sulla build usare `npm run test:e2e -- --grep S5`. Per appoggi, massa e collider usare `npm run test:physics -- --grep "S3 portanza"`. I profili browser sono Chromium desktop e Pixel 7 emulato.

**Esito della build S5.** Sulla revisione applicativa `349a804` sono passati typecheck, lint, build statica, 17 test unitari, 25 prove di integrazione fisica e 48 prove dell’interfaccia, 24 per ciascun profilo. Con **Simula**, entrambi i profili hanno misurato una discesa del centro della trave da 3,2010 m a 0,2001 m. La prova da 30 travi ha liberato tutti i corpi e le mesh dopo lo smontaggio a entrambe le frequenze. Nessun dispositivo mobile fisico era disponibile.

**Prestazioni.** Ripetendo da sola la prova dei 30 pezzi in Chromium con rendering software, gli intervalli fra frame (mediana / 95° percentile) sono stati 66,7 / 83,4 ms su desktop e 33,3 / 50,0 ms nel profilo touch. La misura riguarda l’ambiente di prova e include il rendering delle ombre.

**Deploy.** La build pubblicata proviene da `8f7a4d9`. Il commit Pages `09bfc95` aggiunge esclusivamente `milestones/s5/`. Il deploy è completato. Gli hash SHA-256 di HTML, JavaScript principale e WASM Havok serviti corrispondono alla build locale. La homepage mantiene il digest storico e le anteprime precedenti restano archiviate. Dall’indirizzo pubblico, sia Chromium desktop sia il profilo Pixel 7 hanno posato, ridimensionato e sollevato il pezzo, quindi misurato la caduta da 3,2010 a 0,2001 m con pagina e WASM HTTP 200. [Apri S5](https://rickymusu-bit.github.io/from-zero/milestones/s5/) · [Controlli sul codice pubblicato](https://github.com/rickymusu-bit/from-zero/actions/runs/48879190727)

## S6 · Trasformare i solidi con le dita

Selezionando **Sposta**, **Ruota** o **Dimensioni** nel menu del pezzo si blocca la camera. Il trascinamento può iniziare anche sullo spazio libero attorno al pezzo. In **Sposta** un dito controlla lo spostamento laterale e verticale, mentre due dita insieme controllano lo spostamento sul piano orizzontale, inclusa la profondità. In **Ruota** si può inclinare e girare con un dito oppure torcere con due. In **Dimensioni** si può allargare o stringere il pezzo con due dita o trascinare un angolo della cornice.

I pulsanti X, Y e Z vincolano lo spostamento e la rotazione agli assi del mondo. Per le dimensioni di un parallelepipedo seguono invece gli assi del pezzo. Cilindri e dischi mantengono la sezione circolare e la sfera conserva un solo diametro. Il lucchetto in alto controlla anche il blocco manuale della vista. **Duplica** seleziona la copia e **Elimina** agisce sul pezzo selezionato. Per modificare o rimuovere un pezzo collegato occorre prima scollegarlo. Il pannello laterale permette di inserire direttamente metri e gradi.

Ogni gesto concluso aggiunge una sola modifica alla cronologia. Una posa invalida o un gesto interrotto ripristinano l’ultima configurazione confermata. Durante lo sviluppo, il trascinamento orizzontale sul raccordo della rampa poteva invalidare l’appoggio. Al rilascio, l’editor verifica l’appoggio con Havok per i pezzi che stavano a terra. Un pezzo sollevato conserva la quota scelta fino all’avvio della simulazione.

**Verifiche.** Sulla revisione `f9620d5` sono passati typecheck, lint, build statica, 17 test unitari, 25 prove di integrazione fisica e 56 prove dell’interfaccia. Le otto prove aggiunte coprono gesti a uno e due contatti, scala per forma, assi, maniglia d’angolo, annullamento, duplicazione, eliminazione, blocco e sblocco della camera. Per ripeterle usare `npm run test:e2e -- --grep S6`. I profili sono Chromium desktop e Pixel 7 emulato. La prova su telefono fisico resta da eseguire. [Prove gestuali](../tests/e2e/gesture-editor.spec.ts) · [Modelli e limiti](physics-models.md)

**Pubblicazione.** Il commit Pages `d2f67b7` aggiunge esclusivamente `milestones/s6/`. I digest SHA-256 di HTML, JavaScript principale e WASM Havok serviti corrispondono alla build locale. La homepage conserva il digest storico e S5 risponde con HTTP 200. Dall’indirizzo pubblico sono passate tutte e otto le prove gestuali, quattro per profilo. [Apri S6](https://rickymusu-bit.github.io/from-zero/milestones/s6/) · [Verifiche su GitHub](https://github.com/rickymusu-bit/from-zero/actions/runs/48886816887)

**Ripetizione del collegamento touch.** In una prima esecuzione su GitHub Actions sono passate 55 prove di interfaccia su 56. Il test di collegamento sul profilo touch non ha ricevuto la conferma dopo un tocco a coordinate assolute. Il test ora attende che la vista 3D possa ricevere il tocco in quel punto. Sulla pagina pubblica sono riuscite tre ripetizioni per profilo, ciascuna con unione rigida, cerniera, corda e annullamento. Anche le quattro ripetizioni locali con CPU rallentata sul profilo Pixel 7 hanno completato i tre collegamenti.

## S7 · Scegliere la faccia da collegare sul telefono

Su un telefono con il pannello laterale aperto, il menu della cerniera poteva sovrapporsi alla faccia del secondo pezzo. La traccia touch di GitHub Actions ha identificato il menu come destinatario del tocco. In Chromium abbiamo riprodotto il problema allargando il menu e ingrandendo il testo. Con la stessa scena, nelle stesse coordinate, la versione corretta ha completato unione rigida, cerniera e corda.

Durante la scelta del secondo pezzo, **Collega** chiude temporaneamente il pannello laterale e dispone le opzioni sopra la barra inferiore. Conclusa l’operazione, il pannello torna allo stato scelto dal giocatore. La prova touch controlla che la faccia sia raggiungibile, crea i tre collegamenti e annulla ciascuno.

**Esito S7.** La revisione `183b693` ha superato typecheck, lint, build, 17 test unitari, 25 prove di integrazione fisica e 56 prove dell’interfaccia. Anche la verifica su GitHub Actions è passata. Il commit Pages `90a91cd` aggiunge solo `milestones/s7/`. HTML, JavaScript principale e WASM Havok serviti corrispondono alla build per SHA-256. Sulla pagina pubblica sono passate dieci prove di gesti e collegamenti, cinque su Chromium desktop e cinque sul profilo Pixel 7 emulato. La prova su un telefono fisico resta da eseguire. [Apri S7](https://rickymusu-bit.github.io/from-zero/milestones/s7/) · [Verifiche sulla revisione pubblicata](https://github.com/rickymusu-bit/from-zero/actions/runs/48891270704)

## S8 · Assi visibili, comandi separati e piano d’appoggio

I comandi contestuali ora occupano una fascia sotto la vista. Le guide colorate mostrano gli assi del mondo per la traslazione, gli anelli per la rotazione e gli assi locali del pezzo per il ridimensionamento. Il comando attivo evidenzia l’asse scelto. La camera ha sensibilità e inerzia ridotte, limiti per orbita e panoramica e una quota minima che la mantiene sopra il piano.

Il piano visibile prosegue oltre l’orizzonte della camera. Un solo collider statico Havok, largo 2048 m e profondo 80 m, copre l’area di costruzione di 512 × 512 m senza giunzioni. La quota dell’appoggio è zero. I salvataggi precedenti conservano solidi e giunti. Se contengono pezzi sotto quota zero, l’intero insieme viene sollevato quanto basta a liberare il piano. I rilievi si costruiscono con solidi del catalogo. I banchi storici del suolo deformabile restano disponibili.

Nel video del 12 dicembre, la trave continua a traslare e girare dopo essersi distesa. Il video mostra il sintomo ma non permette di isolare il contributo di contatti, pendenza e terreno deformabile. Sul piano fisso, la spinta di Archimede agisce come correzione della gravità per ciascun corpo. Sotto 0,02 m/s si trascura la resistenza dell’aria affinché gli impulsi non disturbino il riposo di Havok. Il banco fa cadere da 5 m una trave di legno di 3 × 0,20 × 0,30 m inclinata di 70°. Fra 3 e 5 s misura spostamento e velocità lineare nulli alla risoluzione del banco e velocità angolare massima inferiore a 4,2 × 10⁻⁷ rad/s, a 60 e 120 Hz, in aria e nel vuoto.

**Esito S8.** Sulla revisione `9e9b7da` sono passati typecheck, lint, build, 17 test unitari, 25 prove di integrazione fisica e 56 prove di interfaccia. GitHub Actions ha completato la verifica. Il commit Pages `2d0b8ad` aggiunge solo `milestones/s8/`. HTML, JavaScript principale e WASM Havok serviti corrispondono alla build per SHA-256. Dalla pagina pubblica sono passate 18 prove, nove su desktop e nove sul profilo Pixel 7 emulato. La prova della nuova versione su un telefono fisico resta da eseguire. [Apri S8](https://rickymusu-bit.github.io/from-zero/milestones/s8/) · [Verifiche sulla revisione pubblicata](https://github.com/rickymusu-bit/from-zero/actions/runs/48980240755)
