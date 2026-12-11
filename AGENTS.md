# From Zero

Segui il [piano operativo](docs/prototype-plan.md) in ordine di milestone. Mantieni piccoli i commit, verifica ogni gate in browser e registra prove, risultati negativi e limiti in docs/milestones.md. Il livello attivo è la casa comune. Le preview C1 e successive hanno un catalogo orientato a strumenti e materiali. Le prove M0–M4 restano il laboratorio di regressione.

Usa Node 24, npm ci, TypeScript strict e il lockfile. Esegui typecheck, lint, test, build, test:physics e test:e2e. Conserva build e WASM statici. Sul branch `codex/monolite-m0-m1` il proprietario ha autorizzato la preview su GitHub Pages di ogni milestone validata. Alla chiusura del gate crea e invia un commit su `gh-pages` con la build della revisione validata. Verifica il deploy e il collegamento pubblico seguendo la procedura del README.

Il cantiere è un unico mondo. Identificatori stabili, geometrie e materiali descrivono gli oggetti. Separa dati SI, adapter Havok, comandi e interfaccia. Ogni forza ha una sorgente fisica. Misura il tempo in passi del solver, rispetta pausa e visibilità della scheda e libera le risorse al reset. Le connessioni usano punti locali liberamente scelti. Misura le reazioni dei giunti dopo il solver e conserva metri, masse e velocità quando un collegamento cede. Ripeti i benchmark M2 a 60 e 120 Hz dopo una modifica dei materiali o del motore.

Per il terreno conserva la massa delle colonne e dei carichi dei lavoratori. Aggiorna mesh e collider dalle stesse quote fra passi del solver, inclusi i vertici condivisi. Ripeti i banchi M3 sui due passi temporali dopo modifiche alla portanza o alla geometria.

Usa l’italiano nell’interfaccia. Rendi i comandi accessibili su touch. Mantieni fixture, strumenti di laboratorio e criteri di verifica indipendenti dalle configurazioni del giocatore.
