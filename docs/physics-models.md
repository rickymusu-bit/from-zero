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

## M1 · Corpi del cantiere

La superficie di 24 × 24 m ha campioni ogni 0,5 m, centro pianeggiante e rialzi perimetrali. La mesh triangolata visibile genera anche la shape statica. La scelta evita rebuild durante M1. La destinazione di 2 × 2 m è segnaletica a terra. Tutti i 19 pezzi e i quattro lavoratori sono corpi dinamici. Ogni reset rigenera la geometria e le pose iniziali dagli stessi dati.

Per la pietra omogenea, V = L H B e m = ρV. Per il cilindro V = πr²L. L’asse lungo del monolite è X locale, quello del cilindro è Y locale. Il tensore della pietra vale m/12 volte (H²+B², L²+B², L²+H²), cioè (21,87, 763,33, 758,53) kg·m². Per il palo, I assiale = mr²/2 e I trasversale = m(3r²+L²)/12. L’adapter passa I/m esplicitamente con centro di massa geometrico.

La densità della pietra è ricavata dalla massa e dalle dimensioni del piano. Per il legno si assume 520 kg/m³. I pali da 2, 4 e 6 m hanno diametro rispettivamente 0,12, 0,18 e 0,24 m. I coefficienti di attrito sono ipotesi illustrative per superfici asciutte, pietra 0,55, legno 0,45 e suolo 0,60. La combinazione predefinita del plugin è il minimo della coppia. Statico e dinamico sono impostati dal medesimo coefficiente, la restituzione è zero. Il banco confronta l’innesco con tan θ = μ. Il rotolamento nasce dal contatto del cilindro con il piano. I pezzi restano rigidi e integri in M1.

### Tempo, forze e manipolazione

Un solo orologio accumula tempo visibile, eventualmente moltiplicato per 2, fino a quattro passi per frame. Il cantiere tiene disattivato l’avanzamento automatico della scena. Ogni tick controlla l’ordine e la raggiungibilità, applica gli impulsi ai punti mondiali, chiama una volta il plugin, riceve contatti e pose e aggiorna gli strumenti. Il primo frame dopo il ritorno alla scheda riceve zero tempo. La frequenza grafica può limitare la velocità di simulazione. La pausa mantiene i corpi, le velocità e l’ordine in corso.

I quattro corpi convessi rappresentano lavoratori accovacciati di 72 kg. Il comando M1 usa al massimo uno di loro per 0,4 s, con portata di 1,15 m dal centro e spinta orizzontale diretta verso il punto. Prima di ogni impulso si verifica tramite raycast l’accesso alla superficie e la presenza di terreno sotto il lavoratore. La tolleranza fra punto selezionato e prima intersezione è 4,5 cm. La perdita del contatto interrompe la spinta. Le ipotesi di 180 N e 120 W sono limiti illustrativi per questa singola azione. Posizioni di lavoro, forza e quantità sono nel catalogo dello scenario.

Si applica J = F Δt al pezzo e −J al lavoratore nello stesso punto. La spinta assume il minore fra 180 N e 120 W / max(0,01 m/s, velocità relativa proiettata). La velocità del punto include ω × r per entrambi i corpi. Si tratta di un limite istantaneo campionato, senza integrazione di fatica o modello muscolare. Attrito, massa e reazioni del terreno regolano il moto dei due corpi. La freccia gialla indica mg, la turchese la direzione di spinta prevista o applicata. Le frecce hanno lunghezza convenzionale, i valori numerici sono in N. Non si visualizza una pressione di appoggio inferita dalla sola posa.

La spinta locale serve a provare la manipolazione in M1. Percorsi, sollevamento, trasporto e lavoro sostenuto richiedono M4. I valori sono parametri di un gioco e non qualificano operazioni edilizie o di sollevamento reali.
