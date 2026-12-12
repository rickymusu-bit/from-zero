import { contextPanel } from './context-editor'
import { shapes,solids } from '../science/solids'
export const axisFields = (prefix:string,values:number[],labels=['X','Y','Z']) => labels.map((label,i)=>
  `<label>${label}<input type="number" step="any" id="${prefix}${i}" value="${values[i]}"></label>`).join('')
const options=(items:Record<string,string>)=>Object.entries(items).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')
export const panel = `<header><div><small id="titleInfo">From Zero</small><h1>Sandbox fisica</h1></div>
  <div class="header-tools"><label class="atmosphere">Atmosfera<select id="air"><option value="air">Aria</option><option value="vacuum">Vuoto</option></select></label><button id="tools" aria-expanded="true">Strumenti</button> <button id="viewLock" aria-label="Blocca vista" title="Blocca vista" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path class="lock-open" d="M9 10V7a4 4 0 0 1 8 0"/><path class="lock-closed" d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><span>Blocca vista</span></button>
  <button id="home" aria-label="Centra vista" title="Centra vista"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></svg><span>Centra vista</span></button></div></header>
  <aside><nav><button data-tab="objects">Solidi</button><button data-tab="links">Giunti</button><button data-tab="measure">Misure</button><button data-tab="force">Forza</button><button data-tab="project">Progetto</button></nav>
  <section id="objects">
  <fieldset id="editor"><div class="pair"><label>Materiale<select id="material">${options(Object.fromEntries(Object.entries(solids).map(([k,v])=>[k,v.label])))}</select></label>
  <label>Forma<select id="shape">${options(shapes)}</select></label></div>
  <button id="newPiece" class="play">Nuovo pezzo</button><small id="placeHint">Tocca il terreno per posare il pezzo.</small>
  </fieldset><details id="preciseControls"><summary>Editor numerico e maniglie</summary><label>Pezzi nel mondo<select id="selection"><option value="">Nuovo pezzo</option></select></label><button id="focus">Inquadra pezzo</button>
  <fieldset id="geometry"><h3>Dimensioni · m</h3><div class="axes" id="sizes">${axisFields('size',[1,1,1])}</div>
  <h3>Centro · m</h3><div class="axes">${axisFields('pos',[0,.5,0])}</div>
  <h3>Rotazione · °</h3><div class="axes">${axisFields('rot',[0,0,0])}</div>
  <label>Maniglia 3D<select id="gizmo"><option value="none">Nessuna</option><option value="move">Trasla</option><option value="rotate">Ruota</option></select></label><label>Snap angolare<select id="snap"><option value="0">Libero</option><option>15</option><option>45</option><option>90</option></select></label>
  <output id="mass"></output><div class="actions"><button id="preview">Anteprima</button><button id="put" class="play">Posa</button>
  <button id="duplicate">Duplica</button><button id="delete">Elimina</button></div></fieldset></details></section>
  <section id="project" hidden></section><section id="force" hidden></section><section id="links" hidden></section><section id="measure" hidden><button id="meter">Metro · scegli due punti</button><button id="angle">Goniometro · tre punti</button>
  <details><summary>Punto nello spazio</summary><div class="axes">${axisFields('point',[0,0,0])}</div><button id="point">Usa coordinate</button></details>
  <div id="readings"></div><h3>Cronometro</h3><output id="watch"></output>
  <div class="actions"><button id="watchToggle">Avvia cronometro</button><button id="watchReset">Azzera</button></div></section>
  <p id="feedback" role="status"></p></aside>
  <div id="objectDock">${contextPanel}<output id="viewFeedback" role="status" hidden></output><footer><span id="mode"></span><time></time><button id="run" class="play">Simula</button>
  <button id="step">Passo singolo</button><button id="build" hidden>Costruisci</button><button id="reset">Ripristina</button></footer></div><dialog id="returnEditor"><h2>Torna alla costruzione</h2><p>Ripristina il progetto iniziale oppure adotta le pose attuali per una nuova prova da fermo.</p><div class="actions"><button id="original">Ripristina progetto iniziale</button><button id="useCurrent">Adotta pose attuali</button><button id="cancelReturn">Chiudi</button></div></dialog>`
