/* Service Worker: mantém os arquivos essenciais disponíveis offline e atualiza o cache por versão. */
const C='treinos-4.0.20',F=['./','index.html','css/style.css','manifest.webmanifest','icon-192.png','icon-512.png','js/00-core.js','js/10-execucao.js','js/20-historico.js','js/30-telas.js','js/40-dados-backup.js','js/50-inicializacao.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('treinos-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Rede primeiro para obter atualizações; sem internet, utiliza os arquivos salvos no cache.
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
e.respondWith(fetch(r).then(res=>{if(res.ok){const copy=res.clone();caches.open(C).then(c=>c.put(r,copy))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))))});
