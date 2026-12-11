# Inventario S0

Revisione esaminata: `257a595b1d4bdc1120ee3cc5ee2461944ba9033d`. Un solo AGENTS.md alla radice. Il piano attivo è [Sandbox fisica](physics-sandbox-plan.md).

| Sorgente | Responsabilità | Decisione e motivazione |
|---|---|---|
| src/physics/runtime.ts, clock.ts, step.ts | Babylon, Havok WASM, avanzamento esplicito, visibilità, smaltimento | Riuso diretto. Il rendering è già indipendente dal tempo fisico. |
| src/world/view.ts, appearance.ts | Camera orbitale mouse/touch, sole e materiali | Riuso della vista e delle texture. La scena sandbox possiede le risorse. |
| src/house/game.ts, land.ts | Preview, picking e orientamento C1 | Riuso del gesto punta/conferma e della trasformazione mondo-locale. Isolare piano, prenotazioni e deposito C1. |
| src/science/materials.ts, world/scenario.ts, rigid-piece.ts, physics/objects.ts | Catalogo SI, proprietà omogenee, costruzione di corpi e cleanup | Generalizzare le formule per separare forma e materiale. Conservare il catalogo storico e la normalizzazione Havok I/m. |
| src/physics/pole.ts, reaction.ts | Due semipali, giunto interno, reazioni WASM | Generalizzare le sezioni dove qualificate. La rottura interna libera un vincolo fra corpi già dinamici. |
| src/science/cordage.ts, physics/rope-path.ts, connections.ts, push.ts | Trazione implicita, coordinate locali, inerzia efficace al punto | Estrarre il comportamento meccanico indipendente dalla scorta, dai lavoratori e dalle legature storiche. |
| src/science/soil.ts, terrain/surface.ts, pressure.ts | Masse e volumi per colonna, mesh/collider a tile, pressione | Riuso diretto della griglia e del rebuild. Parametrizzare i suoli. La portanza usa impulsi misurati. |
| src/terrain/earthworks.ts, embedment.ts, src/labor/, src/ui/ | Trasporto, scavo con lavoratori e ordini | Isolare la parte di scenario. L’editor può ordinare trasferimenti direttamente alla griglia. |
| src/app/game.ts, src/world/yard.ts, src/house/ | Fixture monolite e catalogo C1 | Conservare come ingressi espliciti per ripetere tutte le regressioni. |
| Persistenza | Piano C1 in memoria | Occorre un progetto versionato con geometria, ambiente, terreno e connessioni. |
| tests/unit, integration, e2e; scripts/commit-preview.mjs | Misure pure SI, banchi WASM e prove su build statica | Conservare le suite e aggiungere i gate sandbox. Estendere lo script per scrivere solo nella cartella della milestone S. |
