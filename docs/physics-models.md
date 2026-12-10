# Modelli del cantiere

Babylon.js 9.39.0, Physics V2 e Havok WASM 1.3.14. Una unità vale un metro. Il riferimento Babylon è sinistrorso, con Y verso l’alto, X e Z sul piano. Gravità (0, −9,81, 0) m/s². Distanze e punti di applicazione sono mondiali nel solver. L’impulso è espresso in N·s, il momento in N·m e l’inerzia in kg·m².

## Risultati dello spike

- `PhysicsBody.applyForce(F, p)` integra la forza tramite il passo configurato nel plugin. Cambiando passo bisogna configurare anche il plugin o applicare direttamente l’impulso F Δt nel punto p. La verifica su un cubo da 2 kg misura Δv e Δω indipendentemente.
- Il binding Havok definisce il tensore diagonale come **inerzia per unità di massa**. Per un cubo di lato 1 m si passa 1/6 m² per asse. Inserire l’inerzia dimensionale di un cubo da 2 kg dimezza la risposta angolare misurata. La massa esplicita con inerzia derivata da una shape omogenea è supportata.
- Gli eventi di collisione espongono punto, normale e un impulso campionato. Un singolo evento d’impatto non misura l’intera forza distribuita di appoggio. Il fixture di carico vincolato interroga `HP_Constraint_GetAppliedImpulses` sul binding WASM e confronta l’impulso con mg Δt. L’accesso all’handle interno resta nel laboratorio, vincolato alle versioni del lockfile. L’API Babylon dei vincoli non espone un sensore di reazione equivalente.
- Il filtro di collisione viene provato lasciando un corpo attraversare il suolo. Il corpo di controllo si arresta e passa in sleep. La prova di sostituzione riattiva esplicitamente il corpo supportato.
- Una heightfield da 121 × 121 campioni su 24 m copia i dati in WASM. Mutare l’array di ingresso lascia invariato il contatto. Si assegna una nuova shape allo stesso corpo statico fra due passi e si libera la vecchia. Il test misura il costo sincrono di costruzione, assegnazione e rilascio, esclusi rendering e passi successivi. La caduta verso il nuovo livello verifica la sostituzione. Questa prova piana non qualifica i confini fra tile, i depositi sotto carico o le superfici in pendenza di M3.
- Il test 100:1 impila 1.000 kg su un supporto mobile di 10 kg. Un passo più corto riduce la compenetrazione. Questa misura circoscritta non valida pile arbitrarie o corde rigide segmentate. Si conserva il motore e si rinvia la scelta del modello di corda al gate dedicato.

Riferimenti tecnici nel lockfile e nei file installati `@babylonjs/havok/HavokPhysics.d.ts`, `@babylonjs/core/Physics/v2/Plugins/havokPlugin.js` e `physicsMaterial.d.ts`.

[Documentazione Physics V2](https://doc.babylonjs.com/features/featuresDeepDive/physics/) · [Corpi rigidi](https://doc.babylonjs.com/features/featuresDeepDive/physics/rigidBodies) · [Shape](https://doc.babylonjs.com/features/featuresDeepDive/physics/shapes)
