# From Zero

Segui docs/prototype-plan.md in ordine di milestone. Preserva i contenuti esistenti e mantieni piccoli i commit. Prima di chiudere una tappa, esegui le verifiche pertinenti e registra i risultati e le deviazioni in docs/milestones.md.

## Sviluppo

Usa Node 24, npm e il lockfile. I comandi sono npm ci, npm run dev, npm run typecheck, npm run lint, npm test, npm run build, npm run test:physics e npm run test:e2e. Usa TypeScript strict. Separa fisica, logica di gioco, contenuti, persistenza, input e UI. Conserva parametri e unità nei dati delle missioni. Documenta i modelli in docs/physics-models.md.

## Simulazione e interazioni

Una unità spaziale vale 1 m. Usa kg, s, N, rad, J, W e gravità 9,81 m/s². Mantieni i modelli numerici puri indipendenti da Babylon, DOM e rendering. Assegna a ogni grandezza una sola fonte di verità. Campiona intervalli e tolleranze sul tempo fisico a passo fisso. Verifica le API del solver e documenta ipotesi e limiti. Separa blueprint, preview e corpi di prova. Disattiva la simulazione durante la modifica e libera risorse fisiche e visuali al reset.

L'interfaccia di gioco è in italiano. Mantieni obiettivi e feedback leggibili e i dettagli scientifici facoltativi. Ogni azione essenziale deve essere disponibile su touch senza hover. La progressione deriva dal risultato fisico. Mantieni almeno due configurazioni positive e una negativa per missione. Usa asset originali e registra provenienza e licenze di eventuali risorse esterne. La build è statica, priva di segreti.
