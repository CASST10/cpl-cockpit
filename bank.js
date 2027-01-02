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
// v567: mehr Fragen erkennen, die ohne Abbildung/Handbuch nicht lösbar sind (Zeichnung, Grafik, Symbol 3, Position "R", Performance Manual …)
const FIG2=/\b(drawing|in the graph|the graphs?\b(?! of)|which graph|depicted|depicts?\b|the label\b|symbols? \d|in the (picture|sketch|image|photo)|sketch\b|excerpt|table below|vector \d\b(?!\))|numbers? in the graph|gas turbine illustrated|represented by symbol|represented (in the|by the (symbol|number|letter|figure))|(air mass|weather|wind|w\/v|cloud)[^.?]{0,40}\bposition ["']?[A-Z]["']?|performance manual [^)]*fig)/i;
const FIGO=/^\s*(figure|fig\.?|diagram|graph|sketch|picture|drawing|position|vector|sequence)\s*[a-z0-9]{1,2}\s*\.?$/i;
const hasFig=(q,o)=>/\b(figure|annex\s*\d|picture|diagram|illustration|shown|refer to|see (the )?(chart|map|fig))/i.test(q)||FIG2.test(q)||(Array.isArray(o)&&o.some(x=>FIGO.test(String(x))));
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
  let due=0; const M=P(); a.forEach(q=>{ const p=M[q[0]]; if(p){ seen++; if(p.w&&!p.ok) wrong++; if(isDue(p)&&!hasFig(q[1],q[2])) due++; } if(hasFig(q[1],q[2])) fig++; });
  return {n:a.length,seen,wrong,fig,due};
}
window.bankHome=async function(){
  const h=host(); if(!h) return;
  if(!DB&&meta()&&tok()) h.innerHTML=`<div class="card" style="padding:14px"><h3 style="margin:0 0 8px">🏦 Fragenbank</h3><div id="bank-sync" style="font-size:12.5px;color:var(--text2)">🔒 Fragenbank wird von GitHub geladen und entschlüsselt …</div></div>`;
  await load();
  if(!DB){ h.innerHTML=`<div class="card" style="padding:14px"><h3 style="margin:0 0 8px">🏦 Fragenbank</h3>${SYNC?`<div id="bank-sync" style="font-size:12px;color:var(--text2);margin-bottom:6px">${esc(SYNC)}</div>`:''}
    <p style="font-size:13px;color:var(--text2)">Importiere die Datei <b>horizon_bank.json</b> (liegt im SAP-Ordner unter <code>_claude_work</code>) einmal pro Gerät. Die Fragen kommen nie ins öffentliche Repo. Mit eingerichtetem Sync werden sie verschlüsselt (Schlüssel = dein GitHub-Token) in einem eigenen geheimen Gist abgelegt – deine anderen Geräte laden sie dann automatisch, ohne Datei.</p>
    <input type="file" accept=".json,application/json" onchange="bankImport(this)"></div>`; return; }
  // v566: einladendere Übersicht – Kopfkarte mit Fortschritt und einem grossen Start, darunter Fach-Kacheln
  const M=P(); let tot=0,seen=0,wr=0,du=0,okN=0; const mk=Object.values(M).filter(p=>p&&p.m).length;
  const subs=Object.keys(SUBJ).filter(c=>DB[c]).map(c=>{ const st=stats(c); let ok=0; (DB[c]||[]).forEach(q=>{ const p=M[q[0]]; if(p&&p.ok) ok++; }); st.ok=ok; tot+=st.n; seen+=st.seen; wr+=st.wrong; du+=st.due; okN+=ok; return [c,st]; });
  const pc=(a,b)=>b?Math.round(100*a/b):0, col=c=>(typeof FC!=='undefined'&&FC[c])?FC[c][1]:'#93c5fd';
  const ring=(v,c,sz=54)=>{ const r=sz/2-5, L=2*Math.PI*r; return `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" aria-hidden="true"><circle cx="${sz/2}" cy="${sz/2}" r="${r}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="5"/><circle cx="${sz/2}" cy="${sz/2}" r="${r}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(L*v/100).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 ${sz/2} ${sz/2})"/><text x="50%" y="53%" text-anchor="middle" dominant-baseline="middle" font-size="${sz>60?16:12}" font-weight="700" fill="#fff">${v}%</text></svg>`; };
  const goLbl=du?`🔁 ${du} fällige Wiederholungen`:wr?`❌ Fehler & Neues mischen`:seen?'▶ Weiterüben':'▶ Los geht’s';
  const tiles=subs.map(([c,st])=>{ const k=col(c);
    return `<div class="bk-tile" style="--k:${k}" onclick="bankStart('${c}','smart')" role="button" tabindex="0" title="20 Fragen: Fällige zuerst, dann Fehler und Neues">
      <div style="display:flex;align-items:center;gap:10px">${ring(pc(st.seen,st.n),k)}<div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:700;color:${k}">${c}</div><div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(SUBJ[c])}</div>
        <div style="font-size:11px;color:var(--text3)">${st.seen}/${st.n} gesehen${st.seen?` · ${pc(st.ok,st.seen)} % richtig`:''}</div><div style="font-size:11px;color:#86efac" id="bk-l-${c}"></div></div></div>
      <div class="bk-chips">${st.due?`<button onclick="event.stopPropagation();bankStart('${c}','due')" class="bk-c due">🔁 ${st.due} fällig</button>`:''}${st.wrong?`<button onclick="event.stopPropagation();bankStart('${c}','wrong')" class="bk-c bad">❌ ${st.wrong} Fehler</button>`:''}<button onclick="event.stopPropagation();bankStart('${c}','new')" class="bk-c">✨ Neu</button><button onclick="event.stopPropagation();bankStart('${c}','mix')" class="bk-c">🔀 Mix</button></div></div>`; }).join('');
  h.innerHTML=`<style>
    .bk-hero{padding:18px 20px;border-color:rgba(147,197,253,.35)!important;background:linear-gradient(135deg,rgba(59,130,246,.16),rgba(250,204,21,.07) 65%,transparent)!important}
    .bk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-top:12px}
    .bk-tile{padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-left:3px solid var(--k);cursor:pointer;transition:transform .15s,background .15s}
    .bk-tile:hover{background:rgba(255,255,255,.09);transform:translateY(-1px)}
    .bk-chips{display:flex;gap:5px;flex-wrap:wrap;margin-top:10px}
    .bk-c{font-size:11px;padding:3px 9px;border-radius:999px}
    .bk-c.due{background:#2a2410;border-color:#6b5a1f;color:#FACC15}
    .bk-c.bad{background:rgba(220,38,38,.12);border-color:#7f1d1d;color:#fca5a5}
    .bk-stat{display:flex;flex-direction:column;align-items:center;min-width:76px}
    .bk-stat b{font-size:20px} .bk-stat span{font-size:11px;color:var(--text3)}
  </style>
  <div class="card bk-hero">
    <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
      ${ring(pc(seen,tot),'#93c5fd',78)}
      <div style="flex:1;min-width:200px"><div style="font-size:20px;font-weight:700">🏦 Horizon-Fragenbank</div>
        <div style="font-size:12.5px;color:var(--text2);margin-top:2px">${tot.toLocaleString('de-CH')} Fragen · ${seen} gesehen${seen?` · ${pc(okN,seen)} % richtig`:''}</div>
        <div id="bank-sync" style="font-size:11.5px;color:var(--text3);margin-top:2px">${esc(SYNC||(meta()?'🔒 Verschlüsselt synchronisiert':(tok()?'':'Sync nicht eingerichtet – Fragen nur auf diesem Gerät')))}</div></div>
      <div style="display:flex;gap:8px">
        <div class="bk-stat"><b style="color:${du?'#FACC15':'inherit'}">${du}</b><span>fällig</span></div>
        <div class="bk-stat"><b style="color:${wr?'#fca5a5':'inherit'}">${wr}</b><span>Fehler</span></div>
        <div class="bk-stat"><b style="color:${mk?'#2dd4bf':'inherit'}">${mk}</b><span>gemerkt</span></div></div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:14px">
      <button onclick="bankStart('all','smart')" style="font-size:16px;font-weight:700;padding:11px 22px;border-radius:14px;background:#FACC15;border-color:#FACC15;color:#1a1400">${goLbl}</button>
      <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;padding:6px 12px;border:1px solid var(--border);border-radius:12px;cursor:pointer" title="Nur Fragen zu Theorie aus Stages, die du schon abgeschlossen hast (plus das aktive Stage)"><input type="checkbox" ${onlyL()?'checked':''} onchange="bankOnly(this.checked)"> 📚 Nur Gelerntes <span id="bk-lt" style="color:var(--text3)"></span></label>
      ${wr?`<button onclick="bankStart('all','wrong')" style="padding:9px 14px;border-radius:12px">❌ Alle Fehler (${wr})</button>`:''}
      ${mk?`<button onclick="bankStart('all','marked')" style="padding:9px 14px;border-radius:12px;color:#2dd4bf;border-color:#2dd4bf">🔖 Gemerkte (${mk})</button>`:''}
      ${seen?`<button onclick="bankLoSync()" style="padding:9px 14px;border-radius:12px" title="Alle bisherigen Horizon-Antworten den ATPL-Lernzielen zuordnen (neue fliessen automatisch ein)">🎯 In Lernziele übernehmen</button>`:''}
    </div>
    <div style="font-size:11px;color:var(--text3);margin-top:8px">Runden à 20 Fragen · Falsche kommen nach 1, 3 und 7 Tagen wieder · Fragen mit Abbildung werden übersprungen · Antworten zählen für die Lernziele (Statistik → 🎯 Lernziele)</div>
  </div>
  <div class="bk-grid">${tiles}</div>
  <div style="margin-top:12px;font-size:11.5px;color:var(--text3)"><label>Neu importieren: <input type="file" accept=".json" onchange="bankImport(this)"></label></div>`;
  // Anzahl gelernter Fragen pro Fach im Hintergrund zählen (in kleinen Portionen, die Seite bleibt bedienbar)
  const run=bankHome._run=(bankHome._run||0)+1; thReady().then(()=>{ const codes=subs.map(x=>x[0]); let ci=0, qi=0, n=0, all=0;
    const step=()=>{ if(run!==bankHome._run) return; const t0=performance.now();
      while(ci<codes.length&&performance.now()-t0<12){ const c=codes[ci], a=DB[c]||[]; const q=a[qi++]; if(q){ if(!hasFig(q[1],q[2])&&learned(q,c)) n++; }
        if(qi>=a.length){ const e=document.getElementById('bk-l-'+c); if(e) e.textContent=n?`📚 ${n} zu deinen fertigen Stages`:'📚 noch nichts davon gelernt'; all+=n; n=0; qi=0; ci++; } }
      const lt=document.getElementById('bk-lt'); if(lt) lt.textContent=ci<codes.length?'· zählt …':`· ${all.toLocaleString('de-CH')} Fragen`;
      if(ci<codes.length) setTimeout(step,0); };
    step(); }); };
// v567: Antworten, die sich auf andere Antworten oder deren Buchstaben beziehen („All of the above“, „Both, A and C“, „B, C, D“), bleiben in der Originalreihenfolge
const NOSHUF=/\b(all|none|neither|both|any) of (the )?(above|these|them|the (above )?answers)|\bnone of the answers\b|\b(answers?|options?|statements?) [a-d]\b|\bboth,? [a-d] and [a-d]\b|^\s*\(?[a-e]\)?\s*(,|and|&|\.|$)|\b[a-d]\s*(,|and|&)\s*[a-d]\b/i;
const noShuf=q=>Array.isArray(q[2])&&q[2].some(x=>NOSHUF.test(String(x)));
window.bankStart=async function(code,mode){
  await load(); const codes=code==='all'?Object.keys(DB):[code]; let pool=[];
  const only=onlyL(); if(only) await thReady();
  codes.forEach(c=>(DB[c]||[]).forEach(q=>{ if(!hasFig(q[1],q[2])&&(!only||learned(q,c))) pool.push(Object.assign(q.slice(),{_c:c})); }));
  const M=P(), st=q=>M[q[0]];
  if(mode==='smart'){ const rnd=a=>a.map(x=>[Math.random(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
    const due=pool.filter(q=>isDue(st(q))), wrong=rnd(pool.filter(q=>st(q)&&st(q).w&&!st(q).ok&&!isDue(st(q)))), nw=rnd(pool.filter(q=>!st(q)));
    const w2=wrong.slice(0,Math.max(0,8-due.length)); pool=due.concat(w2,nw,wrong.slice(w2.length)).slice(0,20); pool._keep=1; }   // Reihenfolge behalten
  else if(mode==='marked') pool=pool.filter(q=>st(q)&&st(q).m);
  else if(mode==='due') pool=pool.filter(q=>isDue(st(q))).sort((a,b)=>st(a).d.localeCompare(st(b).d));
  else if(mode==='new') pool=pool.filter(q=>!st(q)); else if(mode==='wrong') pool=pool.filter(q=>st(q)&&st(q).w&&!st(q).ok);
  else pool=pool.sort((a,b)=>((st(a)?(st(a).ok?1:-1):0)-(st(b)?(st(b).ok?1:-1):0))+(Math.random()-.5));
  if(mode!=='due'&&!pool._keep) pool=pool.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); pool=pool.slice(0,20);
  if(!pool.length){ alert(onlyL()?'Keine passenden Fragen zu deinen fertigen Stages.\n\nTipp: „Nur Gelerntes“ ausschalten, um alle Fragen zu üben.':'Keine passenden Fragen.'); return; }
  Q={code,mode,i:0,ok:0,items:pool.map(q=>{ const idx=noShuf(q)?[0,1,2,3]:[0,1,2,3].map(k=>[Math.random(),k]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); return {id:q[0],c:q._c,q:q[1],o:idx.map(k=>q[2][k]),ok:idx.indexOf(q[3]),pick:null}; })};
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
      <span style="font-size:13px;font-weight:600">🏦 Horizon · ${esc(SUBJ[it.c]||'')}</span><span style="flex:1"></span><span style="font-size:11px;color:var(--text3)">${(()=>{ const lo=window.THEORY?bankLoOf(it):null; return lo?`🎯 LO ${esc(lo.k.replace(':','.'))} · `:''; })()}${Q.i+1}/${Q.items.length} · ID ${it.id}</span></div>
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
function secIdx(c){ const T=window.THEORY; if(!T) return null; secIdx.C=secIdx.C||{}; if(secIdx.C[c]) return secIdx.C[c];
  const cand=[], df={}; T.s.forEach((s,i)=>{ if(!String(s[2]||'').startsWith(c||'~')||!s[4]||!s[4].length) return; const t=new Set(_thTok(s[1]+' '+s[4].join(' '))), tt=new Set(_thTok(s[1])); t.forEach(w=>df[w]=(df[w]||0)+1); cand.push([i,t,tt]); });
  const avg=cand.reduce((a,x)=>a+x[1].size,0)/Math.max(1,cand.length);
  return secIdx.C[c]={cand,df,N:cand.length||1,avg}; }
function thFor(c,q,ans){ const X=secIdx(c); if(!X||!X.cand.length) return []; const W={}; _thTok(q+' '+ans+' '+q).forEach(w=>W[w]=(W[w]||0)+1); const ws=Object.keys(W);
  const sc=X.cand.map(([i,t,tt])=>{ let v=0; for(const w of ws){ if(t.has(w)) v+=Math.log(1+X.N/(X.df[w]||1))*(tt.has(w)?2.2:1)*(/\d/.test(w)?1.3:1); } v/=Math.pow(Math.max(.3,t.size/X.avg),.4); return [v,i]; }).sort((a,b)=>b[0]-a[0]);
  return sc.length&&sc[0][0]>2.5?sc.filter(x=>x[0]>=sc[0][0]*.8).slice(0,2).map(x=>x[1]):[]; }
// Zuordnung Frage → Theorie-Abschnitt einmal rechnen und merken (pro Gerät, nur IDs/Nummern)
let MAP=null; const mapKey=()=>'cpl_bank_map2_'+((window.THEORY&&window.THEORY.s.length)||0);
function mapGet(){ if(MAP) return MAP; try{ MAP=JSON.parse(localStorage.getItem(mapKey())||'{}'); }catch(e){ MAP={}; } return MAP; }
let mapT=0; function mapSave(){ clearTimeout(mapT); mapT=setTimeout(()=>{ try{ localStorage.setItem(mapKey(),JSON.stringify(MAP)); }catch(e){} },800); }
function thOfQ(q,c){ const M=mapGet(); if(M[q[0]]) return M[q[0]]; const r=thFor(c,q[1],q[2][q[3]]); M[q[0]]=r; mapSave(); return r; }
function bankThIdx(it){ if(!window.THEORY||!it||typeof _thTok!=='function') return []; if(it._th) return it._th; const M=mapGet();
  it._th=M[it.id]||thFor(it.c,it.q,it.o[it.ok]); if(!M[it.id]){ M[it.id]=it._th; mapSave(); } return it._th; }
// v566: „Nur Gelerntes“ – nur Fragen, deren Theorie zu einem fertigen (oder dem gerade aktiven) Stage gehört
const onlyL=()=>{ try{ return localStorage.getItem('cpl_bank_only')!=='0'; }catch(e){ return true; } };
window.bankOnly=function(v){ try{ localStorage.setItem('cpl_bank_only',v?'1':'0'); }catch(e){} bankHome(); };
function learned(q,c){ const X=secIdx(c); if(!X||!X.cand.length) return true;   // Fach ohne eigene Theorie/Stages (z. B. 090 Communications): nicht filtern
  const th=thOfQ(q,c); if(!th.length) return false; const T=window.THEORY; return th.some(i=>{ const sid=T.s[i][0]; return (typeof isDone==='function'&&isDone(sid))||(typeof S!=='undefined'&&S.activeId===sid); }); }
const thReady=()=>new Promise(r=>{ if(window.THEORY||typeof _theoryLoad!=='function') return r(); _theoryLoad(r); });
// v565: Horizon-Frage → genaues Lernziel (ATPL-LO): erst der passende Theorie-Abschnitt, darin das LO mit den meisten gemeinsamen Fachbegriffen
function bankLoOf(it){ if(it._lo!==undefined) return it._lo; it._lo=null; try{ const th=bankThIdx(it); if(!th.length||typeof STAGE_LOS==='undefined') return null;
  const T=window.THEORY, pre=[].concat(T.s[th[0]][3]||[T.s[th[0]][2]]).filter(Boolean); const cand=[];   // v567: nur der beste Abschnitt – sonst landen Fragen im Lernziel des Nachbarabschnitts
  Object.entries(STAGE_LOS).forEach(([sid,d])=>(d.g||[]).forEach(g=>{ if(!pre.some(p=>g[0]===p||g[0].startsWith(p+'.'))) return; (g[2].length?g[2]:[[null,g[1]]]).forEach(l=>cand.push({sid:+sid,k:l[0]?g[0]+':'+l[0]:g[0],txt:g[1]+' '+l[1]})); }));
  if(!cand.length) return null; const q=_thTok(it.q+' '+it.o[it.ok]); const W=new Set(q); const df={};
  cand.forEach(c=>{ c.tk=new Set(_thTok(c.txt)); c.tk.forEach(w=>{ if(W.has(w)) df[w]=(df[w]||0)+1; }); });
  const N=cand.length; cand.forEach(c=>{ let v=0; W.forEach(w=>{ if(c.tk.has(w)) v+=Math.log(1+N/(df[w]||1)); }); c.v=v; });
  cand.sort((a,b)=>b.v-a.v); const b=cand[0];
  if(b.v>=2.5&&(cand.length===1||b.v>=cand[1].v*1.25||(b.v>=6&&b.v>=cand[1].v*1.1))) it._lo={sid:(typeof loStageOf==='function'?loStageOf(b.sid,b.k):b.sid),k:b.k};
  else if(cand.length<=3) it._lo={sid:cand[0].sid,k:cand[0].k};   // kleiner Abschnitt: passt praktisch sicher
  }catch(e){} return it._lo; }
function loPush(it,v){ try{ const lo=bankLoOf(it); if(!lo||typeof S==='undefined') return; if(!S.loConf) S.loConf={}; const d=dk(0);
  S.loConf[lo.sid+'|'+lo.k]={v,date:d,t:Date.now(),src:'h'}; }catch(e){} }
window.bankLoSync=async function(){ await load(); if(!DB){ alert('Fragenbank noch nicht geladen.'); return; } const M=P(); let n=0,skip=0;
  const by={}; Object.values(DB).forEach(a=>a.forEach(q=>by[q[0]]=q)); const codeOf={}; Object.entries(DB).forEach(([c,a])=>a.forEach(q=>codeOf[q[0]]=c));
  Object.entries(M).forEach(([id,p])=>{ const q=by[id]; if(!q||!p||!p.n) return; const it={id,c:codeOf[id],q:q[1],o:q[2],ok:q[3]}; const lo=bankLoOf(it); if(!lo){ skip++; return; }
    const lk=lo.sid+'|'+lo.k, cur=(S.loConf||{})[lk]; if(cur&&(cur.t||0)>=(p.t||0)) return; if(!S.loConf) S.loConf={};
    S.loConf[lk]={v:p.g?'shaky':p.ok?'sure':'no',date:dk(0),t:p.t||Date.now(),src:'h'}; n++; });
  if(typeof saveState==='function') saveState(); alert(`🎯 ${n} Lernziele aus deinen Horizon-Antworten übernommen.${skip?`\n${skip} Fragen liessen sich keinem Lernziel sicher zuordnen.`:''}\n\nSie zählen jetzt in Statistik → 🎯 Lernziele und steuern die Mikro-Reps.`); bankHome(); };
window._bankDbg={thFor:(c,q,a)=>thFor(c,q,a),loOf:it=>bankLoOf(it),hasFig:(q,o)=>hasFig(q,o)};
window.bankTheory=function(){ const it=Q&&Q.items[Q.i]; if(!it) return; const th=bankThIdx(it); if(!th.length) return; const T=window.THEORY, s=T.s[th[0]];
  if(it.pick==null){ it.peek=1; }
  window._cmTmp={id:s[0],c:[s[2],it.q,it.o[it.ok],it.o,it.ok],isNew:false}; showTheory('__cm'); if(it.pick==null) bankShow(); };
window.bankPick=function(i){ const it=Q.items[Q.i]; if(it.pick!=null) return; it.pick=i; const ok=i===it.ok; if(ok) Q.ok++;
  const M=P(), p=Object.assign({n:0,w:0,ok:false},M[it.id]); p.n++; if(!ok) p.w++; p.ok=ok; p.t=Date.now();
  // Wiederholung mit Abständen: falsch → morgen wieder; richtig, wenn fällig → nach 3, dann 7 Tagen; danach sitzt sie
  if(!ok){ p.iv=1; p.d=dk(1); } else if(p.d&&p.d<=dk(0)){ const nx={1:3,3:7}[p.iv||1]; if(nx){ p.iv=nx; p.d=dk(nx); } else { delete p.iv; delete p.d; } }
  M[it.id]=p; loPush(it,ok?'sure':'no'); savePR(); bankShow(); };
window.Q_next=function(){ Q.i++; bankShow(); };
window.bankSure=function(sure){ const it=Q&&Q.items[Q.i]; if(!it) return; const M=P(), p=M[it.id]; if(!p) return; p.t=Date.now();
  if(!sure){ if(p.g) return; p.g=1; p.gp=[p.iv??null,p.d??null]; p.iv=1; p.d=dk(1); } else { if(!p.g) return; delete p.g; const g=p.gp||[]; delete p.gp; if(g[0]!=null) p.iv=g[0]; else delete p.iv; if(g[1]!=null) p.d=g[1]; else delete p.d; } loPush(it,sure?'sure':'shaky'); savePR(); bankShow(); };   // geraten → morgen wieder
window.bankMark=function(){ const it=Q&&Q.items[Q.i]; if(!it) return; const M=P(), p=Object.assign({n:0,w:0,ok:false},M[it.id]); if(p.m) delete p.m; else p.m=1; p.t=Date.now(); M[it.id]=p; savePR(); bankShow(); };
window.bankFlag=function(){ const it=Q&&Q.items[Q.i]; if(!it||typeof _flagAdd!=='function') return; const ref='h'+it.id;
  if(_flagged(ref)){ if(!confirm('Markierung dieser Frage entfernen?')) return; _flagDel(f=>f.ref===ref); saveState(); bankShow(); return; }
  const th=bankThIdx(it), sec=th.length?window.THEORY.s[th[0]]:null;
  if(_flagAdd({ref,kind:'Horizon',sid:sec?sec[0]:0,lo:it.c,text:'Horizon-Frage ID '+it.id})) bankShow(); };   // nur die ID, kein Fragetext im Sync
window.bankFinish=function(){ if(!Q) return; const it=Q.items[Q.i], n=Q.i+(it&&it.pick!=null?1:0); if(!n){ bankHome(); return; } Q.items=Q.items.slice(0,n); Q.i=n; bankShow(); };   // v563: Runde früher beenden
})();
