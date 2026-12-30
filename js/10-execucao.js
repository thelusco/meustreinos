/* =====================================================================
 * MEUS TREINOS 4.0.20 — EXECUÇÃO DO TREINO, SÉRIES, CRONÔMETROS E NOTIFICAÇÕES
 * Arquivo: js/10-execucao.js
 * Carregado na ordem definida em index.html.
 * As funções principais estão documentadas em português.
 * ===================================================================== */
'use strict';

/**
 * FUNÇÃO: startRest()
 * FINALIDADE: inicia o cronômetro de descanso da série.
 */
function startRest(sec){const a=active();if(!a||!S.config.rest||!sec)return;a.restEnd=Date.now()+sec*1000;a.buzzed=false;save();tick()}
/**
 * FUNÇÃO: tickStopwatch()
 * FINALIDADE: atualiza os cronômetros de exercícios por tempo.
 */
function tickStopwatch(){
 (active()?.exercises||[]).forEach(e=>{if(!e.activeTimerStartedAt)return;const node=$('set-timer-'+e.exerciseId);if(node)node.textContent=formatStopwatch(Date.now()-e.activeTimerStartedAt)});
}
let lastWorkoutInteractionAt=Date.now(),idleNotificationSent=false;
/**
 * FUNÇÃO: requestWorkoutNotificationPermission()
 * FINALIDADE: solicita permissão para enviar notificações.
 */
function requestWorkoutNotificationPermission(){
 if('Notification' in window&&Notification.permission==='default'){
  Notification.requestPermission().catch(()=>{});
 }
}
/**
 * FUNÇÃO: noteWorkoutInteraction()
 * FINALIDADE: registra a última interação do usuário com o treino.
 */
function noteWorkoutInteraction(){
 if(!active())return;
 lastWorkoutInteractionAt=Date.now();
 idleNotificationSent=false;
}
/**
 * FUNÇÃO: sendWorkoutIdleNotification()
 * FINALIDADE: envia aviso quando há treino sem interação por 15 minutos.
 */
async function sendWorkoutIdleNotification(){
 if(idleNotificationSent||!active()||!('Notification' in window)||Notification.permission!=='granted')return;
 idleNotificationSent=true;
 const title='Meus Treinos — treino em andamento';
 const options={body:'Você está há 15 minutos sem interagir com o treino. Verifique se ele ainda está em andamento.',tag:'meus-treinos-inatividade',renotify:false};
 try{
  if('serviceWorker' in navigator){
   const reg=await navigator.serviceWorker.ready;
   await reg.showNotification(title,options);
  }else new Notification(title,options);
 }catch(e){
  try{new Notification(title,options)}catch(_){}
 }
}
/**
 * FUNÇÃO: checkWorkoutIdle()
 * FINALIDADE: verifica se o treino está sem interação.
 */
function checkWorkoutIdle(){
 if(!active()){idleNotificationSent=false;return}
 if(!idleNotificationSent&&Date.now()-lastWorkoutInteractionAt>=15*60*1000)sendWorkoutIdleNotification();
}
['pointerdown','keydown','input','change','touchstart'].forEach(type=>document.addEventListener(type,noteWorkoutInteraction,{capture:true,passive:true}));
/**
 * FUNÇÃO: tick()
 * FINALIDADE: atualiza os cronômetros, descanso e avisos em execução.
 */
function tick(){
 const a=active(),el=$('timer');
 checkWorkoutIdle();
 if(a&&el){const s=Math.floor((Date.now()-a.startedAt)/1000);el.textContent=`${Math.floor(s/60)} min ${s%60} s`}
 tickStopwatch();
 const bar=$('rest');if(!a?.restEnd){bar.hidden=true;return}
 const left=Math.ceil((a.restEnd-Date.now())/1000);
 if(!bar.firstChild||bar.hidden)bar.replaceChildren(h('span',{},'Descanso ',h('b',{id:'left'})),btn('+30 s',()=>{a.restEnd=Math.max(Date.now(),a.restEnd)+30000;a.buzzed=false;save();tick()}),btn('Encerrar',()=>{delete a.restEnd;save();tick()}));
 bar.hidden=false;$('left').textContent=left>0?`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`:'acabou';
 if(left<=0&&!a.buzzed){a.buzzed=true;save();if(S.config.vibrate&&navigator.vibrate)navigator.vibrate([250,100,250])}
}
/**
 * FUNÇÃO: keepAwake()
 * FINALIDADE: solicita que a tela permaneça ligada durante o treino.
 */
async function keepAwake(){try{if(S.config.wake&&active()&&!document.hidden){if(!wake||wake.released)wake=await navigator.wakeLock?.request('screen')}else{await wake?.release();wake=null}}catch(e){}}

/**
 * FUNÇÃO: setCurrentExercise()
 * FINALIDADE: determina o exercício atual e o próximo do bi-set.
 */
function setCurrentExercise(a,w){
 const current=(w?.x||[]).find(x=>{
  const e=entry(a,x),n=doneSets(e).filter(r=>!isExtra(r)).length;
  return e.status!=='skipped'&&n<total(x);
 });
 const pair=current&&S.config.biset&&current.biSetGroup
  ?(w?.x||[]).find(o=>{
    const q=entry(a,o),count=doneSets(q).filter(r=>!isExtra(r)).length;
    return o!==current&&o.biSetGroup===current.biSetGroup&&q.status!=='skipped'&&count<total(o);
   }):null;
 expandedExercises=new Set(current?[current.exerciseId,...(pair?[pair.exerciseId]:[])]:[]);pageExpandAll=false;
}
/**
 * FUNÇÃO: toggleExercise()
 * FINALIDADE: expande ou recolhe os detalhes de um exercício.
 */
function toggleExercise(id){
 if(expandedExercises.has(id))expandedExercises.delete(id);else expandedExercises.add(id);
 pageExpandAll=false;render();
}
/**
 * FUNÇÃO: expandAllExercises()
 * FINALIDADE: expande ou recolhe todos os exercícios da ficha.
 */
function expandAllExercises(w,expand){
 expandedExercises=new Set(expand?(w?.x||[]).map(x=>x.exerciseId):[]);
 pageExpandAll=expand;render();
}
/**
 * FUNÇÃO: start()
 * FINALIDADE: inicia uma nova sessão de treino.
 */
function start(w){
 if(active())return;
 requestWorkoutNotificationPermission();
 lastWorkoutInteractionAt=Date.now();idleNotificationSent=false;
 S.sessions.unshift({id:uid(),workoutId:w.id,workoutName:w.n,startedAt:Date.now(),date:dkey(Date.now()),status:'active',exercises:[]});
 drafts={};setCurrentExercise(active(),w);save();render();keepAwake();scrollTo(0,0);
}
/**
 * FUNÇÃO: finish()
 * FINALIDADE: finaliza ou descarta a sessão em andamento.
 */
function finish(discard){
 const a=active();if(!a)return;
 const w=S.w.find(w=>w.id===a.workoutId);
 if(discard){
  if(!confirm('Descartar este treino? As séries não serão salvas.'))return;
  S.sessions=S.sessions.filter(s=>s!==a);
 }else{
  const pending=(w?.x||[]).filter(x=>{
   const e=entry(a,x),n=doneSets(e).filter(r=>!isExtra(r)).length;
   return e.status!=='skipped'&&n<total(x);
  });
  if(pending.length&&!confirm(`Ainda há ${pending.length} exercício(s) não concluído(s). Deseja finalizar o treino mesmo assim?`))return;
  if(!confirm('Finalizar o treino?'))return;
  (w?.x||[]).forEach(x=>{const e=entry(a,x),r=doneSets(e);e.completed=e.status!=='skipped'&&r.filter(r=>!isExtra(r)).length>=total(x);if(r.length)e.load=r[r.length-1].actualWeight});
  (a.exercises||[]).forEach(e=>delete e.activeTimerStartedAt);Object.assign(a,{status:'finished',endedAt:Date.now(),durationMs:Date.now()-a.startedAt});delete a.restEnd;
  S.h.unshift({id:a.workoutId,n:a.workoutName,t:a.endedAt,date:dkey(a.endedAt),sessionId:a.id,durationMs:a.durationMs});
  summarySessionId=a.id;
 }
 idleNotificationSent=false;lastWorkoutInteractionAt=Date.now();
 save();render();keepAwake();
}
/**
 * FUNÇÃO: card()
 * FINALIDADE: monta o cartão de execução de um exercício e suas séries.
 */
function card(a,w,x,i){
 const e=entry(a,x),all=doneSets(e),n=all.filter(r=>!isExtra(r)).length,N=total(x);
 const skipped=e.status==='skipped',done=skipped||n>=N,expanded=expandedExercises.has(x.exerciseId);
 const current=(w?.x||[]).find(o=>{
  const q=entry(a,o),count=doneSets(q).filter(r=>!isExtra(r)).length;
  return q.status!=='skipped'&&count<total(o);
 });
 const currentPair=current&&S.config.biset&&current.biSetGroup
  ?(w?.x||[]).find(o=>{
    const q=entry(a,o),count=doneSets(q).filter(r=>!isExtra(r)).length;
    return o!==current&&o.biSetGroup===current.biSetGroup&&q.status!=='skipped'&&count<total(o);
   }):null;
 const isCurrent=!!current&&(current.exerciseId===x.exerciseId||currentPair?.exerciseId===x.exerciseId);
 const prev=previous(x.exerciseId),p=prev[Math.min(n,prev.length-1)],last=all[all.length-1];
 const d=drafts[x.exerciseId]??={kg:last?.actualWeight??p?.actualWeight??x.c??'',reps:p?.actualReps??(String(x.reps||'').match(/\d+/)?.[0]||'')};
 const field=(label,k)=>h('label',{},h('small',{},label),h('input',{value:d[k],inputMode:'decimal',oninput:ev=>d[k]=ev.target.value}));
 const advance=(completedExercise,completedSet)=>{
  let next=null;
  const pair=S.config.biset&&completedExercise.biSetGroup
   ?(w?.x||[]).find(o=>o!==completedExercise&&o.biSetGroup===completedExercise.biSetGroup):null;
  if(pair){
   const pe=entry(a,pair),pn=doneSets(pe).filter(r=>!isExtra(r)).length;
   const ce=entry(a,completedExercise),cn=doneSets(ce).filter(r=>!isExtra(r)).length;
   if(pe.status!=='skipped'&&pn<Math.min(total(pair),completedSet))next=pair;
   else if(ce.status!=='skipped'&&cn<total(completedExercise))next=completedExercise;
  }
  if(!next)next=(w?.x||[]).find(o=>{
   const q=entry(a,o),count=doneSets(q).filter(r=>!isExtra(r)).length;
   return q.status!=='skipped'&&count<total(o);
  });
  const nextPair=next&&S.config.biset&&next.biSetGroup
   ?(w?.x||[]).find(o=>{
    const q=entry(a,o),count=doneSets(q).filter(r=>!isExtra(r)).length;
    return o!==next&&o.biSetGroup===next.biSetGroup&&q.status!=='skipped'&&count<total(o);
   }):null;
  expandedExercises=new Set(next?[next.exerciseId,...(nextPair?[nextPair.exerciseId]:[])]:[]);pageExpandAll=false;
 };
 const add=type=>{
  e.status='';e.setRecords=doneSets(e);
  e.setRecords.push({setNumber:e.setRecords.length+1,actualWeight:d.kg,actualReps:d.reps,status:'completed',setType:type,completedAt:Date.now()});
  x.c=d.kg;save();
  const pair=S.config.biset&&x.biSetGroup&&w.x.find(o=>o!==x&&o.biSetGroup===x.biSetGroup);
  const behind=pair&&doneSets(entry(a,pair)).filter(r=>!isExtra(r)).length<Math.min(total(pair),n+1);
  advance(x,n+1);render();
  if(type==='restpause'||type==='drop')startRest(restSecs(x.rest));
  else if(n+1>=N&&S.config.extra&&x.restPause?.enabled)startRest(15);
  else if(!behind)startRest(restSecs(x.rest));
  if(pair&&type==='working')$('x'+pair.exerciseId)?.scrollIntoView({behavior:'smooth',block:'center'});
 };
 const skip=()=>{
  if(!confirm('Pular este exercício? Ele ficará marcado em vermelho.'))return;
  delete e.activeTimerStartedAt;e.status='skipped';save();advance();render();
 };
 const reopen=()=>{e.status='';save();expandedExercises=new Set([x.exerciseId]);pageExpandAll=false;render()};
 const tech=[x.biSetGroup&&'Bi-set '+x.biSetGroup,x.dropSet&&'Drop-set na última',x.restPause?.enabled&&'Rest-pause na última'].filter(Boolean).join(', ');
 const extra=done&&S.config.extra&&(x.restPause?.enabled?'restpause':x.dropSet?'drop':null);
 const color=skipped?'#d32f2f':done?'var(--ok)':isCurrent?(currentPair?'#9b59d0':'#e0a800'):'#737b86';
 const header=h('div',{className:'exercise-heading'},
  h('div',{style:'min-width:0;flex:1'},h('h2',{style:'margin:0'},ex(x.exerciseId).name),
   h('small',{},skipped?'Pulado':done?'Concluído':`${n} de ${N} séries concluídas`)),
  btn(expanded?'−':'+',()=>toggleExercise(x.exerciseId),'exercise-toggle'));
 const content=expanded?[
  h('small',{},`${N} séries de ${x.reps||'?'}, descanso ${x.rest||'livre'}`),
  tech&&h('p',{className:'tag'},tech),
  h('div',{className:'exercise-top-actions'},
   x.observation&&btn('ⓘ Informações',()=>alert(x.observation),'big'),
   !done&&btn('Pular exercício',skip,'big')),
  exerciseImages(ex(x.exerciseId).name,ex(x.exerciseId).img),
  prev.length?h('p',{},h('small',{},'Anterior: '+prev.map(r=>`${r.actualWeight||'–'} kg × ${r.actualReps||'–'}`).join(' | '))):null,
  !done&&!x.timed?h('div',{className:'r'},field('Carga (kg)','kg'),field('Repetições','reps')):null,
  !done&&x.timed?h('div',{className:'set-timer',id:'set-timer-'+x.exerciseId},e.activeTimerStartedAt?formatStopwatch(Date.now()-e.activeTimerStartedAt):'0:00.000'):null,
  all.length?h('div',{className:'set-record-list'},h('b',{},'Séries registradas'),all.map((r,j)=>h('p',{},r.durationSeconds!=null?`Série ${j+1}: ${formatElapsed(r.durationSeconds*1000)} registrados`:`Série ${j+1}: ${r.actualWeight||'–'} kg × ${r.actualReps||'–'} reps`))):null,
  !done&&x.timed?h('div',{className:'set-actions'},e.activeTimerStartedAt?btn('■ Parar e concluir série',()=>{const seconds=Math.max(1,Math.floor((Date.now()-e.activeTimerStartedAt)/1000));delete e.activeTimerStartedAt;e.setRecords=doneSets(e);e.setRecords.push({setNumber:e.setRecords.length+1,actualWeight:'',actualReps:`${seconds} s`,durationSeconds:seconds,status:'completed',setType:'working',completedAt:Date.now()});save();advance(x,n+1);render();if(n+1<N)startRest(restSecs(x.rest))},'go big complete-set'):btn(`▶ Iniciar série ${n+1} de ${N}`,()=>{e.activeTimerStartedAt=Date.now();save();render()},'go big complete-set')):null,
  !done&&x.timed?btn('+ Série',()=>{const choice=prompt('Adicionar mais uma série:\n1 - Somente neste treino\n2 - Neste e em todos os treinos futuros','1');if(choice===null||!['1','2'].includes(choice.trim()))return;if(choice.trim()==='2'){S.w.forEach(plan=>plan.x.forEach(item=>{if(item.exerciseId===x.exerciseId)item.sets=(parseInt(item.sets)||1)+1;}));}else x.sets=N+1;save();render()},'big'):null,
  !done&&!x.timed?h('div',{className:'set-actions'},
   btn(`✓ Concluir série ${n+1} de ${N}`,()=>add('working'),'go big complete-set'),
   btn('+ Série',()=>{
    const choice=prompt('Adicionar mais uma série:\n1 - Somente neste treino\n2 - Neste e em todos os treinos futuros','1');
    if(choice===null||!['1','2'].includes(choice.trim()))return;
    if(choice.trim()==='2'){
     S.w.forEach(plan=>plan.x.forEach(item=>{if(item.exerciseId===x.exerciseId)item.sets=(parseInt(item.sets)||1)+1;}));
    }else x.sets=N+1;
    save();render();
   },'add-set')):null,
  done&&btn('Reabrir exercício',reopen,'big'),
  extra&&!all.some(isExtra)&&btn(extra==='drop'?'Registrar drop-set (reduza a carga antes)':'Registrar rest-pause (ajuste as reps)',()=>add(extra),'big'),
  all.length?h('div',{className:'set-utility'},btn('Desfazer última série',()=>{e.setRecords=all.slice(0,-1);save();render()})):null
 ].filter(Boolean):[];
 return h('section',{className:'c'+(done?' done':''),id:'x'+x.exerciseId,style:`--p:${color}`},header,...content);
}
