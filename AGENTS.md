# From Zero · Sandbox fisica

Sul branch `prototype/physics-sandbox` seguire [il piano della sandbox](docs/physics-sandbox-plan.md) in ordine S0–S4. Il giocatore costruisce liberamente. Casa, monolite, lavoratori e scorte appartengono alle regressioni storiche. Conservare piani, sorgenti e verifiche precedenti.

Usare Node 24, npm ci, TypeScript strict e il lockfile. Eseguire typecheck, lint, test, build, test:physics e test:e2e per ogni gate. Conservare build e WASM statici. Usare commit piccoli e registrare prove, risultati negativi e limiti in docs/milestones.md. Pubblicare le revisioni validate in cartelle dedicate su gh-pages, preservando la homepage e le altre anteprime. Verificare il deploy pubblico.

Un solo mondo a scala metrica. Separare dati SI, modello di progetto, adapter Havok, comandi e interfaccia. Ogni forza ha una sorgente fisica. Misurare il tempo in passi del solver, rispettare pausa e visibilità della scheda e liberare le risorse al reset. Usare identificatori stabili e attacchi in coordinate locali. Misurare le reazioni dopo il solver e conservare massa, pose e velocità al cedimento interno. Ripetere i benchmark a 60 e 120 Hz dopo modifiche ai materiali o al motore.

La sandbox attiva usa un piano fisso a quota zero. Le pendenze si costruiscono con i solidi del catalogo. Nelle regressioni storiche M3 e S3 conservare la massa del terreno e del deposito virtuale. Aggiornare mesh e collider dalle stesse quote fra passi del solver, inclusi i vertici condivisi. Ripetere i banchi M3 sui due passi temporali dopo modifiche alla portanza o alla geometria.

Usare l’italiano nell’interfaccia. Rendere i comandi accessibili su touch. Mantenere fixture e criteri di verifica indipendenti dalle configurazioni del giocatore.

Per il flusso oggetti S5 verificare anche la posa con un tocco sul suolo, la selezione e il trascinamento diretto del pezzo su touch, i comandi contestuali e la caduta con **Simula**. Il pannello numerico resta un ingresso secondario. Verificare le differenze di atmosfera nella vista renderizzata.

Per l’editor gestuale S6 provare anche i passaggi fra uno e due contatti, il blocco e lo sblocco della camera, il ridimensionamento per forma e l’annullamento. Un gesto completo deve produrre una sola modifica del progetto.

Per S8 verificare che la barra contestuale resti fuori dalla vista 3D, che le guide rappresentino gli assi del mondo o del pezzo secondo lo strumento e che la camera rimanga sopra il piano. Verificare la stabilità del contatto su piano a 60 e 120 Hz in aria e vuoto.

## Interfacce, contenuti e verifiche

Mostrare solo comandi, dati e messaggi utili al giocatore nel contesto. Tenere i dettagli tecnici nella documentazione e offrire le funzioni secondarie su richiesta. Usare testo breve, naturale e leggibile. Verificare che ogni elemento visibile aiuti a capire, navigare o agire, anche su schermi piccoli.

Distinguere osservazioni, ipotesi e limiti. Verificare le affermazioni rilevanti e valutare le alternative su criteri espliciti. Nei contenuti scientifici seguire le evidenze e il consenso, distinguendo le questioni aperte. Su temi controversi rappresentare le posizioni secondo la qualità delle evidenze. Registrare risultati effettivi, fallimenti e verifiche mancanti.
