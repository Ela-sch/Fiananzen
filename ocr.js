// Liest Buchungen aus Banking-Screenshots. Läuft vollständig auf dem Gerät.
{
const MON={jan:1,feb:2,'mär':3,mar:3,mae:3,apr:4,mai:5,jun:6,jul:7,aug:8,sep:9,okt:10,nov:11,dez:12};
const p2=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const AMT=/([+\-−–—~„_]?)\s*(\d{1,3}(?:[. ]\d{3})+|\d{1,6})\s?[,.]\s?(\d{2})\s*([+\-−–](?=\s|$|€|E))?\s*(€|EUR|Euro|[A-Za-z£&]{0,2})?\s*[>›»|]*\s*$/;
// Betrag ohne erkanntes Komma: „320€“ ist 3,20 €
const AMT0=/([+\-−–—~„_]?)\s*(\d{1,5})(\d{2})\s*()(€|EUR)\s*$/;
const SKIP=/kontostand|saldo|verfügbar|guthaben|gesamt|summe|dispo|limit|übertrag aus/i;
const NEUTRAL=/umbuchung|eigenes konto|sparkonto|tagesgeld|eigene konten/i;
const PLUS=/gutschrift|gehalt|lohn|zahlungseingang|eingang|erstattung|bafög|rente/i;
const NOISE=/^(lastschrift|sepa.*|kartenzahlung|kartenumsatz|girocard|überweisung|dauerauftrag|gutschrift|vorgemerkt|ausstehend|gebucht|online|debitkarte|kreditkarte|visa.*|mastercard.*|apple pay|umsätze|alle|suche.*|konto|girokonto|basislastschrift|zahlungseingang|umbuchung|einkauf|abo|ticket)$/i;

function findDate(t,now){
  const mk=(d,m,y)=>{if(!(m>=1&&m<=12&&d>=1&&d<=31))return null;if(y==null){y=now.getFullYear();if(new Date(y,m-1,d)>now)y--}else if(y<100)y+=2000;const x=new Date(y,m-1,d);return x.getMonth()===m-1&&y>1999&&y<=now.getFullYear()+1?iso(x):null};
  let m;const rel=(re,n)=>(m=t.match(re))?{d:iso(new Date(now.getFullYear(),now.getMonth(),now.getDate()-n)),raw:m[0]}:null;
  const q=rel(/\bvorgestern\b/i,2)||rel(/\bgestern\b/i,1)||rel(/\bheute\b/i,0);if(q)return q;
  if(m=t.match(/\b(\d{1,2})\s?[.,]\s?(\d{1,2})\s?[.,]\s?(\d{4}|\d{2})?(?!\d)/)){const d=mk(+m[1],+m[2],m[3]?+m[3]:null);if(d)return{d,raw:m[0]}}
  if(m=t.match(/\b(\d{1,2})\s?[.,]?\s+(jan|feb|mär|mar|mae|apr|mai|jun|jul|aug|sep|okt|nov|dez)[a-zä]*\.?(?:\s+(\d{4}))?/i)){const d=mk(+m[1],MON[m[2].toLowerCase()],m[3]?+m[3]:null);if(d)return{d,raw:m[0]}}
  return null}
const letters=t=>(t.match(/[A-Za-zÄÖÜäöüß]/g)||[]).length;
// Symbol-Reste am Anfang und Nummern am Ende entfernen
const clean=t=>t.replace(/^[^A-Za-zÄÖÜäöüß0-9]+/,'').replace(/^(?:[A-Za-z0-9©®@&]{1}\s+)+(?=\S{2})/,'').replace(/^(paypal|pp)\s*\*\s*/i,'').replace(/\s+sagt danke\b.*/i,'').replace(/[\s/.,|>›»*_„‚'-]+(\d{3,}.*)?$/,'').replace(/\s+/g,' ').trim();

// lines: [{t:Text, y:oben, h:Höhe, c:Sicherheit 0-100, s:Vorzeichen aus dem Bild}]
// Datum steht je nach Bank über einer Gruppe oder unter jeder Buchung: beides versuchen, vollständigeres Ergebnis nehmen
function parse(lines,now=new Date()){const a=parse1(lines,now,true),b=parse1(lines,now,false),miss=x=>x.filter(r=>!r.datum).length;return miss(a)<miss(b)||(miss(a)===miss(b)&&a.first)?a:b}
function parse1(lines,now,head){
  const L=lines.map(l=>({...l,t:l.t.replace(/\s+/g,' ').trim()})).filter(l=>l.t).sort((a,b)=>a.y-b.y),out=[];
  for(const l of L){l.dt=findDate(l.t,now);const rest=l.dt?l.t.replace(l.dt.raw,' '):l.t,m=rest.match(AMT)||rest.match(AMT0);if(m&&!/%/.test(rest)){l.m=m;l.name=rest.slice(0,m.index);l.guess=!rest.match(AMT);if(!l.s&&/[„_~]/.test(m[1]))l.guess=true}else l.name=rest}
  const bare=l=>l.dt&&letters(l.name.replace(/\b(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa|so)\b\.?/gi,''))<3;
  const iD=L.findIndex(bare),iA=L.findIndex(l=>l.m&&!bare(l)&&!SKIP.test(l.t));
  const sg=l=>l.s||(/[-−–—~„_]/.test(l.m[1]+(l.m[4]||''))?'-':(l.m[1]+(l.m[4]||'')).includes('+')?'+':'');
  const minus=L.some(l=>l.m&&sg(l)==='-'),plus=L.some(l=>l.m&&sg(l)==='+');
  let cur=null,last=null,prev=null;
  for(const l of L){
    if(bare(l)&&(head||!l.m)){if(head)cur=l.dt.d;else if(last&&!last.datum)last.datum=l.dt.d;prev=null;if(head)last=null;continue}
    if(SKIP.test(l.t)){prev=null;last=null;continue}
    if(l.m&&head&&!cur&&/^\W*(\w+\s)?\w*konto\W*$/i.test(l.name)){prev=null;continue}
    if(l.m){
      let name=clean(l.name),own=null;if(letters(name)<2||NOISE.test(name)||(l.dt&&prev)){if(prev&&l.y-prev.y<Math.max(prev.h,l.h)*3.2){own=prev;name=clean(prev.name)}else if(letters(name)<2)name=''}
      if(own&&last)last.tail=last.tail.filter(x=>x!==own);
      const q=sg(l),neg=q==='-',pos=q==='+',v=Number(l.m[2].replace(/[. ]/g,'')+'.'+l.m[3]);
      if(!v){prev=null;continue}
      last={name,datum:l.dt?l.dt.d:head?cur:null,v,neg,pos,tail:own?[own,l]:[l],un:l.c<45||l.guess||(!l.s&&!q)};out.push(last);prev=null;continue}
    // Zeile ohne Betrag: Unterzeile der letzten Buchung oder Name der nächsten
    if(last){last.tail.push(l);if(l.dt&&!last.datum)last.datum=l.dt.d;if(!last.name&&letters(clean(l.name))>1&&!NOISE.test(clean(l.name)))last.name=clean(l.name)}
    if(letters(l.name)>1)prev=l}
  const res=out.map(r=>{r.txt=r.tail.map(x=>x.t).join(' ');let n;if(r.neg)n=-1;else if(r.pos)n=1;else if(PLUS.test(r.txt))n=1;else n=minus&&!plus?1:-1;
    return{datum:r.datum,name:r.name,betrag:n*r.v,umbuchung:NEUTRAL.test(r.txt),unsicher:r.un||(!r.neg&&!r.pos),txt:r.txt}});res.first=iD>=0&&iA>=0&&iD<iA;return res}

// Passender Empfänger aus der Liste: Name kommt vor, sonst typische Begriffe für die festen Empfänger
const HINT=[[/mensa|studierendenwerk|studentenwerk|stw /i,'mensa'],[/kino|cinema|eventim|ticket|konzert|theater|museum|festival/i,'veranstaltungen'],[/restaurant|pizz|burger|mcdonald|lieferando|wolt|uber ?eats|café|cafe|sushi|döner|doener|starbucks/i,'spaßessen'],[/\bdm\b|dm-drogerie/i,'dm'],[/\brewe\b/i,'rewe']];
const low=s=>String(s).toLowerCase().trim();
function match(r,list){const t=' '+low(r.name).replace(/[^a-z0-9äöüß]+/g,' ')+' ',a=list.filter(n=>t.includes(' '+low(n).replace(/[^a-z0-9äöüß]+/g,' ').trim()+' ')).sort((x,y)=>y.length-x.length)[0];if(a)return a;for(const[re,k]of HINT)if(re.test(r.name)){const h=list.find(n=>low(n)===k);if(h)return h}return null}

async function prepare(file){ // Graustufen, dunkle Ansicht umkehren, gut lesbare Größe
  const u=URL.createObjectURL(file);try{const im=new Image();im.src=u;await im.decode();const w=im.naturalWidth,h=im.naturalHeight,k=Math.min(w<1000?2:1,1400/w,Math.sqrt(14e6/(w*h))),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
  const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height),a=d.data;let sum=0,n=0;for(let i=0;i<a.length;i+=4){const g=a[i]*.3+a[i+1]*.59+a[i+2]*.11;a[i]=g;if(i%64===0){sum+=g;n++}}const inv=sum/n<115;for(let i=0;i<a.length;i+=4){const g=inv?255-a[i]:a[i];a[i]=a[i+1]=a[i+2]=g}x.putImageData(d,0,0);return c}finally{URL.revokeObjectURL(u)}}

// Minus und Plus gehen bei der Texterkennung leicht verloren. Darum wird das Zeichen links vom Betrag im Bild selbst geprüft.
function sign(c,line){const W=line.words;let i=W.length-1;while(i>=0&&!/\d/.test(W[i].text))i--;if(i<0)return'';const w=W[i],pad=Math.round((w.bbox.y1-w.bbox.y0)*.15),y0=Math.max(0,w.bbox.y0-pad),h=Math.min(c.height,w.bbox.y1+pad)-y0,x0=Math.max(0,Math.round(w.bbox.x0-h*1.3)),n=Math.min(c.width,w.bbox.x1)-x0;if(h<8||n<8)return'';
  const d=c.getContext('2d').getImageData(x0,y0,n,h).data;let lo=255,hi=0;for(let k=0;k<d.length;k+=4){lo=Math.min(lo,d[k]);hi=Math.max(hi,d[k])}if(hi-lo<50)return'';const T=hi-(hi-lo)*.45,ink=(x,y)=>d[(y*n+x)*4]<T;
  const seg=[];for(let x=0;x<n;x++){let a=-1,b=-1;for(let y=0;y<h;y++)if(ink(x,y)){if(a<0)a=y;b=y}if(a<0)continue;const s=seg.at(-1);if(s&&x-s.x1<=1){s.x1=x;s.y0=Math.min(s.y0,a);s.y1=Math.max(s.y1,b)}else seg.push({x0:x,x1:x,y0:a,y1:b})}
  const H=Math.max(...seg.map(s=>s.y1-s.y0+1),1);let k=seg.length-1;while(k>0&&seg[k].x0-seg[k-1].x1<H*.6)k--;const s=seg[k],sw=s.x1-s.x0+1,sh=s.y1-s.y0+1,mid=(s.y0+s.y1)/2,top=Math.min(...seg.map(q=>q.y0));
  if(sw>=H*.18&&sw<=H*1.1&&sh<=H*.24&&sw>sh*1.4&&mid>top+H*.3&&mid<top+H*.8)return'-';
  if(sw>=H*.35&&sw<=H*1.1&&sh>=H*.35&&sh<=H*.85&&Math.abs(sw-sh)<H*.25){let f=0,cr=0;for(let x=s.x0;x<=s.x1;x++)for(let y=s.y0;y<=s.y1;y++)if(ink(x,y))f++;const cx=Math.round((s.x0+s.x1)/2),cy=Math.round(mid);for(let x=s.x0;x<=s.x1;x++)cr+=ink(x,cy);for(let y=s.y0;y<=s.y1;y++)cr+=ink(cx,y);if(cr>(sw+sh)*.85&&f<sw*sh*.6)return'+'}
  return''}
// Runde Logos links neben dem Namen liest die Erkennung als Buchstaben: kurzes erstes Wort mit großem Abstand weglassen
const text=(l,W)=>{const w=l.words,h=l.bbox.y1-l.bbox.y0;return w.length>1&&(w[0].text.length<=2||!/^[A-Za-zÄÖÜäöüß]+$/.test(w[0].text)&&w[0].text.length<=3)&&w[0].bbox.x0<W*.12&&w[1].bbox.x0>W*.12&&w[1].bbox.x0-w[0].bbox.x1>h*.25?w.slice(1).map(x=>x.text).join(' '):w.map(x=>x.text).join(' ')};

let worker=null;
async function read(files,{list=[],signal,onProgress=()=>{}}={}){
  const stop=()=>{if(signal?.aborted)throw{code:'cancelled'}},abort=()=>{worker?.then(w=>w.terminate()).catch(()=>{});worker=null};signal?.addEventListener('abort',abort);
  const gone=new Promise((_,no)=>signal?.addEventListener('abort',()=>no({code:'cancelled'})));gone.catch(()=>{});
  try{const base=new URL('ocr/',location.href).href;
    worker??=Tesseract.createWorker('deu',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-simd-lstm.wasm.js',langPath:base,workerBlobURL:false}).then(async w=>{await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});return w});
    const w=await Promise.race([worker.catch(()=>{worker=null;throw{code:'ocr_load'}}),gone]),out=[];
    for(let i=0;i<files.length;i++){stop();onProgress(i+1);const c=await prepare(files[i]).catch(()=>{throw{code:'image_rejected'}}),{data}=await Promise.race([w.recognize(c,{},{blocks:true,text:true}),gone]);
      const lines=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines)).map(l=>({t:text(l,c.width),y:l.bbox.y0,h:l.bbox.y1-l.bbox.y0,c:l.confidence,s:sign(c,l)}));
      window.__ocr=lines;for(const r of parse(lines))out.push({...r,empfaenger:match(r,list)})}
    return out}finally{signal?.removeEventListener('abort',abort)}}
window.OCR={read,parse,match,findDate};
}
