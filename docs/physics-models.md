# Modelli fisici

Le unità interne sono m, kg, s, N, rad, J e W. La gravità vale 9,81 m/s². Le cifre arrotondate dell’interfaccia sono letture, mentre i criteri usano i valori del modello. I limiti dei componenti sono calibrati per questa vertical slice.

## Orologio e corpi rigidi

Babylon.js usa WebGL 2 e Havok Physics V2 con lockstep e passo di riferimento di 1/60 s. Il tempo in ingresso viene limitato a quattro passi per frame. La scheda nascosta sospende il ciclo e il primo frame al ritorno salta l’avanzamento. La prova campiona dopo il passo di Havok, anche quando il modello applicato è analitico. Il comportamento ammette tolleranze numeriche tra dispositivi.

Le forme di prova sono principalmente box, con attrito esplicito e restituzione zero. Le masse del prototipo vanno da 0,2 kg per la molla a circa 107,2 kg per il blocco di pietra. L’editor limita a 30 le parti per blueprint e il proprietario delle risorse di prova accetta fino a 60 corpi, appoggi compresi. L’anteprima è visuale. Una nuova prova ricrea forme e vincoli dai dati.

## M1 — Bilancia

Per la trave di legno, massa = densità × volume con densità 480 kg/m³ e dimensioni 4,25 × 0,10 × 0,18 m. Il centro di massa e l’inerzia diagonale del corpo rigido includono i campioni e il contributo degli assi paralleli. Il fulcro è 0,34 m sopra il centro geometrico della trave. I campioni solidali alla trave hanno masse nominali e distanza regolabile a passi di 0,25 m. Il modello non include deformazioni, giochi della cerniera o scorrimento dei campioni.

La cerniera Havok regge un corpo rigido con smorzamento angolare 1,2. A trave orizzontale il momento risultante è Σ mᵢ g dᵢ, con braccio firmato. Servono inclinazione ≤ 2°, velocità angolare < 0,03 rad/s, momento residuo ≤ 0,25 N·m e luce libera per 3 s. Per un ignoto a distanza d, la stima ideale è |Σ mᵢdᵢ|/d. L’errore ammesso è 5%, verificato dopo l’inserimento della stima. I valori discussi nelle fixture sono riservati alle prove.

Fixture di riferimento per la taratura. 10 kg a 1 m contro 5 kg a 2 m, oppure 6 kg e 6 kg a 1,5 m. Caso negativo con 10 kg a 2 m contro 5 kg a 0,5 m. L’angolo, le velocità e il contatto limite sono controllati sul tempo simulato.

## M2 — Carrello di sollevamento

La leva ha braccio corto di 0,5 m. Il manico ha corsa verticale i·Δh e la forza verticale applicata alla culla è η·i·F, con i = braccio lungo / braccio corto e η = 0,90. Le guide ideali e il fermo meccanico realizzati come vincoli Havok lasciano libere la risalita della culla e la traslazione del carrello nelle rispettive fasi. Il fermo blocca solo la culla. Il masso di 50 kg riceve la forza di contatto, con attrito 0,85, e rimane un corpo separato. Le ruote visualizzano lo spostamento della guida. Il rotolamento è modellato come resistenza equivalente con coefficiente 0,045, oppure 0,22 per il freno. La trazione si riduce avvicinandosi a 1,3 m/s e resta entro il valore impostato, fino a 200 N. La leva non include flessione, gioco né dinamica separata dei bracci.

Il lavoro immesso integra F·ds al manico e nella traslazione. La dissipazione mostrata somma perdite del leveraggio e resistenza alla traslazione. L’energia gravitazionale del masso a 0,20 m è 98,1 J, prima di contare culla, carrello e perdite. La prova richiede un sollevamento misurato ≥ 0,20 m, arrivo nel bersaglio e un secondo di stabilità. Le prove usano bracci lunghi di 2 e 2,5 m. Il braccio da 1,25 m è insufficiente anche a 200 N.

## M3 — Ponte

Le due travi affiancate sono corpi rigidi. Il carrello ha massa propria 10 kg e carico di prova 40 kg. La guida di prova mantiene la corsia laterale, lasciando traslazione longitudinale e caduta verticale libere. Il peso di legno è distribuito in modo uniforme, con densità 500 kg/m³, e metà del peso mobile si applica a ciascuna trave. Il modello approssima campate semplicemente appoggiate, con carico puntuale P alla distanza a dall’estremità di una lunghezza L.

Per una trave con carico lineare w, le reazioni sono Rₛ = wL/2 + P(L−a)/L e R𝒹 = wL + P − Rₛ. Il momento a distanza x è Rₛx − wx²/2 − P·max(0, x−a). Si verifica il massimo lungo la campata. Le soglie sono 190 N·m per la trave leggera, 470 N·m per la rinforzata e 420 N per il passaggio di carico di una traversa. Se un elemento supera la capacità, il modello rilascia i giunti e toglie la capacità di appoggio delle travi della prova. Inclinazione e quota distinguono perdita di appoggio, ribaltamento e caduta. Il modello vale per le due geometrie supportate, con corsia centrale e carico quasi statico. Flessione, fatica, rottura locale e analisi strutturale ingegneristica sono fuori dal modello.

La campata unica da 4 m con travi rinforzate e le due campate da 2 m con appoggio centrale sono riproducibili. Travi leggere sulla campata unica e pilastro assente sono casi negativi. Il carrello deve fermarsi sulla riva finale per 5 s.

## M4 e M5 — Ruota idraulica e trasmissione

Il canale fornisce ρ = 1000 kg/m³, Q = 0,025 m³/s e H = 0,8 m. La potenza idraulica disponibile ρgQH è 196,2 W. Numero, tipo di pale e immersione agiscono su un fattore di presa limitato a [0,1]. Il rendimento massimo di catalogo è 0,25. La velocità a vuoto è 0,85 √(2gH)/r. La curva della ruota ha forma τ(ω) = τₛ max(0, 1−ω/ω₀). La coppia di stallo è il minore tra la coppia nominale di catalogo e 4ηρgQH/ω₀. Di conseguenza il massimo di τ(ω)ω è ≤ ηρgQH. Con portata, salto o immersione nulli la coppia motrice è zero.

Si integra I·dω/dt = τ(ω) − τᵣ − cω con I = 0,12 kg·m² e c = 0,02 N·m·s/rad. Il modello scala angoli e velocità visuali alle grandezze calcolate. In M4 il carico resistente è 3,6 N·m. La ruota deve fornire almeno 30 W per 10 s. In M5 i rapporti sono 1:1, 2:1, 3:1 e 6:1, con rendimento 0,8. Valgono ωᵤ = ωᵢ/i, τᵤ = ηiτᵢ e Pᵤ = ηPᵢ, con carico riflesso τᵢ = τᵤ/(ηi). La macina deve sostenere 8 N·m a 30–60 rpm per 10 s. Il modello include l’inerzia equivalente del rotore, con ingranamento ideale, senza fluidodinamica, denti simulati o attrito dettagliato dei cuscinetti.

Le due fixture ruota sono r = 0,16 m con otto pale concave e r = 0,18 m con otto pale piatte, entrambe con immersione al 25% del raggio. Per la prima ruota passano 2:1 e 3:1, mentre 1:1 resta in stallo e 6:1 gira troppo lentamente. I test verificano anche assenza di flusso, carico eccessivo, bilancio energetico per 720 passi entro 0,1 J e presenza di un rapporto utile per ogni ruota validata.

## Banco libero

Cerniera e asse possono vincolare pezzi vicini, il giunto rigido blocca il moto relativo e la molla del catalogo usa il vincolo lineare Havok con 80 N/m e smorzamento 1,5 N·s/m. Questi sono vincoli dimostrativi su appoggi fissi. Corde, pulegge, fluidi 3D e ingranamento dei singoli denti restano fuori ambito.
