# Verifiche del prototipo

| Tappa | Verifiche eseguite | Esito |
| --- | --- | --- |
| A | Typecheck, lint, Vitest, build, Playwright Chromium in dev e sotto `/from-zero/` | Passate. WASM locale, caduta, attrito, cerniera e motore verificati con campioni a passo fisso. |
| B | Lint, Vitest, typecheck/build, Playwright desktop e profilo touch Pixel 7 | Passate. Preview, aggancio, modifica, prova, reset e annulla/ripeti verificati. |
| C | Vitest di statica, due bilanci positivi e uno negativo, stima di due oggetti, due sollevamenti e leva insufficiente | Passate. Havok richiede la creazione del vincolo prima di modificarne le collisioni. La culla è guidata e riceve la forza calcolata dalla leva. |
| D | Vitest di carichi/snapshot, Chromium con campata unica, due campate, pilastro assente e sovraccarico | Passate. La perdita di capacità è rappresentata dal rilascio dei giunti e degli appoggi del componente sovraccarico. |
| E | Vitest di bilancio energetico e verifica del catalogo, Chromium per due ruote e due rapporti validi, ruota asciutta e rapporti 1:1 e 6:1 | Passate. Il modello rotazionale determina il moto, con carico e perdite espliciti. |
| F | Campagna dalla bilancia alla macina, controlli visibili, ricaricamento, banco libero, layout e reset | Passate in Chromium desktop e in emulazione Pixel 7. Sono state corrette la composizione verticale del banco e l’accessibilità del pulsante di collaudo sui piccoli schermi. |
| G | Installazione da lockfile, typecheck, lint, build, 14 test unitari, 22 integrazioni browser, 10 verifiche end-to-end e sessione interattiva. | Passate. CI GitHub Actions configurata per ripetere installazione, build e suite. |

## Sessione interattiva

Partita percorsa attraverso l’interfaccia della build di produzione in Chromium 156 su Linux x86_64 con SwiftShader. La bilancia è stata calibrata con 8 kg a 1,25 m contro 10 kg a 1 m. Entrambi gli ignoti sono stati stimati nel margine. Il carrello ha consegnato il masso con una leva 5:1 e 160 N di picco. Il ponte a due campate ha sostenuto il transito e 5 s di stabilità. La ruota da 18 cm con pale piatte ha fornito 32 W per 10 s e ha alimentato la macina a 30,4 rpm e 8 N·m tramite il rapporto 3:1. Dopo l’installazione, un ricaricamento ha mostrato ancora cinque costruzioni operative e ha riaperto il banco libero.

## Prestazioni osservate

Campione di 1,8 s durante il trasferimento del masso in Chromium 156 su Linux x86_64 con SwiftShader. L’app riduce automaticamente la risoluzione di rendering quando il frame rate resta sotto la soglia del profilo.

| Profilo Chromium | Area di gioco | Media osservata |
| --- | --- | --- |
| Desktop | 1280 × 720 | 37,1 fps |
| Pixel 7 emulato, paesaggio | 820 × 393 | 58,4 fps |

Queste misure descrivono il renderer software del computer Cloud. La verifica degli obiettivi di frame rate su desktop con GPU e smartphone reali è ancora aperta.

## Limiti e scelte del prototipo

- L’assemblaggio avviene su porte e posizioni autorizzate dalle postazioni. Ogni prova resta disponibile dal taccuino presso il laboratorio. Il banco libero consente di riposizionare i pezzi su una griglia di ancoraggi. Il catalogo è rifornito per postazione e la disponibilità si ricava dai pezzi del blueprint, così ricaricamento e annulla/ripeti ricostruiscono anche l’inventario.
- Gli appoggi del ponte, la leva guidata e la trasmissione seguono i modelli dichiarati in [docs/physics-models.md](physics-models.md). Le mesh installate nel villaggio rappresentano le tecnologie con cinematica e animazioni commisurate al prototipo.
- Il browser desktop condiviso dell’ambiente ha restituito un errore WebGL. I collaudi grafici e funzionali sono stati eseguiti con Chromium e rendering software SwiftShader. L’Android reale e Safari iOS non erano disponibili. Il profilo touch Pixel 7 è un’emulazione Chromium e non una misura dell’hardware.
- Vite segnala un chunk JavaScript Babylon/Havok di circa 1 MB minificato (circa 253 kB gzip). Il WASM è distribuito come asset statico separato. Le priorità successive sono profilare su smartphone reali e ridurre il costo di avvio in base alle misure.
