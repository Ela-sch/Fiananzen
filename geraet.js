// Speicher auf dem Gerät: jedes Dokument ein Eintrag im localStorage dieses Browsers.
{
const PRE='mf:',subs=[],load=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(PRE))try{o[k.slice(PRE.length)]=JSON.parse(localStorage.getItem(k))}catch{}}return o};
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&o[k]&&typeof o[k]==='object'?merge(o[k],b[k]):b[k];return o};
const fire=()=>{const d=load();subs.forEach(f=>f(d))};
addEventListener('storage',fire);addEventListener('pageshow',e=>{if(e.persisted)fire()});
window.Geraet={
  subscribe(f){subs.push(f);f(load())},
  // liest immer den aktuellen Stand, damit zwei offene Fenster sich nicht überschreiben
  async write(id,patch){try{const old=JSON.parse(localStorage.getItem(PRE+id)||'{}');localStorage.setItem(PRE+id,JSON.stringify(merge(old,patch)))}catch(e){throw{code:e?.name==='QuotaExceededError'?'quota_exceeded':'unavailable'}}navigator.storage?.persist?.().catch(()=>{});fire()},
  // auf dem iPhone über „Teilen“ (In Dateien sichern), sonst als Download
  async save({filename,data}){const f=new File([data],filename,{type:data.type});if(/iPhone|iPad|Android/.test(navigator.userAgent)&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(e){throw{code:e?.name==='AbortError'?'cancelled':'failed'}}return}const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
};
}
