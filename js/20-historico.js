/* =====================================================================
 * MEUS TREINOS 4.0.20 — HISTÓRICO, EDIÇÃO DE SESSÕES, RESUMOS E CALENDÁRIO
 * Arquivo: js/20-historico.js
 * Carregado na ordem definida em index.html.
 * As funções principais estão documentadas em português.
 * ===================================================================== */
'use strict';

/**
 * FUNÇÃO: goalBar()
 * FINALIDADE: calcula e apresenta o progresso da meta semanal.
 */
function goalBar(){
 const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);
 const n=S.h.filter(x=>x.t>=+d).length,g=S.goals.weeklySessions||5;
 return h('div',{className:'c'},h('p',{},`Semana: ${n} de ${g} treinos`),h('progress',{max:g,value:Math.min(n,g)}));
}
/**
 * FUNÇÃO: showSession()
 * FINALIDADE: abre os detalhes de uma sessão no histórico.
 */
function showSession(id){detailSessionId=id;go('relatorios')}
/**
 * FUNÇÃO: deleteSession()
 * FINALIDADE: exclui uma sessão após validar a senha administrativa.
 */
function deleteSession(s){
 const password=prompt('Senha de administrador para excluir este treino:');
 if(password===null)return;
 if(password!==String(S.config.adminPassword||'12345'))return alert('Senha incorreta. O treino não foi excluído.');
 if(!confirm('Confirma a exclusão permanente deste treino do histórico?'))return;
 S.sessions=S.sessions.filter(x=>x.id!==s.id);S.h=S.h.filter(x=>x.sessionId!==s.id);
 save();detailSessionId=null;render();
}
let edit=null;
const adminOk=msg=>{const p=prompt(msg);if(p===null)return false;if(p!==String(S.config.adminPassword||'12345')){alert('Senha incorreta. O histórico não foi alterado.');return false}return true};
const hhmm=t=>new Date(t).toTimeString().slice(0,5);
const plan=s=>S.w.find(w=>w.id===s.workoutId)?.x||[];
/**
 * FUNÇÃO: newSet()
 * FINALIDADE: prepara os dados iniciais de uma nova série.
 */
function newSet(x){
  const last=finished().sort((a,b)=>b.endedAt-a.endedAt).map(s=>doneSets((s.exercises||[]).find(e=>e.exerciseId===x?.exerciseId)).filter(r=>!isExtra(r)).pop()).find(Boolean);
  return{on:true,kg:last?.actualWeight||'',reps:x?.timed?'':(parseInt(x?.reps)||''),sec:last?.durationSeconds||'',timed:!!x?.timed,type:'working'};
}
/**
 * FUNÇÃO: startEdit()
 * FINALIDADE: prepara uma sessão do histórico para edição.
 */
function startEdit(s){
  const items=(s.exercises||[]).map(e=>({id:e.exerciseId,name:e.name||ex(e.exerciseId).name,sets:doneSets(e).map(r=>({on:true,orig:r,kg:r.actualWeight||'',reps:r.actualReps||'',sec:r.durationSeconds||'',timed:r.durationSeconds!=null,type:r.setType}))}));
  plan(s).forEach(x=>{
    let it=items.find(i=>i.id===x.exerciseId);
    if(!it)items.push(it={id:x.exerciseId,name:ex(x.exerciseId).name,sets:[]});
    for(let n=it.sets.filter(r=>!isExtra({setType:r.type})).length;n<total(x);n++)it.sets.push({...newSet(x),on:false});
  });
  edit={id:s.id,date:dkey(s.startedAt),start:hhmm(s.startedAt),end:hhmm(s.endedAt),orig:[dkey(s.startedAt),hhmm(s.startedAt),hhmm(s.endedAt)].join(),items};
  render();scrollTo(0,0);
}
/**
 * FUNÇÃO: saveEdit()
 * FINALIDADE: salva as alterações realizadas em uma sessão do histórico.
 */
function saveEdit(s){
  let start=s.startedAt,end=s.endedAt;
  if([edit.date,edit.start,edit.end].join()!==edit.orig){
    start=new Date(`${edit.date}T${edit.start}`).getTime();end=new Date(`${edit.date}T${edit.end}`).getTime();
    if(!start||!end)return alert('Preencha o dia e os horários.');
    if(end<start){const d=new Date(end);d.setDate(d.getDate()+1);end=d.getTime()}
    if(end>Date.now())return alert('O término não pode ficar no futuro.');
  }
  if(!edit.items.some(i=>i.sets.some(r=>r.on)))return alert('Marque pelo menos uma série como concluída.');
  if(edit.items.some(i=>i.sets.some(r=>r.on&&r.timed&&!(num(r.sec)>0))))return alert('Informe os segundos das séries por tempo marcadas.');
  s.exercises=s.exercises||[];
  if(pending===s){S.sessions.push(s);S.h.push({id:s.workoutId,n:s.workoutName,sessionId:s.id});pending=null}
  edit.items.forEach(it=>{
    const recs=it.sets.filter(r=>r.on).map((r,i)=>({...(r.orig||{status:'completed',setType:'working',completedAt:end}),setNumber:i+1,actualWeight:r.timed?'':r.kg,actualReps:r.timed?`${num(r.sec)} s`:r.reps,...(r.timed?{durationSeconds:num(r.sec)}:{})}));
    let e=s.exercises.find(e=>e.exerciseId===it.id);
    if(!e){if(!recs.length)return;s.exercises.push(e={exerciseId:it.id,name:it.name})}
    e.setRecords=recs;
    const x=plan(s).find(x=>x.exerciseId===it.id);
    if(recs.length){delete e.status;e.load=recs[recs.length-1].actualWeight}
    e.completed=!!x&&recs.filter(r=>!isExtra(r)).length>=total(x);
  });
  Object.assign(s,{startedAt:start,endedAt:end,durationMs:end-start,date:dkey(start)});
  S.h.forEach(x=>{if(x.sessionId===s.id)Object.assign(x,{t:end,date:dkey(end),durationMs:end-start})});
  S.h.sort((a,b)=>(b.t||0)-(a.t||0));
  selectedDate=dkey(end);edit=null;save();render();scrollTo(0,0);
}
/**
 * FUNÇÃO: editView()
 * FINALIDADE: monta a tela de edição de uma sessão.
 */
function editView(s){
  const inp=(o,k,type,label)=>h('label',{},h('small',{},label),h('input',{type,value:o[k],oninput:ev=>o[k]=ev.target.value}));
  const all=v=>{edit.items.forEach(i=>i.sets.forEach(r=>r.on=v));render()};
  return h('div',{className:'c'},h('h2',{},'Editar '+(s.workoutName||'treino')),
    inp(edit,'date','date','Dia do treino'),
    h('div',{className:'r'},inp(edit,'start','time','Início'),inp(edit,'end','time','Término')),
    h('div',{className:'r'},btn('Concluir todas',()=>all(true)),btn('Desmarcar todas',()=>all(false))),
    edit.items.map(it=>h('section',{className:'c'},h('b',{},it.name),
      it.sets.map((r,i)=>h('div',{},
        h('label',{style:'display:flex;gap:10px;align-items:center'},h('input',{type:'checkbox',checked:r.on,style:'width:22px;flex:0 0 22px',onchange:ev=>r.on=ev.target.checked}),h('span',{},`Série ${i+1} concluída`)),
        r.timed?inp(r,'sec','number','Tempo (segundos)'):h('div',{className:'r'},inp(r,'kg','text','Carga (kg)'),inp(r,'reps','text','Repetições')))),
      btn('+ Série',()=>{it.sets.push(newSet(plan(s).find(x=>x.exerciseId===it.id)));render()}))),
    btn('Salvar alterações',()=>saveEdit(s),'go big'),btn('Cancelar',()=>{edit=null;pending=null;render()},'big'));
}
/**
 * FUNÇÃO: addPast()
 * FINALIDADE: cadastra manualmente um treino anterior.
 */
function addPast(){
  if(!S.w.length)return null;
  const sel=h('select',{},S.w.map((w,i)=>h('option',{value:i},w.n)));
  return h('div',{},h('small',{},'Esqueceu de registrar um treino?'),sel,btn('Registrar treino já feito',()=>{
    const w=S.w[sel.value];if(!w)return;
    const day=dkey(Date.now());
    const end=Math.min(Date.now(),new Date(`${day}T19:00`).getTime()),start=end-3600000;
    // rascunho: só entra no histórico ao salvar
    const s={id:uid(),workoutId:w.id,workoutName:w.n,startedAt:start,endedAt:end,status:'finished',exercises:[]};
    pending=s;startEdit(s);
  },'big'));
}
let pending=null,histOpen=false;
/**
 * FUNÇÃO: historyCard()
 * FINALIDADE: monta o painel de histórico de treinos.
 */
function historyCard(){
  if(!histOpen)return h('div',{className:'c'},h('h2',{},'Editar histórico'),btn('✎ Editar treinos',()=>{if(adminOk('Digite a senha de administrador para editar o histórico:')){histOpen=true;render()}},'big'));
  const list=finished().sort((a,b)=>b.startedAt-a.startedAt);
  const sel=h('select',{},list.map((s,i)=>h('option',{value:i},`${stamp(s.startedAt)} · ${s.workoutName||'Treino'}`)));
  return h('div',{className:'c'},h('h2',{},'Editar histórico'),
    list.length?h('div',{},h('small',{},'Treino registrado'),sel,btn('✎ Editar treino',()=>{const s=list[sel.value];if(s)startEdit(s)},'go big')):h('p',{},h('small',{},'Nenhum treino no histórico.')),
    addPast(),btn('Fechar',()=>{histOpen=false;render()},'big'));
}
/**
 * FUNÇÃO: sessionDetail()
 * FINALIDADE: apresenta os detalhes de uma sessão concluída.
 */
function sessionDetail(s){
 const rows=(s.exercises||[]).filter(e=>doneSets(e).length);
 return h('div',{className:'c'},btn('‹ Voltar ao calendário',()=>{detailSessionId=null;render()}),
  h('h2',{},s.workoutName||'Treino'),
  h('p',{},h('small',{},'Início: '+stamp(s.startedAt))),
  h('p',{},h('small',{},'Término: '+stamp(s.endedAt))),
  h('div',{className:'r'},
   h('div',{},h('small',{},'Duração'),h('b',{},`${Math.floor((s.durationMs||0)/60000)} min`)),
   h('div',{},h('small',{},'Exercícios'),h('b',{},sessionExercises(s))),
   h('div',{},h('small',{},'Séries'),h('b',{},sessionSets(s))),
   h('div',{},h('small',{},'Volume'),h('b',{},Math.round(sessionVolume(s)).toLocaleString('pt-BR')+' kg'))),
  rows.map(e=>h('section',{className:'c'},h('b',{},e.name||ex(e.exerciseId).name),
   doneSets(e).map((r,i)=>h('p',{},r.durationSeconds!=null?`Série ${i+1}: ${formatElapsed(r.durationSeconds*1000)} registrados`:`Série ${i+1}: ${r.actualWeight||'–'} kg × ${r.actualReps||'–'} repetições`)))),
  btn('Excluir treino do histórico',()=>deleteSession(s),'big'));
}
/**
 * FUNÇÃO: cardioPanel()
 * FINALIDADE: monta o formulário de registro de atividades cardiovasculares.
 */
function cardioPanel(a){
 const items=Array.isArray(a.cardio)?a.cardio:[];
 const panel=h('div',{className:'c'},h('h3',{style:'margin-top:0'},'Cardio'),
  items.length?items.map((c,i)=>h('p',{},`${c.type} · ${c.minutes} min${c.distance?` · ${c.distance} km`:''}`)):h('small',{className:'m'},'Nenhuma atividade cardio adicionada.'),
  btn('+ Adicionar cardio',()=>{
   const form=h('form',{className:'c',style:'margin:10px 0 0;padding:10px;border:1px solid var(--l)' });
   const type=h('select',{});['Bike','Elíptico','Esteira'].forEach(v=>type.append(h('option',{value:v},v)));
   const minutes=h('input',{type:'number',min:'1',step:'1',required:true,placeholder:'Duração em minutos'});
   const distance=h('input',{type:'number',min:'0',step:'0.1',placeholder:'Distância em km (opcional)'});
   form.append(h('label',{},h('small',{},'Equipamento'),type),h('label',{},h('small',{},'Duração (minutos)'),minutes),h('label',{},h('small',{},'Distância (km) — opcional'),distance),h('div',{className:'r'},h('button',{type:'submit',className:'go'},'Salvar cardio'),btn('Cancelar',()=>{form.remove()})));
   form.onsubmit=ev=>{ev.preventDefault();const m=num(minutes.value);if(m<=0)return; a.cardio=Array.isArray(a.cardio)?a.cardio:[];a.cardio.push({type:type.value,minutes:m,distance:num(distance.value)||null,addedAt:Date.now()});save();render()};
   panel.append(form);minutes.focus();
  },'big'));
 return panel;
}
/**
 * FUNÇÃO: workoutSummary()
 * FINALIDADE: calcula e apresenta o resumo final do treino.
 */
function workoutSummary(s){
 const rows=(s?.exercises||[]).filter(e=>doneSets(e).length);
 return [
  h('h1',{},'Resumo do treino'),
  h('div',{className:'c'},
   h('h2',{},s.workoutName||'Treino'),
   h('p',{},h('small',{},'Concluído em '+stamp(s.endedAt))),
   h('div',{className:'r'},
    h('div',{},h('small',{},'Duração'),h('b',{},`${Math.floor((s.durationMs||0)/60000)} min ${Math.floor(((s.durationMs||0)%60000)/1000)} s`)),
    h('div',{},h('small',{},'Exercícios'),h('b',{},sessionExercises(s))),
    h('div',{},h('small',{},'Séries'),h('b',{},sessionSets(s))),
    h('div',{},h('small',{},'Volume'),h('b',{},Math.round(sessionVolume(s)).toLocaleString('pt-BR')+' kg')))),
  ...rows.map(e=>h('section',{className:'c'},
   h('b',{},e.name||ex(e.exerciseId).name),
   doneSets(e).map((r,i)=>h('p',{},r.durationSeconds!=null?`Série ${i+1}: ${formatElapsed(r.durationSeconds*1000)} registrados`:`Série ${i+1}: ${r.actualWeight||'–'} kg × ${r.actualReps||'–'} repetições`)))),
  (s.cardio||[]).length?h('section',{className:'c'},h('b',{},'Cardio'),...(s.cardio||[]).map(c=>h('p',{},`${c.type} · ${c.minutes} min${c.distance?` · ${c.distance} km`:''}`))):null,
  btn('Concluir',()=>{summarySessionId=null;render();scrollTo(0,0)},'go big')
 ];
}
/**
 * FUNÇÃO: calendarView()
 * FINALIDADE: monta o calendário com os treinos realizados.
 */
function calendarView(){
 const year=calendarMonth.getFullYear(),month=calendarMonth.getMonth(),offset=(new Date(year,month,1).getDay()+6)%7,days=new Date(year,month+1,0).getDate();
 const byDate={};finished().forEach(s=>{const k=dkey(s.endedAt);(byDate[k]||(byDate[k]=[])).push(s)});
 const cells=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(x=>h('div',{className:'m',style:'text-align:center;font-size:.8rem'},x));
 for(let i=0;i<offset;i++)cells.push(h('div',{}));
 for(let day=1;day<=days;day++){
  const key=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,has=!!byDate[key],chosen=key===selectedDate;
  const b=btn(String(day),()=>{selectedDate=key;detailSessionId=null;render()},chosen?'go':'');
  b.style.width='100%';b.style.minHeight='42px';if(has&&!chosen)b.style.borderColor='var(--ok)';
  cells.push(h('div',{},b,has?h('small',{style:'display:block;text-align:center;color:var(--ok)'},'●'):null));
 }
 const picked=finished().filter(s=>dkey(s.endedAt)===selectedDate).sort((a,b)=>b.endedAt-a.endedAt);
 return [h('div',{className:'c'},
  h('div',{className:'r'},btn('‹',()=>{calendarMonth=new Date(year,month-1,1);render()}),h('h2',{style:'text-align:center'},calendarMonth.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})),btn('›',()=>{calendarMonth=new Date(year,month+1,1);render()})),
  h('div',{style:'display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px'},cells)),
  h('h3',{},'Treinos de '+br(new Date(selectedDate+'T12:00:00'))),
  picked.length?picked.map(s=>btn(`${s.workoutName} · ${Math.round((s.durationMs||0)/60000)} min · ${Math.round(sessionVolume(s)).toLocaleString('pt-BR')} kg`,()=>showSession(s.id),'big')):h('p',{className:'c'},'Nenhum treino registrado nesta data.')];
}
