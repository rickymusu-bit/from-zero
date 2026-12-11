import { axisFields } from './panel'
export const projectPanel=`<h3>Progetto locale</h3><div class="actions"><button id="save">Salva progetto</button><button id="load">Carica progetto</button></div>
  <div class="actions"><button id="undo">Annulla</button><button id="redo">Ripeti</button></div>
  <label>Passo del solver<select id="hz"><option value="60">60 Hz</option><option value="120">120 Hz</option></select></label>
  <button id="adopt">Adotta stato attuale</button>
  <details><summary>Selezione multipla</summary><button id="groupAdd">Includi pezzo selezionato</button><button id="groupClear">Svuota selezione</button>
  <output id="groupCount"></output><h3>Traslazione comune · m</h3><div class="axes">${axisFields('delta',[1,0,0])}</div><button id="groupMove">Sposta selezione</button></details>`
export const forcePanel=`<label>Pezzo su cui agire<select id="forceBody"></select></label>
  <h3>Punto locale · m</h3><div class="axes">${axisFields('forcePoint',[0,0,0])}</div><button id="forcePick">Tocca punto di forza</button>
  <h3>Direzione nel mondo</h3><div class="axes">${axisFields('direction',[1,0,0])}</div>
  <label>Intensità · N<input type="number" step="any" id="newtons" value="100"></label>
  <div class="actions"><button id="forceStart">Applica forza</button><button id="forceStop">Interrompi forza</button></div><output id="forceState"></output>
  <details id="science"><summary>Misure del solver</summary><output id="bodyStats"></output><output id="resources"></output></details>`
