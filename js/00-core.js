/* =====================================================================
 * MEUS TREINOS 4.0.20 — NÚCLEO, ESTADO, FUNÇÕES AUXILIARES, NORMALIZAÇÃO E ARMAZENAMENTO LOCAL
 * Arquivo: js/00-core.js
 * Carregado na ordem definida em index.html.
 * As funções principais estão documentadas em português.
 * ===================================================================== */
'use strict';

'use strict';
const KEY='treinos',SAFE='treinos-copia-seguranca',PLATE=['#d23b3b','#2766c4','#e0a800','#2e9157','#8b939e'];
const $=i=>document.getElementById(i);
const h=(tag,props,...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(props||{}))k==='style'?e.style.cssText=v:e[k]=v;e.append(...kids.flat().filter(k=>k!=null&&k!==false));return e};
const btn=(t,fn,cls)=>h('button',{type:'button',onclick:fn,className:cls||''},t);
const uid=()=>Date.now()+Math.floor(Math.random()*1000)/1000;
const num=v=>parseFloat(String(v??'').replace(',','.'))||0;
const dkey=t=>{const d=new Date(t);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const br=t=>new Date(t).toLocaleDateString('pt-BR');
let expandedExercises=new Set(),pageExpandAll=false;
let S,page='treino',menuOpen=false,editId=null,locked=false,warn='',drafts={},wake=null,calendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1),selectedDate=dkey(Date.now()),detailSessionId=null,summarySessionId=null;

/**
 * FUNÇÃO: muscleForExercise()
 * FINALIDADE: identifica o grupo muscular provável a partir do nome do exercício.
 */
function muscleForExercise(name){
 const n=String(name||'').toLowerCase();
 const rules=[
  [/supino|crucifixo|peck deck|crossover|voador/,'Peitoral'],
  [/desenvolvimento|elevação lateral|elevacao lateral|voador inverso|face pull/,'Ombros'],
  [/tríceps|triceps/,'Tríceps'],
  [/rosca|bíceps|biceps|martelo/,'Bíceps'],
  [/puxada|barra fixa|pulldown|remada/,'Costas'],
  [/agachamento|leg press|hack|extensora/,'Quadríceps'],
  [/flexora|stiff|levantamento terra/,'Posterior de coxa'],
  [/elevação pélvica|elevacao pelvica|hip thrust|glúteo|gluteo|coice/,'Glúteos'],
  [/abdutora|abdução|abducao/,'Glúteo médio / abdutores'],
  [/adutora|adução|aducao/,'Adutores'],
  [/panturrilha/,'Panturrilhas'],
  [/abdominal|prancha|dead bug/,'Abdômen'],
  [/mobilidade.*ombro|rotação externa|rotacao externa/,'Manguito rotador / ombros'],
  [/bike|elíptico|eliptico|esteira/,'Condicionamento cardiovascular']
 ];
 const hit=rules.find(([rx])=>rx.test(n));
 return hit?hit[1]:'';
}
/**
 * FUNÇÃO: normalize()
 * FINALIDADE: valida e completa a estrutura dos dados carregados.
 */
function normalize(d){
 d=d&&typeof d==='object'?d:{};
 for(const k of['w','h','library','sessions','deleted','bodyMeasurements'])if(!Array.isArray(d[k]))d[k]=[];
 d.w=d.w.filter(w=>!w.demo);d.goals=d.goals||{};
 d.w.forEach(w=>(w.x||[]).forEach(x=>{if(!String(x.observation||'').trim()){const lib=d.library.find(e=>e.id===x.exerciseId);x.observation=muscleForExercise(lib?.name||x.t||x.name||'');}}));
 d.config=Object.assign({rest:true,vibrate:true,wake:false,biset:true,extra:true,remind:7,theme:'light',lastBackup:0,adminPassword:'12345'},d.config);
 d.w.forEach(w=>{w.x=Array.isArray(w.x)?w.x:[];w.x.forEach(x=>{
  if(!d.library.some(e=>e.id===x.exerciseId)){const name=x.t||x.name||'Exercício';let e=d.library.find(e=>e.name===name);if(!e)d.library.push(e={id:uid(),name});x.exerciseId=e.id}
 })});
 d.schemaVersion=4;return d;
}
const DB_NAME='meus-treinos-local',DB_VERSION=1,DB_STORE='app';
let localDB=null,storageMode='localStorage',persistTail=Promise.resolve();
/**
 * FUNÇÃO: openLocalDB()
 * FINALIDADE: abre o banco IndexedDB utilizado para persistência local.
 */
function openLocalDB(){
 return new Promise((resolve,reject)=>{
  if(!('indexedDB' in window))return reject(new Error('IndexedDB não disponível neste navegador.'));
  const req=indexedDB.open(DB_NAME,DB_VERSION);
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(DB_STORE))db.createObjectStore(DB_STORE,{keyPath:'key'});};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error||new Error('Falha ao abrir o IndexedDB.'));
  req.onblocked=()=>reject(new Error('A abertura do banco local foi bloqueada por outra aba.'));
 });
}
/**
 * FUNÇÃO: idbReadState()
 * FINALIDADE: lê o estado salvo no IndexedDB.
 */
function idbReadState(){
 return new Promise((resolve,reject)=>{
  const tx=localDB.transaction(DB_STORE,'readonly'),req=tx.objectStore(DB_STORE).get('state');
  req.onsuccess=()=>resolve(req.result??null);
  req.onerror=()=>reject(req.error||new Error('Falha ao ler os dados locais.'));
  tx.onabort=()=>reject(tx.error||new Error('Leitura local cancelada.'));
 });
}
/**
 * FUNÇÃO: idbWriteState()
 * FINALIDADE: grava o estado do aplicativo no IndexedDB.
 */
function idbWriteState(value,savedAt=Date.now()){
 return new Promise((resolve,reject)=>{
  const tx=localDB.transaction(DB_STORE,'readwrite');
  tx.objectStore(DB_STORE).put({key:'state',value,savedAt});
  tx.oncomplete=()=>resolve();
  tx.onerror=()=>reject(tx.error||new Error('Falha ao gravar no IndexedDB.'));
  tx.onabort=()=>reject(tx.error||new Error('Gravação local cancelada.'));
 });
}
/**
 * FUNÇÃO: showStorageWarning()
 * FINALIDADE: exibe avisos sobre o armazenamento local.
 */
function showStorageWarning(message){
 warn=message;
 const node=$('warn');if(node)node.textContent=warn;
}
/**
 * FUNÇÃO: load()
 * FINALIDADE: carrega os dados e migra o armazenamento local quando necessário.
 */
async function load(){
 let raw=null;
 try{raw=localStorage.getItem(KEY)}catch(e){}
 try{
  localDB=await openLocalDB();
  const stored=await idbReadState();
  const mirrorAt=Number(localStorage.getItem('treinos-local-mirror-at')||0);
  if(stored && (!raw || Number(stored.savedAt||0)>=mirrorAt)){
   S=normalize(stored.value);
   storageMode='indexedDB';
  }else if(raw){
   if(!localStorage.getItem('treinos-backup-pre-4'))localStorage.setItem('treinos-backup-pre-4',raw);
   S=normalize(JSON.parse(raw));
   await idbWriteState(S,mirrorAt||Date.now());
   storageMode='indexedDB';
  }else{
   S=normalize(raw?JSON.parse(raw):{});
   await idbWriteState(S);
   storageMode='indexedDB';
   if(raw&&!localStorage.getItem('treinos-backup-pre-4'))localStorage.setItem('treinos-backup-pre-4',raw);
   if(raw)showStorageWarning('Dados migrados para o IndexedDB. A cópia anterior foi mantida como recuperação.');
  }
 }catch(e){
  localDB=null;storageMode='localStorage';
  try{
   S=normalize(raw?JSON.parse(raw):{});
   showStorageWarning('Armazenamento IndexedDB indisponível. O aplicativo continuará usando a cópia local de segurança. '+(e?.message||''));
  }catch(parseError){
   S=normalize({});locked=true;
   showStorageWarning('Não foi possível ler os dados salvos. Nada será gravado por cima. Restaure um backup em Ajustes.');
  }
 }
}
/**
 * FUNÇÃO: save()
 * FINALIDADE: persiste os dados no armazenamento local e mantém a fila de gravação.
 */
function save(){
 if(locked)return;
 let snapshot;
 try{
  snapshot=JSON.stringify(S);
  localStorage.setItem(KEY,snapshot);
  localStorage.setItem('treinos-local-mirror-at',String(Date.now()));
 }catch(e){
  showStorageWarning('Não foi possível atualizar a cópia local. Exporte um backup agora (Ajustes).');
  try{snapshot=JSON.stringify(S)}catch(_){return}
 }
 if(localDB&&storageMode==='indexedDB'){
  const value=JSON.parse(snapshot),savedAt=Number(localStorage.getItem('treinos-local-mirror-at')||Date.now());
  persistTail=persistTail.then(()=>idbWriteState(value,savedAt)).catch(e=>{
   storageMode='localStorage';
   showStorageWarning('Falha ao gravar no IndexedDB. Os dados continuam preservados na cópia local. '+(e?.message||''));
  });
 }
}
const ex=id=>S.library.find(e=>e.id===id)||{name:'Exercício'};
const active=()=>S.sessions.find(s=>s.status==='active');
const finished=()=>S.sessions.filter(s=>s.status==='finished');
const sessionVolume=s=>(s.exercises||[]).reduce((a,e)=>a+doneSets(e).reduce((v,r)=>v+(/s|min/.test(String(r.actualReps||''))?0:num(r.actualWeight)*num(r.actualReps)),0),0);
const sessionSets=s=>(s.exercises||[]).reduce((a,e)=>a+doneSets(e).length,0);
const sessionExercises=s=>(s.exercises||[]).filter(e=>doneSets(e).length).length;
const stamp=t=>new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const formatStopwatch=ms=>{const t=Math.max(0,Math.floor(ms));return `${Math.floor(t/60000)}:${String(Math.floor(t/1000)%60).padStart(2,'0')}.${String(t%1000).padStart(3,'0')}`};
const formatElapsed=ms=>{const sec=Math.max(0,Math.floor(ms/1000));return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`};

const isExtra=r=>r.setType==='drop'||r.setType==='restpause';
const doneSets=e=>(e?.setRecords||[]).filter(r=>r.status==='completed');
/**
 * FUNÇÃO: entry()
 * FINALIDADE: executa a rotina específica indicada pelo nome da função.
 */
function entry(a,x){let e=a.exercises.find(e=>e.exerciseId===x.exerciseId);if(!e)a.exercises.push(e={exerciseId:x.exerciseId,name:ex(x.exerciseId).name,setRecords:[]});return e}
const total=x=>Math.max(1,parseInt(x.sets)||1);
const restSecs=t=>{const n=parseInt(t)||0;return/min/.test(t)?n*60:n};

const REPO_IMAGE_IDS = [
  [/supino reto na máquina/i,'chest-press-machine'],[/supino reto \(barra ou máquina\)/i,'bench-press'],
  [/supino inclinado.*halter/i,'incline-dumbbell-press'],[/peck deck/i,'pec-deck'],[/crossover/i,'cable-crossover'],
  [/desenvolvimento.*halter/i,'overhead-press'],[/elevação lateral/i,'lateral-raises'],[/tríceps corda/i,'tricep-pushdowns'],
  [/tríceps testa/i,'overhead-triceps-extension'],[/leg press unilateral/i,'single-leg-leg-press'],[/leg press 45/i,'leg-press'],
  [/hack/i,'hack-squat'],[/extensora/i,'leg-extension'],[/adutora/i,'hip-adduction-machine'],
  [/panturrilha em pé/i,'standing-calf-raise-machine'],[/puxada.*frente/i,'lat-pulldown'],[/remada baixa/i,'seated-cable-row'],
  [/remada articulada/i,'machine-row'],[/pulldown unilateral/i,'lat-pulldown'],[/rosca scott/i,'machine-preacher-curl'],
  [/rosca martelo/i,'hammer-curls'],[/(mesa|cadeira) flexora/i,'leg-curl'],[/stiff.*halter/i,'dumbbell-romanian-deadlift'],
  [/elevação pélvica/i,'hip-thrusts'],[/stiff unilateral/i,'single-leg-romanian-deadlift'],[/abdução/i,'hip-abduction-machine'],
  [/panturrilha sentada|panturrilha sentado/i,'seated-calf-raise-machine'],[/supino inclinado.*máquina/i,'incline-bench-press'],
  [/puxada.*neutra/i,'lat-pulldown'],[/voador inverso/i,'rear-delt-fly'],[/rosca direta.*barra w/i,'ez-bar-curl'],
  [/tríceps polia.*barra v/i,'tricep-pushdowns'],[/mobilidade.*ombro.*rotação externa|mobilidade.*ombro.*rotacao externa/i,'band-external-rotation'],
  [/mobilidade.*ombro.*(elástico|elastico|faixa)|ombro.*mobilidade.*(elástico|elastico|faixa)/i,'band-dislocates'],
  [/rotação torácica|rotacao toracica/i,'thoracic-rotations'],[/barra fixa/i,'pull-up'],[/puxada alta/i,'lat-pulldown'],
  [/flexão de braço|flexao de braco/i,'push-up'],[/tríceps francês|triceps frances/i,'cable-overhead-triceps-extension'],
  [/abdominal infra.*declinado/i,'decline-crunch'],[/abdominal supra/i,'crunches'],[/abdominal bicicleta/i,'bicycle-crunch'],
  [/dead bug/i,'dead-bug'],[/prancha/i,'plank'],[/bike leve|bike ou elíptico|bike ou eliptico/i,'stationary-bike'],
  [/isometria na extensora|agachamento espanhol/i,'wall-sit'],[/cadeira extensora/i,'leg-extension'],
  [/mini band/i,'band-lateral-walk'],[/cadeira abdutora/i,'hip-abduction-machine'],[/cadeira adutora/i,'hip-adduction-machine'],
  [/equilíbrio em uma perna|equilibrio em uma perna/i,'single-leg-calf-raise'],
  [/supino inclinado articulado/i,'plate-loaded-incline-chest-press'],[/crucifixo inclinado no cabo/i,'cable-fly-low-to-high']
];
/**
 * FUNÇÃO: repoImageIdForExercise()
 * FINALIDADE: localiza o identificador de imagem associado ao exercício.
 */
function repoImageIdForExercise(name){
 const found=REPO_IMAGE_IDS.find(([rx])=>rx.test(String(name||'')));
 return found?found[1]:null;
}
/**
 * FUNÇÃO: exerciseImages()
 * FINALIDADE: monta a área visual com imagens demonstrativas do exercício.
 */
function exerciseImages(name, customImage){
 const wrap=h('details',{className:'exercise-images'});
 wrap.append(h('summary',{},'Imagens do exercício'));
 const body=h('div',{className:'exercise-image-grid'});
 const id=repoImageIdForExercise(name);
 if(customImage){
  const im=h('img',{alt:'Demonstração de '+name,loading:'lazy'});
  im.onerror=()=>{im.hidden=true;};
  im.src=customImage;body.append(im);
 }else if(id){
  const frames=['start','end'];
  frames.forEach(frame=>{
   const figure=h('figure',{});
   figure.append(h('figcaption',{},frame==='start'?'Posição inicial':'Posição final'));
   const im=h('img',{alt:(frame==='start'?'Posição inicial':'Posição final')+' — '+name,loading:'lazy'});
   let attempt=0;
   im.onerror=()=>{attempt++;if(attempt===1)im.src='https://raw.githubusercontent.com/MarvinNazari/exercise-images/main/images/'+id+'/'+frame+'.webp';else im.hidden=true;};
   im.src='https://cdn.jsdelivr.net/gh/MarvinNazari/exercise-images@main/images/'+id+'/'+frame+'.webp';
   figure.append(im);body.append(figure);
  });
 }else body.append(h('p',{className:'muted-image'},'Ainda não há imagem mapeada para este exercício.'));
 wrap.append(body);return wrap;
}
/**
 * FUNÇÃO: previous()
 * FINALIDADE: recupera os registros anteriores de um exercício.
 */
function previous(id){for(const s of finished().sort((a,b)=>b.endedAt-a.endedAt)){const r=doneSets((s.exercises||[]).find(e=>e.exerciseId===id));if(r.length)return r}return[]}
