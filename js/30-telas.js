/* =====================================================================
 * MEUS TREINOS 4.0.20 — TELAS, FORMULÁRIOS E COMPONENTES VISUAIS
 * Arquivo: js/30-telas.js
 * Carregado na ordem definida em index.html.
 * As funções principais estão documentadas em português.
 * ===================================================================== */
'use strict';

/* Abaixo estão as definições das telas do aplicativo. Cada tela monta seus componentes e formulários. */
const views={
 treino(){
  if(summarySessionId){const summary=S.sessions.find(s=>s.id===summarySessionId&&s.status==='finished');if(summary)return workoutSummary(summary);summarySessionId=null}
  const a=active();
  if(a){const w=S.w.find(w=>w.id===a.workoutId)||{x:[]};
   return[h('div',{className:'workout-title-row'},h('h1',{},a.workoutName),h('small',{id:'timer'})),
    w.x.map((x,i)=>card(a,w,x,i)),btn('Finalizar treino',()=>finish(),'go big'),cardioPanel(a)]}
  return[h('h1',{},'Meus treinos'),
   S.w.map((w,i)=>h('div',{className:'c',style:'--p:'+PLATE[i%5]},h('h2',{},w.n),h('small',{},`${w.f||''} (${w.x.length} exercícios)`),h('div',{className:'r'},btn('Iniciar',()=>start(w)))))];
 },
 fichas(){
  const w=S.w.find(w=>w.id===editId);
  const input=(o,k,label)=>h('label',{},h('small',{},label),h('input',{value:o[k]??'',onchange:ev=>{o[k]=ev.target.value;save()}}));
  if(!w)return[h('h1',{},'Fichas'),S.w.map(w=>btn(w.n+' '+(w.f||''),()=>{editId=w.id;render()},'big')),btn('+ Novo treino',()=>{const n=prompt('Nome do treino');if(n?.trim()){const w={id:uid(),n:n.trim(),f:'',x:[]};S.w.push(w);editId=w.id;save();render()}},'go big')];
  const tech=x=>x.biSetGroup?'bi':x.dropSet?'drop':x.restPause?.enabled?'rp':'';
  return[btn('‹ Fichas',()=>{editId=null;render()}),input(w,'n','Nome'),input(w,'f','Grupos musculares'),
   w.x.map((x,i)=>{const sel=h('select',{onchange:ev=>{const v=ev.target.value;
      let g=null;if(v==='bi'){g=prompt('Código do bi-set (use o mesmo nos dois exercícios)','A1')||null}
      Object.assign(x,{biSetGroup:g,dropSet:v==='drop'?{lastSetOnly:true}:null,restPause:v==='rp'?{enabled:true}:null,technique:v,techniqueLabel:''});save();render()}},
     [['','Sem técnica'],['bi','Bi-set'+(x.biSetGroup?' '+x.biSetGroup:'')],['drop','Drop-set'],['rp','Rest-pause']].map(([v,t])=>h('option',{value:v},t)));sel.value=tech(x);
    return h('section',{className:'c'},h('h2',{},ex(x.exerciseId).name),h('div',{className:'r'},input(x,'sets','Séries'),input(x,'reps','Reps'),input(x,'rest','Descanso')),h('label',{className:'r',style:'align-items:center;gap:10px'},h('input',{type:'checkbox',checked:!!x.timed,style:'width:22px;flex:0 0 22px',onchange:ev=>{x.timed=ev.target.checked;save();render()}}),h('span',{},'Exercício por tempo (cronômetro na execução da série)')),input(x,'observation','Músculo trabalhado / observações'),h('div',{className:'r'},sel),
     h('div',{className:'r'},btn('↑',()=>{if(i){[w.x[i-1],w.x[i]]=[x,w.x[i-1]];save();render()}}),btn('Remover',()=>{if(confirm('Remover este exercício?')){w.x.splice(i,1);save();render()}})))}),
   btn('+ Exercício',()=>{const n=prompt('Nome do exercício (igual ao da biblioteca reaproveita o histórico)')?.trim();if(!n)return;let e=S.library.find(e=>e.name.toLowerCase()===n.toLowerCase());if(!e)S.library.push(e={id:uid(),name:n});if(!w.x.some(x=>x.exerciseId===e.id))w.x.push({exerciseId:e.id,sets:3,reps:'10–12',rest:'60 s',observation:muscleForExercise(n)});save();render()},'go big'),
   btn('Excluir este treino',()=>{if(active()?.workoutId===w.id)return alert('Finalize o treino em andamento primeiro.');if(confirm('Excluir '+w.n+'? O histórico fica.')){S.w=S.w.filter(o=>o!==w);editId=null;save();render()}},'big')];
 },
 relatorios(){
  const month=finished().filter(s=>dkey(s.endedAt).slice(0,7)===dkey(Date.now()).slice(0,7));
  const mv=month.reduce((a,s)=>a+sessionVolume(s),0),goal=(k,label)=>h('label',{},h('small',{},label),h('input',{type:'number',min:0,value:S.goals[k]||'',onchange:ev=>{S.goals[k]=num(ev.target.value);save();render()}}));
  if(detailSessionId){const s=S.sessions.find(s=>s.id===detailSessionId&&s.status==='finished');if(s)return[h('h1',{},'Detalhes do treino'),sessionDetail(s)];detailSessionId=null}
  return[h('h1',{},'Metas e relatórios'),goalBar(),
   h('div',{className:'c'},h('p',{},`Mês: ${month.length} treinos, volume ${Math.round(mv).toLocaleString('pt-BR')} kg`),S.goals.monthlyVolume?h('progress',{max:S.goals.monthlyVolume,value:Math.min(mv,S.goals.monthlyVolume)}):null,h('div',{className:'r'},goal('weeklySessions','Treinos por semana'),goal('monthlyVolume','Volume no mês (kg)'))),
   h('div',{className:'r'},btn('Exportar CSV',csv),btn('Imprimir / PDF',()=>print())),
   h('h3',{},'Histórico por calendário'),...calendarView()];
 },
 ajustes(){
  if(edit){const s=pending||S.sessions.find(s=>s.id===edit.id);if(s)return[editView(s)];edit=null}
  const C=S.config,tog=(k,label)=>h('label',{className:'r'},h('span',{},label),h('input',{type:'checkbox',checked:C[k],style:'flex:0 0 28px',onchange:ev=>{C[k]=ev.target.checked;if(k==='rest'&&!C[k])delete active()?.restEnd;save();tick();keepAwake()}}));
  const pick=(k,label,opts)=>{const s=h('select',{onchange:ev=>{C[k]=k==='remind'?+ev.target.value:ev.target.value;save();render()}},opts.map(([v,t])=>h('option',{value:v},t)));s.value=C[k];return h('label',{},h('small',{},label),s)};
  return[h('h1',{},'Ajustes'),historyCard(),
   h('div',{className:'c'},h('h2',{},'Recursos'),tog('rest','Cronômetro de descanso'),tog('vibrate','Vibrar ao fim do descanso'),tog('wake','Manter a tela ligada no treino'),tog('biset','Alternar exercícios no bi-set'),tog('extra','Drop-set e rest-pause'),pick('theme','Tema',[['light','Claro'],['dark','Escuro'],['black','Preto']])),
   h('div',{className:'c'},h('h2',{},'Backup'),h('small',{},C.lastBackup?'Último: '+br(C.lastBackup):'Nenhum backup feito nesta versão.'),pick('remind','Lembrar de fazer backup',[[0,'Nunca'],[7,'A cada 7 dias'],[15,'A cada 15 dias'],[30,'A cada 30 dias']]),
    btn('Exportar backup',backup,'go big'),
    h('h3',{},'Administrador'),h('p',{},h('small',{},'Senha inicial: 12345. Altere-a para proteger as exclusões do histórico.')),
    btn('Alterar senha de administrador',()=>{const old=prompt('Senha atual:');if(old===null)return;if(old!==String(C.adminPassword||'12345'))return alert('Senha atual incorreta.');const n=prompt('Nova senha (mínimo 4 caracteres):');if(n===null)return;if(n.length<4)return alert('A senha deve ter pelo menos 4 caracteres.');const c=prompt('Confirme a nova senha:');if(c!==n)return alert('As senhas não conferem.');C.adminPassword=n;save();alert('Senha alterada.')},'big'),
    h('h3',{},'Importar planilha Excel'),
    h('p',{},h('small',{},'Selecione uma planilha .xlsx no modelo de treinos. Abas “Treino A”, “Treino B” etc. serão lidas automaticamente.')),
    h('input',{type:'file',accept:'.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',onchange:importExcel}),
    h('p',{},h('small',{},'A importação atualiza treinos e exercícios pelo nome, cadastra os novos e preserva o histórico. Na primeira utilização é necessária conexão com a internet para carregar o leitor de Excel.')),
    h('p',{},h('small',{},'Restaurar arquivo de backup (.json)')),h('input',{type:'file',accept:'.json,application/json',onchange:restore}),
    btn('Desfazer última restauração',()=>{const r=localStorage.getItem(SAFE);if(!r)return alert('Não há restauração para desfazer.');if(confirm('Voltar aos dados de antes da restauração?'))apply(JSON.parse(r))},'big'),
    btn('Apagar cópias antigas da versão 3',()=>{if(!confirm('Apague somente depois de exportar um backup. Continuar?'))return;Object.keys(localStorage).filter(k=>/^treinos-(backup|corrompido)/.test(k)).forEach(k=>localStorage.removeItem(k));alert('Cópias antigas apagadas.')},'big'))];
 }
};
