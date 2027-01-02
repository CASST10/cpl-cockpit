// v148: Horizon-Fragenbank (lokal importiert, nie im Repo). Daten in IndexedDB, Fortschritt in localStorage.
(function(){
const SUBJ={'010':'Air Law','021':'Airframe, Systems & Powerplant','022':'Instrumentation','031':'Mass & Balance','032':'Performance','033':'Flight Planning','040':'Human Performance','050':'Meteorology','061':'General Navigation','062':'Radio Navigation','071':'Operational Procedures','081':'Principles of Flight','090':'Communications'};
let DB=null, PR={}, Q=null; // DB: {subj:[[id,q,opts,ok],...]}
try{ PR=JSON.parse(localStorage.getItem('cpl_bank_pr')||'{}'); }catch(e){}
// v558: Fortschritt (nur Frage-IDs, Zähler, Fälligkeit – keine Fragetexte) liegt in S.bankPr und wird über den Gist synchronisiert
const P=()=>{ try{ if(typeof S!=='undefined'&&S){ if(!S.bankPr||typeof S.bankPr!=='object') S.bankPr={};
  if(!P._mig){ P._mig=1; let ch=0; Object.entries(PR).forEach(([k,v])=>{ const o=S.bankPr[k]; if(v&&(!o||(v.t||0)>(o.t||0))){ S.bankPr[k]=v; ch=1; } }); if(ch&&typeof saveState==='function') setTimeout(()=>{ try{ saveState(); }catch(e){} },0); }
  return S.bankPr; } }catch(e){} return PR; };
const savePR=()=>{ const m=P(); PR=m; try{ localStorage.setItem('cpl_bank_pr',JSON.stringify(m)); }catch(e){} try{ if(typeof saveState==='function') saveState(); }catch(e){} };
const dk=n=>{ const d=new Date(); d.setDate(d.getDate()+n); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const isDue=p=>!!(p&&p.d&&p.d<=dk(0));
window.bankDueCount=()=>Object.values(P()).filter(isDue).length;
const idb=()=>new Promise((res,rej)=>{ const r=indexedDB.open('cplbank',1); r.onupgradeneeded=()=>r.result.createObjectStore('d'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
async function dbGet(){ try{ const d=await idb(); return await new Promise(res=>{ const q=d.transaction('d').objectStore('d').get('bank'); q.onsuccess=()=>res(q.result||null); q.onerror=()=>res(null); }); }catch(e){ return null; } }
async function dbPut(v){ const d=await idb(); return new Promise((res,rej)=>{ const t=d.transaction('d','readwrite'); t.objectStore('d').put(v,'bank'); t.oncomplete=res; t.onerror=()=>rej(t.error); }); }
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const hasFig=q=>/\b(figure|annex\s*\d|picture|diagram|illustration|shown|refer to|see (the )?(chart|map|fig))/i.test(q);
const host=()=>document.getElementById('sub');
async function load(){ if(DB&&!load._chk) return DB; const o=await dbGet(); if(o&&o.subjects) DB=o.subjects;
  const m=meta();
  if(m&&m.id&&tok()&&(!o||!o.subjects||(o._at||0)<(m.at||0))){ const n=await download(); if(n) DB=n.subjects; }   // fehlt hier oder ist älter → holen
  else if(o&&o.subjects&&tok()&&!m&&!load._up){ load._up=1; upload(o); }   // schon importiert, aber noch nie hochgeladen → einmal hochladen
  return DB; }
// v559: Fragenbank verschlüsselt über einen eigenen geheimen Gist auf alle Geräte. Schlüssel = aus dem GitHub-Token abgeleitet (PBKDF2 → AES-GCM),
// der Token verlässt das Gerät dafür nicht; im Gist liegt nur unlesbarer Text. Im normalen Sync steht nur die ID dieses Gists (S.bankGist).
const TE=new TextEncoder(), TD=new TextDecoder();
const b64e=u=>{ let s=''; for(let i=0;i<u.length;i+=32768) s+=String.fromCharCode.apply(null,u.subarray(i,i+32768)); return btoa(s); };
const b64d=t=>{ const s=atob(t), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; };
const tok=()=>(typeof GIST_TOKEN!=='undefined'&&GIST_TOKEN)||'';
const H=()=>({'Authorization':'token '+tok(),'Accept':'application/vnd.github.v3+json','Content-Type':'application/json'});
async function key(){ const base=await crypto.subtle.importKey('raw',TE.encode(tok()),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:TE.encode('cpl-cockpit-bank-v1'),iterations:200000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']); }
async function pack(o){ let b=TE.encode(JSON.stringify(o)), z=0;
  if(window.CompressionStream){ try{ b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); z=1; }catch(e){} }
  const iv=crypto.getRandomValues(new Uint8Array(12)), c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(),b));
  return JSON.stringify({v:1,z,iv:b64e(iv),d:b64e(c)}); }
async function unpack(txt){ const o=JSON.parse(txt); let b=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(o.iv)},await key(),b64d(o.d)));
  if(o.z) b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return JSON.parse(TD.decode(b)); }
let SYNC=''; const msg=t=>{ SYNC=t; const e=document.getElementById('bank-sync'); if(e) e.textContent=t; };
const meta=()=>{ try{ return (typeof S!=='undefined'&&S&&S.bankGist&&typeof S.bankGist==='object')?S.bankGist:null; }catch(e){ return null; } };
async function upload(o){ if(!tok()||!window.crypto||!crypto.subtle) return false;
  msg('🔒 Fragenbank wird verschlüsselt hochgeladen …');
  try{ const content=await pack(o), m=meta(), at=o._at||Date.now();
    const body={description:'CPL Cockpit – verschlüsselte Daten',files:{'data.enc':{content}}};
    let r, id=m&&m.id;
    if(id){ r=await fetch('https://api.github.com/gists/'+id,{method:'PATCH',headers:H(),body:JSON.stringify(body)}); if(r.status===404) id=null; }
    if(!id){ body.public=false; r=await fetch('https://api.github.com/gists',{method:'POST',headers:H(),body:JSON.stringify(body)}); }
    if(!r.ok) throw new Error('HTTP '+r.status); const js=await r.json();
    S.bankGist={id:js.id,at}; if(typeof saveState==='function') saveState(); msg('🔒 Verschlüsselt synchronisiert – die anderen Geräte laden sie automatisch.'); return true;
  }catch(e){ msg('⚠️ Hochladen fehlgeschlagen ('+e.message+') – die Fragen bleiben auf diesem Gerät.'); return false; } }
let DL=null;
async function download(){ const m=meta(); if(!m||!m.id||!tok()) return null; if(DL) return DL;
  DL=(async()=>{ msg('🔒 Fragenbank wird von GitHub geladen und entschlüsselt …');
    try{ const r=await fetch('https://api.github.com/gists/'+m.id,{headers:H(),cache:'no-store'}); if(!r.ok) throw new Error('HTTP '+r.status);
      const g=await r.json(), f=g.files&&g.files['data.enc']; if(!f) throw new Error('keine Daten');
      let txt=f.content; if(f.truncated||!txt){ const r2=await fetch(f.raw_url,{cache:'no-store'}); if(!r2.ok) throw new Error('HTTP '+r2.status); txt=await r2.text(); }
      let o; try{ o=await unpack(txt); }catch(e){ throw new Error('Entschlüsseln ging nicht – wurde der Token geändert? Dann auf dem Laptop einmal neu importieren'); }
      if(!o||!o.subjects) throw new Error('Format'); o._at=m.at||o._at||Date.now(); await dbPut(o); DB=o.subjects; msg('🔒 Fragenbank von deinen anderen Geräten übernommen.'); return o;
    }catch(e){ msg('⚠️ '+e.message); return null; } finally{ DL=null; } })();
  return DL; }
window.bankImport=function(inp){
  const f=inp.files&&inp.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=async()=>{ try{ const o=JSON.parse(r.result); if(!o.subjects) throw new Error('Format'); o._at=Date.now(); await dbPut(o); DB=o.subjects; bankHome(); upload(o).then(()=>bankHome()); }catch(e){ alert('Import fehlgeschlagen: '+e.message); } };
  r.readAsText(f);
};
function stats(code){
  const a=DB[code]||[]; let seen=0,wrong=0,fig=0;
  let due=0; const M=P(); a.forEach(q=>{ const p=M[q[0]]; if(p){ seen++; if(p.w&&!p.ok) wrong++; if(isDue(p)&&!hasFig(q[1])) due++; } if(hasFig(q[1])) fig++; });
  return {n:a.length,seen,wrong,fig,due};
}
window.bankHome=async function(){
  const h=host(); if(!h) return;
  if(!DB&&meta()&&tok()) h.innerHTML=`<div class="card" style="padding:14px"><h3 style="margin:0 0 8px">🏦 Fragenbank</h3><div id="bank-sync" style="font-size:12.5px;color:var(--text2)">🔒 Fragenbank wird von GitHub geladen und entschlüsselt …</div></div>`;
  await load();
  if(!DB){ h.innerHTML=`<div class="card" style="padding:14px"><h3 style="margin:0 0 8px">🏦 Fragenbank</h3>${SYNC?`<div id="bank-sync" style="font-size:12px;color:var(--text2);margin-bottom:6px">${esc(SYNC)}</div>`:''}
    <p style="font-size:13px;color:var(--text2)">Importiere die Datei <b>horizon_bank.json</b> (liegt im SAP-Ordner unter <code>_claude_work</code>) einmal pro Gerät. Die Fragen kommen nie ins öffentliche Repo. Mit eingerichtetem Sync werden sie verschlüsselt (Schlüssel = dein GitHub-Token) in einem eigenen geheimen Gist abgelegt – deine anderen Geräte laden sie dann automatisch, ohne Datei.</p>
    <input type="file" accept=".json,application/json" onchange="bankImport(this)"></div>`; return; }
  let tot=0,seen=0,wr=0,du=0; const mk=Object.values(P()).filter(p=>p&&p.m).length;
  const rows=Object.keys(SUBJ).filter(c=>DB[c]).map(c=>{ const s=stats(c); tot+=s.n; seen+=s.seen; wr+=s.wrong; du+=s.due;
    const pct=Math.round(100*s.seen/s.n);
    return `<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border)">
      <div style="flex:1"><b>${c}</b> ${esc(SUBJ[c])}<div style="font-size:11px;color:var(--text3)">${s.n} Fragen · ${s.seen} gesehen · ${s.wrong} offen falsch</div>
      <div style="height:4px;background:var(--bg3);border-radius:2px;margin-top:3px"><div style="height:4px;width:${pct}%;background:#16a34a;border-radius:2px"></div></div></div>
      <button onclick="bankStart('${c}','due')" style="font-size:11.5px;${s.due?'background:#2a2410;border-color:#6b5a1f;color:#FACC15':''}" ${s.due?'':'disabled'}>🔁 Fällig${s.due?' '+s.due:''}</button>
      <button onclick="bankStart('${c}','new')" style="font-size:11.5px">Neu</button>
      <button onclick="bankStart('${c}','wrong')" style="font-size:11.5px" ${s.wrong?'':'disabled'}>Fehler</button>
      <button onclick="bankStart('${c}','mix')" style="font-size:11.5px">Mix</button></div>`; }).join('');
  h.innerHTML=`<div class="card" style="padding:14px"><h3 style="margin:0 0 4px">🏦 Fragenbank</h3>
    <div style="font-size:12px;color:var(--text3);margin-bottom:6px">${tot} Fragen · ${seen} gesehen · ${wr} offen falsch · <b style="color:${du?'#FACC15':'inherit'}">${du} heute fällig</b>. Fragen mit Abbildung (Figure/Annex) werden übersprungen. Sessions à 20 Fragen.</div><div id="bank-sync" style="font-size:11.5px;color:var(--text3);margin-bottom:6px">${esc(SYNC||(meta()?'🔒 Verschlüsselt synchronisiert':(tok()?'':'Sync nicht eingerichtet – Fragen nur auf diesem Gerät')))}</div>${rows}
    ${du?`<div style="margin:4px 0 8px"><button onclick="bankStart('all','due')" style="font-size:14px;font-weight:700;padding:9px 18px;border-radius:12px;background:#FACC15;border-color:#FACC15;color:#1a1400">🔁 Fällige Wiederholungen (${du})</button> <span style="font-size:11.5px;color:var(--text3)">Falsche Fragen kommen nach 1, 3 und 7 Tagen wieder, bis sie sitzen.</span></div>`:''}
    <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button onclick="bankStart('all','wrong')" ${wr?'':'disabled'}>Alle offenen Fehler</button>${mk?`<button onclick="bankStart('all','marked')" style="color:#2dd4bf;border-color:#2dd4bf">🔖 Gemerkte (${mk})</button>`:''}
    <label style="font-size:12px;color:var(--text3)">Neu importieren: <input type="file" accept=".json" onchange="bankImport(this)"></label></div></div>`;
};
window.bankStart=async function(code,mode){
  await load(); const codes=code==='all'?Object.keys(DB):[code]; let pool=[];
  codes.forEach(c=>(DB[c]||[]).forEach(q=>{ if(!hasFig(q[1])) pool.push(Object.assign(q.slice(),{_c:c})); }));
  const M=P(), st=q=>M[q[0]];
  if(mode==='marked') pool=pool.filter(q=>st(q)&&st(q).m);
  else if(mode==='due') pool=pool.filter(q=>isDue(st(q))).sort((a,b)=>st(a).d.localeCompare(st(b).d));
  else if(mode==='new') pool=pool.filter(q=>!st(q)); else if(mode==='wrong') pool=pool.filter(q=>st(q)&&st(q).w&&!st(q).ok);
  else pool=pool.sort((a,b)=>((st(a)?(st(a).ok?1:-1):0)-(st(b)?(st(b).ok?1:-1):0))+(Math.random()-.5));
  if(mode!=='due') pool=pool.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); pool=pool.slice(0,20);
  if(!pool.length){ alert('Keine passenden Fragen.'); return; }
  Q={code,mode,i:0,ok:0,items:pool.map(q=>{ const idx=[0,1,2,3].map(k=>[Math.random(),k]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); return {id:q[0],c:q._c,q:q[1],o:idx.map(k=>q[2][k]),ok:idx.indexOf(q[3]),pick:null}; })};
  bankShow();
};
window.bankShow=function(){
  const h=host(); if(!h||!Q) return; const it=Q.items[Q.i], L='ABCD';
  if(!it){ h.innerHTML=`<div class="card" style="padding:14px"><h3>Fertig: ${Q.ok}/${Q.items.length} richtig</h3><button onclick="bankHome()">Zurück</button> <button onclick="bankStart('${Q.code}','${Q.mode}')">Nochmal</button></div>`; return; }
  if(!window.THEORY&&!window._thPre&&typeof _theoryLoad==='function'){ window._thPre=1; _theoryLoad(()=>{ if(Q&&Q.items[Q.i]===it) bankShow(); }); }
  const p=it.pick, col=(typeof FC!=='undefined'&&FC[it.c])?FC[it.c][1]:'#93c5fd', th=bankThIdx(it);
  // v564: gleiche Helfer wie bei den Karteikarten (Grafik-Hilfe, Grafiken, Lernziel, Abkürzungen) über den passenden Theorie-Abschnitt
  const sec=th.length?window.THEORY.s[th[0]]:null, o=sec?{id:sec[0],c:[sec[2],it.q,it.o[it.ok],it.o,it.ok],isNew:false}:null, pr=P()[it.id]||{};
  const safe=f=>{ try{ return f()||''; }catch(e){ return ''; } };
  // v557: gleiches Bild wie die Karteikarten (Mikro-Rep): Kopfzeile mit Fach, Antwortknöpfe, Ergebnis-Kasten, Theorie-Knopf, „Nächste Frage“
  const btn=it.o.map((t,i)=>{ let s='text-align:left;font-size:12.5px;padding:7px 10px;width:100%;display:flex;gap:8px;align-items:flex-start;';
    if(p!=null){ if(i===it.ok) s+='background:rgba(22,163,74,.18);border-color:#16a34a;color:#86efac;'; else if(i===p) s+='background:rgba(220,38,38,.18);border-color:#dc2626;color:#fca5a5;'; else s+='opacity:.55;'; }
    return `<button ${p!=null?'disabled':''} onclick="bankPick(${i})" style="${s}"><b>${L[i]}</b><span>${esc(t)}</span></button>`; }).join('');
  const pct=Math.round(100*Q.i/Q.items.length);
  const thBtn=th.length?`<button onclick="bankTheory()" title="${esc(window.THEORY.s[th[0]][1])}" style="font-size:11.5px;padding:4px 10px">📘 Theorie${it.peek?' (nachgeschlagen)':''}<span style="opacity:.7;font-weight:400"> · ${esc(String(window.THEORY.s[th[0]][1]).slice(0,48))}</span></button>`:(window.THEORY?'':'<span style="font-size:11px;color:var(--text3)">📘 Theorie lädt …</span>');
  h.innerHTML=`<div class="card" style="padding:14px 16px">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;background:${col}22;color:${col};border:1px solid ${col}55">${esc(it.c||'')}</span>
      <span style="font-size:13px;font-weight:600">🏦 Horizon · ${esc(SUBJ[it.c]||'')}</span><span style="flex:1"></span><span style="font-size:11px;color:var(--text3)">${Q.i+1}/${Q.items.length} · ID ${it.id}</span></div>
    <div style="height:3px;background:var(--bg3);border-radius:2px;margin:6px 0 12px"><div style="height:3px;width:${pct}%;background:${col};border-radius:2px;transition:width .3s"></div></div>
    <div style="font-size:14px;font-weight:600;line-height:1.45;margin-bottom:10px">${esc(it.q)}</div>
    ${p==null&&o?safe(()=>cardQFigHTML(o)):''}
    <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:8px">${btn}</div>
    ${p!=null?`<div style="font-size:12.5px;background:var(--bg3);border-left:3px solid ${p===it.ok?'#16a34a':'#dc2626'};border-radius:6px;padding:8px 10px;margin-bottom:8px"><b>${p===it.ok?(it.peek?'✅ Richtig (nachgeschlagen)':'✅ Richtig'):'❌ Falsch – richtig ist '+L[it.ok]}</b><div style="margin-top:4px">${safe(()=>cardAnsHTML(it.o[it.ok]))||esc(it.o[it.ok])}</div></div>
    ${p===it.ok?`<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><span style="font-size:11px;color:var(--text3)">Gewusst?</span><button onclick="bankSure(1)" style="font-size:11px;padding:3px 9px;${!pr.g?'background:#16a34a;color:#fff;border-color:#16a34a':''}">✅ sicher gewusst</button><button onclick="bankSure(0)" style="font-size:11px;padding:3px 9px;${pr.g?'background:#ca8a04;color:#fff;border-color:#ca8a04':''}" title="Geraten → kommt morgen wieder">〰️ geraten</button></div>`:''}
    ${o?safe(()=>cardThFigsHTML(o))+safe(()=>cardLoHTML(o.id,o.c[0],p!==it.ok))+safe(()=>cardAbbrHTML(it.q+' '+it.o.join(' '),it.o[it.ok],o.id)):''}`:''}
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">${thBtn}
      <button onclick="bankMark()" title="Theorie dahinter sitzt noch nicht – merken und später gezielt üben" style="font-size:11.5px;padding:4px 10px;${pr.m?'color:#2dd4bf;border-color:#2dd4bf;background:rgba(45,212,191,.12)':''}">🔖 ${pr.m?'Gemerkt':'Merken'}</button>
      <button onclick="bankFlag()" title="Frage oder Lösung scheint falsch? Zum Prüfen markieren (nur die ID wird gespeichert)" style="font-size:11.5px;padding:4px 10px;${safe(()=>_flagged('h'+it.id)?'1':'')?'color:#facc15;border-color:#facc15':''}">⚑ ${safe(()=>_flagged('h'+it.id)?'1':'')?'Markiert':'Prüfen'}</button></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><span style="display:flex;gap:6px"><button onclick="bankHome()" style="font-size:11px;padding:4px 10px">Abbrechen</button>${(Q.i+(p!=null?1:0))?`<button onclick="bankFinish()" style="font-size:11px;padding:4px 10px" title="Runde jetzt beenden – Auswertung der beantworteten Fragen">✓ Früher beenden (${Q.i+(p!=null?1:0)})</button>`:''}</span>
      ${p!=null?`<button onclick="Q_next()" style="font-size:12px;padding:5px 12px;background:#1e3a8a;border-color:#3b82f6;color:#dbeafe">⬇ Nächste Frage</button>`:''}</div></div>`;
};
// v557: passende Theorie zur Horizon-Frage: Abschnitte desselben Fachs mit den meisten gemeinsamen Fachbegriffen (Frage + richtige Antwort)
function bankThIdx(it){ const T=window.THEORY; if(!T||!it||typeof _thTok!=='function') return []; if(it._th) return it._th;
  const qt=_thTok(it.q+' '+it.o[it.ok]+' '+it.q), W={}; qt.forEach(w=>W[w]=(W[w]||0)+1);
  const cand=T.s.map((s,i)=>[s,i]).filter(([s])=>String(s[2]||'').startsWith(it.c||'~')&&s[4]&&s[4].length);
  const df={}; cand.forEach(([s])=>new Set(_thTok(s[1]+' '+s[4].join(' '))).forEach(w=>{ if(W[w]) df[w]=(df[w]||0)+1; }));
  const N=cand.length||1; const sc=cand.map(([s,i])=>{ const t=new Set(_thTok(s[1]+' '+s[4].join(' '))), tt=new Set(_thTok(s[1])); let v=0;
    Object.keys(W).forEach(w=>{ if(t.has(w)) v+=Math.log(1+N/(df[w]||1))*(tt.has(w)?1.6:1)*(/\d/.test(w)?1.3:1); }); return [v,i]; }).sort((a,b)=>b[0]-a[0]);
  it._th=sc.length&&sc[0][0]>2.5?sc.filter(x=>x[0]>=sc[0][0]*.8).slice(0,2).map(x=>x[1]):[]; return it._th; }
window.bankTheory=function(){ const it=Q&&Q.items[Q.i]; if(!it) return; const th=bankThIdx(it); if(!th.length) return; const T=window.THEORY, s=T.s[th[0]];
  if(it.pick==null){ it.peek=1; }
  window._cmTmp={id:s[0],c:[s[2],it.q,it.o[it.ok],it.o,it.ok],isNew:false}; showTheory('__cm'); if(it.pick==null) bankShow(); };
window.bankPick=function(i){ const it=Q.items[Q.i]; if(it.pick!=null) return; it.pick=i; const ok=i===it.ok; if(ok) Q.ok++;
  const M=P(), p=Object.assign({n:0,w:0,ok:false},M[it.id]); p.n++; if(!ok) p.w++; p.ok=ok; p.t=Date.now();
  // Wiederholung mit Abständen: falsch → morgen wieder; richtig, wenn fällig → nach 3, dann 7 Tagen; danach sitzt sie
  if(!ok){ p.iv=1; p.d=dk(1); } else if(p.d&&p.d<=dk(0)){ const nx={1:3,3:7}[p.iv||1]; if(nx){ p.iv=nx; p.d=dk(nx); } else { delete p.iv; delete p.d; } }
  M[it.id]=p; savePR(); bankShow(); };
window.Q_next=function(){ Q.i++; bankShow(); };
window.bankSure=function(sure){ const it=Q&&Q.items[Q.i]; if(!it) return; const M=P(), p=M[it.id]; if(!p) return; p.t=Date.now();
  if(!sure){ if(p.g) return; p.g=1; p.gp=[p.iv??null,p.d??null]; p.iv=1; p.d=dk(1); } else { if(!p.g) return; delete p.g; const g=p.gp||[]; delete p.gp; if(g[0]!=null) p.iv=g[0]; else delete p.iv; if(g[1]!=null) p.d=g[1]; else delete p.d; } savePR(); bankShow(); };   // geraten → morgen wieder
window.bankMark=function(){ const it=Q&&Q.items[Q.i]; if(!it) return; const M=P(), p=Object.assign({n:0,w:0,ok:false},M[it.id]); if(p.m) delete p.m; else p.m=1; p.t=Date.now(); M[it.id]=p; savePR(); bankShow(); };
window.bankFlag=function(){ const it=Q&&Q.items[Q.i]; if(!it||typeof _flagAdd!=='function') return; const ref='h'+it.id;
  if(_flagged(ref)){ if(!confirm('Markierung dieser Frage entfernen?')) return; _flagDel(f=>f.ref===ref); saveState(); bankShow(); return; }
  const th=bankThIdx(it), sec=th.length?window.THEORY.s[th[0]]:null;
  if(_flagAdd({ref,kind:'Horizon',sid:sec?sec[0]:0,lo:it.c,text:'Horizon-Frage ID '+it.id})) bankShow(); };   // nur die ID, kein Fragetext im Sync
window.bankFinish=function(){ if(!Q) return; const it=Q.items[Q.i], n=Q.i+(it&&it.pick!=null?1:0); if(!n){ bankHome(); return; } Q.items=Q.items.slice(0,n); Q.i=n; bankShow(); };   // v563: Runde früher beenden
})();
