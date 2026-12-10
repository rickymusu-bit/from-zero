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
