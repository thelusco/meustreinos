/* =====================================================================
 * MEUS TREINOS 4.0.20 — INICIALIZAÇÃO, NAVEGAÇÃO, LOGIN E ATUALIZAÇÕES
 * Arquivo: js/50-inicializacao.js
 * Carregado na ordem definida em index.html.
 * As funções principais estão documentadas em português.
 * ===================================================================== */
'use strict';

/**
 * FUNÇÃO: updateWorkoutProgress()
 * FINALIDADE: atualiza a barra de progresso da sessão em andamento.
 */
function updateWorkoutProgress(){
 const a=active(),wrap=$('workout-progress');
 if(!a){wrap.hidden=true;return}
 const w=S.w.find(o=>o.id===a.workoutId)||{x:[]};
 const totalSets=w.x.reduce((sum,x)=>sum+total(x),0);
 const completedSets=w.x.reduce((sum,x)=>{
  const e=entry(a,x);
  return sum+(e.status==='skipped'?total(x):Math.min(total(x),doneSets(e).filter(r=>!isExtra(r)).length));
 },0);
 const pct=totalSets?Math.round(completedSets/totalSets*100):0;
 $('workout-progress-text').textContent=`Progresso do treino · ${completedSets} de ${totalSets} séries`;
 $('workout-progress-percent').textContent=pct+'%';
 $('workout-progress-bar').value=pct;
 wrap.hidden=false;
}
/**
 * FUNÇÃO: render()
 * FINALIDADE: renderiza a tela atual e atualiza o menu de navegação.
 */
function render(){
 document.documentElement.dataset.t=S.config.theme;
 $('app').replaceChildren(...[h('p',{id:'warn'},warn),views[page]()].flat(3).filter(Boolean));
 updateWorkoutProgress();
 const nav=$('nav');
 nav.className=menuOpen?'open':'';
 const trigger=btn('☰',()=>{menuOpen=!menuOpen;render()},'menu-trigger');
 trigger.setAttribute('aria-label','Abrir menu');
 const items=h('div',{className:'menu-items'},...[['treino','Treino'],['fichas','Fichas'],['relatorios','Relatórios'],['ajustes','Ajustes']].map(([p,t])=>btn(t,()=>{menuOpen=false;go(p)},page===p?'on':'')));
 nav.replaceChildren(trigger,items);
 tick();
}
/**
 * FUNÇÃO: go()
 * FINALIDADE: altera a tela ativa e retorna o usuário ao topo.
 */
function go(p){edit=null;pending=null;histOpen=false;page=p;render();scrollTo(0,0)}
document.addEventListener('visibilitychange',()=>{tick();keepAwake()});

let loginExpiresAt=0;
/**
 * FUNÇÃO: requireLogin()
 * FINALIDADE: exibe novamente a tela de autenticação.
 */
function requireLogin(){
 loginExpiresAt=0;
 $('login-form').reset();
 $('login-error').textContent='';
 $('login-screen').hidden=false;
 $('login-password').type='password';
 $('show-login-password').checked=false;
}
/**
 * FUNÇÃO: initLogin()
 * FINALIDADE: configura o formulário e valida as credenciais de acesso.
 */
function initLogin(){
 const form=$('login-form'),screen=$('login-screen'),show=$('show-login-password');
 show.addEventListener('change',()=>{$('login-password').type=show.checked?'text':'password'});
 form.addEventListener('submit',async ev=>{
  ev.preventDefault();
  const user=$('login-user').value.trim(),password=$('login-password').value;
  if(user==='lucas'&&password==='123'){
   screen.hidden=true;
   loginExpiresAt=Date.now()+60*60*1000;
   await load();render();keepAwake();
  }else{
   $('login-error').textContent='Login ou senha incorretos.';
   $('login-password').select();
  }
 });
}
initLogin();
setInterval(()=>{
 if(!$('login-screen').hidden)return;
 if(loginExpiresAt&&Date.now()>=loginExpiresAt){requireLogin();return}
 tick();
},500);
setInterval(()=>{if(!$('login-screen').hidden)return;tickStopwatch()},37);

// Registra o Service Worker para permitir cache e funcionamento offline.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

