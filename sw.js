// Offline-Betrieb: Seite zuerst aus dem Netz (Updates), alles andere aus dem Speicher.
const C='finanzen-1',KERN=['./','index.html','geraet.js','ocr.js','manifest.webmanifest','fonts/inter.woff2','fonts/inter-tight.woff2','icons/180.png','icons/192.png','icons/512.png'],
OCR=['ocr/tesseract.min.js','ocr/worker.min.js','ocr/tesseract-core-simd-lstm.wasm.js','ocr/deu.traineddata.gz'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(KERN.concat(OCR))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  if(r.mode==='navigate')return e.respondWith(fetch(r).then(x=>{if(x.ok){const y=x.clone();caches.open(C).then(c=>c.put('index.html',y))}return x}).catch(()=>caches.match('index.html')));
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(x=>x||fetch(r)))});
