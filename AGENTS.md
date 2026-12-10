# From Zero

Segui il [piano operativo](docs/prototype-plan.md) in ordine di milestone. Mantieni piccoli i commit, verifica ogni gate in browser e registra prove, risultati negativi e limiti in docs/milestones.md. La versione a minigiochi è conservata nel branch di partenza.

Usa Node 24, npm ci, TypeScript strict e il lockfile. Esegui typecheck, lint, test, build, test:physics e test:e2e. Conserva build e WASM statici. Un deploy richiede autorizzazione.

Il cantiere è un unico mondo. Identificatori stabili, geometrie e materiali descrivono gli oggetti. Separa dati SI, adapter Havok, comandi e interfaccia. Ogni forza ha una sorgente fisica. Misura il tempo in passi del solver, rispetta pausa e visibilità della scheda e libera le risorse al reset. Le connessioni future useranno punti locali liberamente scelti.

Usa l’italiano nell’interfaccia. Rendi i comandi accessibili su touch. Mantieni fixture, strumenti di laboratorio e criteri di verifica indipendenti dalle configurazioni del giocatore.
