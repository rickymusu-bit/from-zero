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
