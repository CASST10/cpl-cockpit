// v148: Horizon-Fragenbank (lokal importiert, nie im Repo). Daten in IndexedDB, Fortschritt in localStorage.
(function(){
const SUBJ={'010':'Air Law','021':'Airframe, Systems & Powerplant','022':'Instrumentation','031':'Mass & Balance','032':'Performance','033':'Flight Planning','040':'Human Performance','050':'Meteorology','061':'General Navigation','062':'Radio Navigation','071':'Operational Procedures','081':'Principles of Flight','090':'Communications'};
let DB=null, PR={}, Q=null; // DB: {subj:[[id,q,opts,ok],...]}
try{ PR=JSON.parse(localStorage.getItem('cpl_bank_pr')||'{}'); }catch(e){}
const savePR=()=>{ try{ localStorage.setItem('cpl_bank_pr',JSON.stringify(PR)); }catch(e){} };
const idb=()=>new Promise((res,rej)=>{ const r=indexedDB.open('cplbank',1); r.onupgradeneeded=()=>r.result.createObjectStore('d'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
async function dbGet(){ try{ const d=await idb(); return await new Promise(res=>{ const q=d.transaction('d').objectStore('d').get('bank'); q.onsuccess=()=>res(q.result||null); q.onerror=()=>res(null); }); }catch(e){ return null; } }
async function dbPut(v){ const d=await idb(); return new Promise((res,rej)=>{ const t=d.transaction('d','readwrite'); t.objectStore('d').put(v,'bank'); t.oncomplete=res; t.onerror=()=>rej(t.error); }); }
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const hasFig=q=>/\b(figure|annex\s*\d|picture|diagram|illustration|shown|refer to|see (the )?(chart|map|fig))/i.test(q);
const host=()=>document.getElementById('sub');
async function load(){ if(DB) return DB; const o=await dbGet(); if(o&&o.subjects) DB=o.subjects; return DB; }
window.bankImport=function(inp){
  const f=inp.files&&inp.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=async()=>{ try{ const o=JSON.parse(r.result); if(!o.subjects) throw new Error('Format'); await dbPut(o); DB=o.subjects; bankHome(); }catch(e){ alert('Import fehlgeschlagen: '+e.message); } };
  r.readAsText(f);
};
function stats(code){
  const a=DB[code]||[]; let seen=0,wrong=0,fig=0;
  a.forEach(q=>{ const p=PR[q[0]]; if(p){ seen++; if(p.w&&!p.ok) wrong++; } if(hasFig(q[1])) fig++; });
  return {n:a.length,seen,wrong,fig};
}
window.bankHome=async function(){
  const h=host(); if(!h) return;
  await load();
  if(!DB){ h.innerHTML=`<div class="card" style="padding:14px"><h3 style="margin:0 0 8px">🏦 Fragenbank</h3>
    <p style="font-size:13px;color:var(--text2)">Importiere die Datei <b>horizon_bank.json</b> (liegt im SAP-Ordner unter <code>_claude_work</code>) einmal pro Gerät. Die Fragen bleiben nur lokal in diesem Browser und werden nicht ins öffentliche Repo hochgeladen.</p>
    <input type="file" accept=".json,application/json" onchange="bankImport(this)"></div>`; return; }
  let tot=0,seen=0,wr=0;
  const rows=Object.keys(SUBJ).filter(c=>DB[c]).map(c=>{ const s=stats(c); tot+=s.n; seen+=s.seen; wr+=s.wrong;
    const pct=Math.round(100*s.seen/s.n);
    return `<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border)">
      <div style="flex:1"><b>${c}</b> ${esc(SUBJ[c])}<div style="font-size:11px;color:var(--text3)">${s.n} Fragen · ${s.seen} gesehen · ${s.wrong} offen falsch</div>
      <div style="height:4px;background:var(--bg3);border-radius:2px;margin-top:3px"><div style="height:4px;width:${pct}%;background:#16a34a;border-radius:2px"></div></div></div>
      <button onclick="bankStart('${c}','new')" style="font-size:11.5px">Neu</button>
      <button onclick="bankStart('${c}','wrong')" style="font-size:11.5px" ${s.wrong?'':'disabled'}>Fehler</button>
      <button onclick="bankStart('${c}','mix')" style="font-size:11.5px">Mix</button></div>`; }).join('');
  h.innerHTML=`<div class="card" style="padding:14px"><h3 style="margin:0 0 4px">🏦 Fragenbank</h3>
    <div style="font-size:12px;color:var(--text3);margin-bottom:6px">${tot} Fragen · ${seen} gesehen · ${wr} offen falsch. Fragen mit Abbildung (Figure/Annex) werden übersprungen. Sessions à 20 Fragen.</div>${rows}
    <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button onclick="bankStart('all','wrong')" ${wr?'':'disabled'}>Alle offenen Fehler</button>
    <label style="font-size:12px;color:var(--text3)">Neu importieren: <input type="file" accept=".json" onchange="bankImport(this)"></label></div></div>`;
};
window.bankStart=async function(code,mode){
  await load(); const codes=code==='all'?Object.keys(DB):[code]; let pool=[];
  codes.forEach(c=>(DB[c]||[]).forEach(q=>{ if(!hasFig(q[1])) pool.push(q); }));
  const st=q=>PR[q[0]];
  if(mode==='new') pool=pool.filter(q=>!st(q)); else if(mode==='wrong') pool=pool.filter(q=>st(q)&&st(q).w&&!st(q).ok);
  else pool=pool.sort((a,b)=>((st(a)?(st(a).ok?1:-1):0)-(st(b)?(st(b).ok?1:-1):0))+(Math.random()-.5));
  pool=pool.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).slice(0,20);
  if(!pool.length){ alert('Keine passenden Fragen.'); return; }
  Q={code,mode,i:0,ok:0,items:pool.map(q=>{ const idx=[0,1,2,3].map(k=>[Math.random(),k]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); return {id:q[0],q:q[1],o:idx.map(k=>q[2][k]),ok:idx.indexOf(q[3]),pick:null}; })};
  bankShow();
};
window.bankShow=function(){
  const h=host(); if(!h||!Q) return; const it=Q.items[Q.i], L='ABCD';
  if(!it){ h.innerHTML=`<div class="card" style="padding:14px"><h3>Fertig: ${Q.ok}/${Q.items.length} richtig</h3><button onclick="bankHome()">Zurück</button> <button onclick="bankStart('${Q.code}','${Q.mode}')">Nochmal</button></div>`; return; }
  const p=it.pick;
  const btn=it.o.map((t,i)=>{ let s='text-align:left;font-size:13px;padding:8px 10px;width:100%;display:flex;gap:8px;';
    if(p!=null){ if(i===it.ok) s+='background:rgba(22,163,74,.18);border-color:#16a34a;color:#86efac;'; else if(i===p) s+='background:rgba(220,38,38,.18);border-color:#dc2626;color:#fca5a5;'; else s+='opacity:.55;'; }
    return `<button ${p!=null?'disabled':''} onclick="bankPick(${i})" style="${s}"><b>${L[i]}</b><span>${esc(t)}</span></button>`; }).join('');
  h.innerHTML=`<div class="card" style="padding:14px"><div style="font-size:11px;color:var(--text3);margin-bottom:6px">${Q.i+1}/${Q.items.length} · ID ${it.id}</div>
    <div style="font-size:14px;margin-bottom:10px">${esc(it.q)}</div><div style="display:flex;flex-direction:column;gap:6px">${btn}</div>
    ${p!=null?`<div style="margin-top:10px;font-size:13px"><b>${p===it.ok?'✅ Richtig':'❌ Falsch – richtig ist '+L[it.ok]}</b></div><button style="margin-top:8px" onclick="Q_next()">Weiter</button>`:''}
    <div style="margin-top:8px"><button onclick="bankHome()" style="font-size:11px">Abbrechen</button></div></div>`;
};
window.bankPick=function(i){ const it=Q.items[Q.i]; if(it.pick!=null) return; it.pick=i; const ok=i===it.ok; if(ok) Q.ok++;
  const p=PR[it.id]||{n:0,w:0,ok:false}; p.n++; if(!ok) p.w++; p.ok=ok; p.t=Date.now(); PR[it.id]=p; savePR(); bankShow(); };
window.Q_next=function(){ Q.i++; bankShow(); };
})();
