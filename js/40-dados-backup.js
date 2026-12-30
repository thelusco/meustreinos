/* =====================================================================
 * MEUS TREINOS 4.0.20 — IMPORTAÇÃO, EXPORTAÇÃO E RESTAURAÇÃO DE DADOS
 * Arquivo: js/40-dados-backup.js
 * Carregado na ordem definida em index.html.
 * As funções principais estão documentadas em português.
 * ===================================================================== */
'use strict';

/**
 * FUNÇÃO: download()
 * FINALIDADE: gera e disponibiliza um arquivo para download.
 */
function download(name,text,type){const a=h('a',{href:URL.createObjectURL(new Blob([text],{type})),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}

/**
 * FUNÇÃO: ensureXLSX()
 * FINALIDADE: carrega a biblioteca necessária para ler planilhas Excel.
 */
async function ensureXLSX(){
 if(window.XLSX)return window.XLSX;
 await new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
  script.onload=resolve;script.onerror=()=>reject(new Error('Não foi possível carregar o leitor de Excel. Verifique a conexão com a internet.'));
  document.head.appendChild(script);
 });
 if(!window.XLSX)throw new Error('Leitor de Excel indisponível.');
 return window.XLSX;
}
/**
 * FUNÇÃO: normName()
 * FINALIDADE: normaliza nomes para comparação sem diferenças de acentuação.
 */
function normName(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
/**
 * FUNÇÃO: importTechnique()
 * FINALIDADE: interpreta técnicas de execução informadas na planilha.
 */
function importTechnique(label,obs){
 const t=String(label||'').trim(),o=String(obs||'');
 const bi=(t+' '+o).match(/bi[\s-]*set\s*([A-Z]\d+)/i);
 const lower=t.toLowerCase();
 return {
  techniqueLabel:t,
  technique: /rest[\s-]*pause/i.test(t)?'rp':/drop[\s-]*set/i.test(t)?'drop':bi?'bi':'',
  biSetGroup:bi?bi[1].toUpperCase():null,
  dropSet:/drop[\s-]*set/i.test(t)?{lastSetOnly:true}:null,
  restPause:/rest[\s-]*pause/i.test(t)?{enabled:true,lastSetOnly:true}:null
 };
}
/**
 * FUNÇÃO: importExcel()
 * FINALIDADE: lê e importa fichas de treino de uma planilha Excel.
 */
async function importExcel(ev){
 const file=ev.target.files?.[0];if(!file)return;
 try{
  const XLSX=await ensureXLSX();
  const data=await file.arrayBuffer();
  const book=XLSX.read(data,{type:'array'});
  const parsed=[];
  for(const sheetName of book.SheetNames){
   if(!/^treino\s+[a-z0-9]+$/i.test(sheetName.trim()))continue;
   const rows=XLSX.utils.sheet_to_json(book.Sheets[sheetName],{header:1,defval:'',raw:false});
   if(rows.length<3)continue;
   const title=String(rows[0].find(v=>String(v).trim())||sheetName);
   const dash=title.match(/[—–-]\s*(.+)$/);
   const muscles=dash?dash[1].trim():'';
   const header=rows[1].map(v=>normName(v));
   const col=(...names)=>{for(const n of names){const ix=header.indexOf(normName(n));if(ix>=0)return ix}return -1};
   const ixName=col('Exercício','Exercicio'),ixSets=col('Séries','Series'),ixReps=col('Repetições / tempo','Repeticoes / tempo','Repetições','Repeticoes'),ixRest=col('Descanso'),ixTech=col('Técnica','Tecnica'),ixObs=col('Observações','Observacoes');
   if(ixName<0)continue;
   const exercises=[];
   rows.slice(2).forEach(row=>{
    const name=String(row[ixName]||'').trim();if(!name)return;
    const sets=Math.max(1,parseInt(String(row[ixSets]||'3').match(/\d+/)?.[0])||3);
    const reps=String(row[ixReps]||'10–12').trim();
    const rest=String(row[ixRest]||'60 s').trim();
    const technique=importTechnique(ixTech>=0?row[ixTech]:'',ixObs>=0?row[ixObs]:'');
    exercises.push({name,sets,reps,rest,observation:ixObs>=0?String(row[ixObs]||'').trim():'',...technique});
   });
   if(exercises.length)parsed.push({name:sheetName.trim(),muscles,exercises});
  }
  if(!parsed.length)throw new Error('Não encontrei abas no padrão “Treino A”, “Treino B” etc. com as colunas esperadas.');
  const summary=parsed.map(w=>`${w.name}: ${w.exercises.length} exercícios`).join('\n');
  if(!confirm(`Planilha lida com sucesso:\n${summary}\n\nImportar agora?\n• Treinos com o mesmo nome serão atualizados.\n• Exercícios existentes serão atualizados pelo nome.\n• Novos treinos e exercícios serão cadastrados.\n• Treinos que não estão na planilha e todo o histórico serão preservados.`))return;
  const before=JSON.stringify(S);
  try{localStorage.setItem(SAFE,before)}catch(e){if(!confirm('Não foi possível criar cópia de segurança automática. Deseja continuar mesmo assim?'))return}
  parsed.forEach(item=>{
   let w=S.w.find(x=>normName(x.n)===normName(item.name));
   if(!w){w={id:uid(),n:item.name,f:item.muscles,x:[]};S.w.push(w)}
   else if(item.muscles)w.f=item.muscles;
   item.exercises.forEach((incoming,index)=>{
    let lib=S.library.find(e=>normName(e.name)===normName(incoming.name));
    if(!lib){lib={id:uid(),name:incoming.name};S.library.push(lib)}
    let x=w.x.find(e=>e.exerciseId===lib.id);
    if(!x){x={exerciseId:lib.id};w.x.push(x)}
    Object.assign(x,{sets:incoming.sets,reps:incoming.reps,rest:incoming.rest,observation:incoming.observation,
     technique:incoming.technique,techniqueLabel:incoming.techniqueLabel,biSetGroup:incoming.biSetGroup,
     dropSet:incoming.dropSet,restPause:incoming.restPause});
   });
   w.x.sort((a,b)=>item.exercises.findIndex(e=>normName(e.name)===normName(ex(a.exerciseId).name))-item.exercises.findIndex(e=>normName(e.name)===normName(ex(b.exerciseId).name)));
  });
  save();render();
  alert(`Importação concluída! ${parsed.length} treinos foram criados/atualizados. O histórico anterior foi preservado.`);
 }catch(err){alert('Erro na importação: '+(err?.message||err))}
 finally{ev.target.value=''}
}

/**
 * FUNÇÃO: backup()
 * FINALIDADE: exporta uma cópia de segurança dos dados.
 */
function backup(){S.config.lastBackup=Date.now();download(`backup_treinos_${dkey(Date.now())}.json`,JSON.stringify(S),'application/json');save();render()}
/**
 * FUNÇÃO: csv()
 * FINALIDADE: exporta os registros de séries em formato CSV.
 */
function csv(){
 const rows=[['Data','Treino','Exercício','Série','Carga (kg)','Repetições','Tipo']];
 finished().forEach(s=>(s.exercises||[]).forEach(e=>doneSets(e).forEach((r,i)=>rows.push([br(s.endedAt),s.workoutName,e.name,i+1,r.actualWeight,r.actualReps,r.setType]))));
 download('treinos.csv','\ufeff'+rows.map(r=>r.map(v=>`"${String(v??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')}"`).join(';')).join('\r\n'),'text/csv');
}
/**
 * FUNÇÃO: apply()
 * FINALIDADE: aplica os dados de um backup e atualiza a interface.
 */
async function apply(data){
 try{
  const n=normalize(data);S=n;locked=false;warn='';drafts={};editId=null;
  save();await persistTail;go('treino');
 }catch(e){alert('Não foi possível gravar o backup. Os dados atuais foram mantidos.')}
}
/**
 * FUNÇÃO: restore()
 * FINALIDADE: valida e restaura um arquivo de backup.
 */
async function restore(ev){
 const f=ev.target.files[0];if(!f)return;const r=new FileReader();
 r.onload=async()=>{let d;try{d=JSON.parse(r.result);if(!Array.isArray(d.w)||!Array.isArray(d.library))throw 0}catch(e){return alert('Este arquivo não é um backup válido.')}
  if(!confirm(`Backup com ${d.w.length} treinos e ${(d.h||[]).length} registros. Substituir os dados atuais?`))return;
  try{localStorage.setItem(SAFE,JSON.stringify(S))}catch(e){if(!confirm('Sem espaço para guardar os dados atuais. Restaurar mesmo assim?'))return}
  await apply(d)};
 r.readAsText(f);
}
