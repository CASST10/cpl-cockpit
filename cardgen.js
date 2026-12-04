// v199: Rechenkarten mit neuen Werten. Keine zusätzlichen Karten: eine bereits bekannte Rechenkarte
// erscheint bei der Wiederholung mit anderen (kopfrechen-tauglichen) Zahlen, damit das Konzept gelernt wird,
// nicht die Zahlen. Jede Vorlage: re = erkennt die Originalfrage, g = erzeugt [frage, richtig, [falsch…], erklärung].
(function(){
const pick=a=>a[Math.floor(Math.random()*a.length)];
const rnd=(a,b,s=1)=>a+s*Math.floor(Math.random()*((b-a)/s+1));
const f=n=>{ const neg=n<0; n=Math.abs(n); let s=(Math.round(n*100)/100).toString(); let [i,d]=s.split('.'); i=i.replace(/\B(?=(\d{3})+(?!\d))/g,' '); return (neg?'−':'')+i+(d?'.'+d:''); };
const sg=n=>(n>0?'+':n<0?'−':'±')+f(Math.abs(n));
const hdg=n=>String(((Math.round(n)%360)+360)%360||360).padStart(3,'0')+'°';
const hm=m=>{ m=((m%1440)+1440)%1440; return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
const G=[];
const add=(re,g)=>G.push({re,g});

// ── Meteorologie / Höhenmesser ──
add(/ISA deviation\?/i,()=>{ const fl=rnd(5,30)*10, isa=15-2*fl/10, d=pick([-15,-10,-8,-6,-5,5,6,8,10,12]), oat=isa+d;
  return [`At FL ${fl} the outside air temperature is ${sg(oat)} °C. What is the ISA deviation?`,`ISA ${sg(d)} °C`,[`ISA ${sg(-d)} °C`,`ISA ${sg(d+4)} °C`,`ISA ${sg(oat)} °C`],`ISA at FL ${fl} = 15 − 2 × ${fl/10} = ${sg(isa)} °C. Actual ${sg(oat)} °C → deviation ${sg(d)} °C.`]; });
add(/flies at FL \d+\. The regional QNH is/i,()=>{ const fl=rnd(3,9)*10, q=pick([983,993,998,1003,1008,1018,1023,1028,1033]), alt=fl*100+(q-1013)*30;
  return [`An aircraft flies at FL ${fl/10<10?'0':''}${fl}. The regional QNH is ${q} hPa. Using 30 ft per hPa, what is its altitude?`,`${f(alt)} ft`,[`${f(fl*100-(q-1013)*30)} ft`,`${f(fl*100)} ft`,`${f(fl*100+(q-1013)*27*2)} ft`],`QNH ${q} is ${Math.abs(q-1013)} hPa ${q<1013?'below':'above'} 1013 → altitude ${q<1013?'lower':'higher'} than the pressure altitude: ${f(fl*100)} ${q<1013?'−':'+'} ${Math.abs(q-1013)} × 30 = ${f(alt)} ft.`]; });
add(/(true altitude|true a).*ISA ?−|ISA −\d+ ?°C\. What is the approximate true altitude|reads 10 000 ft\. The temperature deviation/i,()=>{ const h=pick([5000,6000,8000,10000,12000]), d=pick([10,15,20,25,30]), corr=Math.round(h*0.04*d/10), ta=h-corr;
  return [`Indicated altitude ${f(h)} ft (QNH of a sea-level station set), temperature ISA −${d} °C. What is the approximate true altitude?`,`${f(ta)} ft`,[`${f(h+corr)} ft`,`${f(h)} ft`,`${f(h-corr*2)} ft`],`About 4 % per 10 °C: ${d} °C colder → ${(0.4*d).toFixed(0)} % of ${f(h)} = ${f(corr)} ft. Colder than ISA → aircraft LOWER: ${f(ta)} ft.`]; });
add(/What will the altimeter read with 1013 hPa set/i,()=>{ const el=rnd(2,25)*100, q=pick([993,998,1003,1008,1018,1023,1028]), r=el+(1013-q)*30;
  return [`An aircraft is parked on an aerodrome with an elevation of ${f(el)} ft. QNH is ${q} hPa. What will the altimeter read with 1013 hPa set (30 ft per hPa)?`,`${f(r)} ft`,[`${f(el-(1013-q)*30)} ft`,`${f(el)} ft`,`${f(Math.abs(1013-q)*30)} ft`],`With 1013 set the altimeter shows pressure altitude = elevation + (1013 − QNH) × 30 = ${f(el)} ${q<1013?'+':'−'} ${Math.abs(1013-q)*30} = ${f(r)} ft.`]; });
add(/QNH is \d+ hPa and the altitude is .* What is the pressure altitude/i,()=>{ const a=rnd(1,8)*1000, q=pick([993,998,1003,1008,1018,1023,1028]), pa=a+(1013-q)*30;
  return [`The QNH is ${q} hPa and the altitude is ${f(a)} ft. What is the pressure altitude?`,`${f(pa)} ft`,[`${f(a-(1013-q)*30)} ft`,`${f(a)} ft`,`${f(a+(1013-q)*30*2)} ft`],`PA = altitude + (1013 − QNH) × 30 = ${f(a)} ${q<1013?'+':'−'} ${Math.abs(1013-q)*30} = ${f(pa)} ft.`]; });
add(/dew point .*(cloud base|base of (convective|cumulus))/i,()=>{ const t=rnd(10,30), sp=rnd(2,12), td=t-sp, cb=sp*400;
  return [`The surface temperature is ${t} °C and the dew point ${td} °C. What is the approximate base of convective cloud?`,`${f(cb)} ft`,[`${f(sp*1000)} ft`,`${f(sp*200)} ft`,`${f(t*400)} ft`],`Cloud base ≈ (T − Td) × 400 ft = ${sp} × 400 = ${f(cb)} ft.`]; });

// ── Funk ──
add(/wavelength of a [\d.]+ ?MHz|wavelength corresponds to a frequency of/i,()=>{ const fr=pick([30,60,75,100,120,150,200,300,600]), l=300/fr;
  return [`What is the wavelength of a ${fr} MHz signal?`,`${f(l)} m`,[`${f(l*10)} m`,`${f(l/10)} m`,`${f(fr/300)} m`],`λ (m) = 300 / f (MHz) = 300 / ${fr} = ${f(l)} m.`]; });
add(/half-wave dipole/i,()=>{ const fr=pick([75,100,150,300]), l=300/fr;
  return [`What is the length of a half-wave dipole antenna for a frequency of ${fr} MHz?`,`${f(l/2)} m`,[`${f(l)} m`,`${f(l/4)} m`,`${f(l*2)} m`],`λ = 300 / ${fr} = ${f(l)} m; half-wave dipole = λ/2 = ${f(l/2)} m.`]; });
add(/(maximum range|line-of-sight range) .*(VHF|ground station)|receive a VHF station at sea level/i,()=>{ const r=pick([40,50,60,70,80,90,100,120,150]), h=r*r, d=Math.round(1.23*r);
  return [`An aircraft is at ${f(h)} ft. What is the approximate line-of-sight range to a VHF station at sea level?`,`About ${d} NM`,[`About ${Math.round(r)} NM`,`About ${Math.round(d*2)} NM`,`About ${Math.round(1.23*h/100)} NM`],`Range ≈ 1.23 × √h = 1.23 × √${f(h)} = 1.23 × ${r} ≈ ${d} NM.`]; });
add(/primary radar receives an echo/i,()=>{ const d=pick([5,10,15,20,25,30,40,50]), t=+(d*12.36).toFixed(1);
  return [`A primary radar receives an echo ${f(t)} µs after transmission. How far away is the target?`,`${d} NM`,[`${d*2} NM`,`${d/2} NM`,`${Math.round(d*1.852)} NM`],`12.36 µs per NM (there and back): ${f(t)} / 12.36 = ${d} NM.`]; });
add(/overhead a DME station at FL|DME station at [\d ]+ ft above it/i,()=>{ const fl=pick([60,120,180,240,300,360,420]), nm=fl*100/6000;
  return [`An aircraft is directly overhead a DME station at FL ${fl}. Approximately what does the DME read?`,`${f(nm)} NM`,[`0 NM`,`${f(nm*2)} NM`,`${f(fl/10)} NM`],`DME measures slant range; overhead it reads the height: ${f(fl*100)} ft ÷ ≈ 6 000 ft/NM ≈ ${f(nm)} NM.`]; });

// ── Elektrik ──
add(/resistors of \d+ ?Ω and \d+ ?Ω are connected in parallel/i,()=>{ const [a,b]=pick([[6,3],[12,6],[4,4],[10,10],[20,5],[12,4],[30,15],[8,8]]), r=a*b/(a+b);
  return [`Two resistors of ${a} Ω and ${b} Ω are connected in parallel. What is the total resistance?`,`${f(r)} Ω`,[`${a+b} Ω`,`${f((a+b)/2)} Ω`,`${f(a*b)} Ω`],`Parallel: R = R₁·R₂ / (R₁ + R₂) = ${a*b} / ${a+b} = ${f(r)} Ω (always less than the smallest resistor).`]; });
add(/supplies a current of \d+ A to a load\. What power/i,()=>{ const u=pick([12,14,24,28]), i=rnd(2,20);
  return [`A ${u} V system supplies a current of ${i} A to a load. What power is consumed?`,`${f(u*i)} W`,[`${f(u/i)} W`,`${f(u+i)} W`,`${f(u*i*2)} W`],`P = U × I = ${u} × ${i} = ${f(u*i)} W.`]; });
add(/DC bus supplies a load with a resistance/i,()=>{ const u=pick([12,24,28]), r=pick(u===28?[2,4,7,14]:u===24?[2,3,4,6,8,12]:[2,3,4,6]), i=u/r;
  return [`A ${u} V DC bus supplies a load with a resistance of ${r} Ω. What current flows?`,`${f(i)} A`,[`${f(u*r)} A`,`${f(r/u)} A`,`${f(i*2)} A`],`I = U / R = ${u} / ${r} = ${f(i)} A.`]; });
add(/DC consumer draws \d+ W\. What current/i,()=>{ const u=pick([14,28]), i=rnd(2,10), p=u*i;
  return [`A ${u} V DC consumer draws ${p} W. What current flows?`,`${i} A`,[`${f(p*u)} A`,`${f(i*2)} A`,`${f(p/2/u)} A`],`I = P / U = ${p} / ${u} = ${i} A.`]; });
add(/battery has a capacity of \d+ ?Ah/i,()=>{ const i=pick([2,4,5,8,10]), h=pick([2,3,4,5,6]), c=i*h;
  return [`A battery has a capacity of ${c} Ah. For how long can it theoretically supply ${i} A?`,`${h} h`,[`${h*2} h`,`${f(c*i)} h`,`${f(h/2)} h`],`Time = capacity / current = ${c} Ah / ${i} A = ${h} h (at the rated discharge rate).`]; });

// ── Navigation ──
add(/3° glide (path )?at (a )?(ground speed of )?\d+ ?kt|rate of descent (do you need )?on a 3° glide|groundspeed, what rate of descent gives a 3°/i,()=>{ const gs=rnd(8,20)*10, rod=gs*5;
  return [`An aircraft flies a 3° glide path at a ground speed of ${gs} kt. What is the approximate rate of descent?`,`${f(rod)} ft/min`,[`${f(gs*3)} ft/min`,`${f(gs*10)} ft/min`,`${f(rod+200)} ft/min`],`Rule of thumb: ROD (ft/min) ≈ GS × 5 = ${gs} × 5 = ${f(rod)} ft/min (≈ 300 ft per NM).`]; });
add(/crosswind component\?|What is the crosswind\?|Wind \d+ kt at 30° off the runway/i,()=>{ const w=rnd(2,8)*5, [a,k]=pick([[30,0.5],[45,0.7],[60,0.87],[90,1]]), x=Math.round(w*k);
  return [`A wind of ${w} kt blows at ${a}° to the runway. What is the crosswind component?`,`${x} kt`,[`${Math.round(w*Math.sqrt(1-k*k))||w} kt`,`${w} kt`,`${Math.round(w/3)} kt`].filter(v=>v!==`${x} kt`),`XWC = W × sin α = ${w} × ${k} ≈ ${x} kt (30° → ½, 45° → 0.7, 60° → 0.9, 90° → full).`]; });
add(/headwind component\?|head wind component for wind/i,()=>{ const w=rnd(2,8)*5, [a,k]=pick([[30,0.87],[45,0.7],[60,0.5]]), h=Math.round(w*k);
  return [`The wind is ${w} kt and blows at ${a}° to the track. What is the headwind component?`,`${h} kt`,[`${Math.round(w*Math.sqrt(1-k*k))||w+5} kt`,`${w*2} kt`,`${Math.round(w/4)} kt`].filter(v=>v!==`${h} kt`),`HWC = W × cos α = ${w} × ${k} ≈ ${h} kt.`]; });
const _int=(o)=>{ for(let t=0;t<40;t++){ const v=o(); if(v) return v; } return null; };
add(/off track .* (NM )?(remain|to go)|heading change (brings you|is needed)/i,()=>_int(()=>{
  const fl=pick([20,30,40,60]), off=pick([1,2,3,4]), tg=pick([20,30,40,60,90]); if(off*60%fl||off*60%tg) return null;
  const tke=off*60/fl, ca=off*60/tg, side=pick(['left','right']), opp=side==='left'?'right':'left';
  return [`After ${fl} NM an aircraft is ${off} NM ${side} of track; ${tg} NM remain to the destination. What heading change takes it directly to the destination?`,`${tke+ca}° ${opp}`,[`${tke}° ${opp}`,`${tke+ca}° ${side}`,`${ca}° ${opp}`],`1-in-60: track error = ${off} × 60 / ${fl} = ${tke}°; closing angle = ${off} × 60 / ${tg} = ${ca}°; total = ${tke+ca}° back towards the track (${opp}).`]; }));
add(/closing angle is needed/i,()=>_int(()=>{ const fl=pick([20,30,40]), off=pick([1,2,3]), tg=pick([20,30,40,60]); if(off*60%tg) return null; const ca=off*60/tg;
  return [`After ${fl} NM the aircraft is ${off} NM off track, with ${tg} NM to go. What closing angle is needed to regain the track at the destination?`,`${ca}°`,[`${off*60/fl}°`,`${ca*2}°`,`${off}°`].filter(v=>v!==`${ca}°`),`Closing angle = off-track × 60 / distance TO GO = ${off} × 60 / ${tg} = ${ca}°.`]; }));
add(/how many degrees is \d+ NM off track|off track after flying \d+ NM\. What is the track error|How far off track is \d+ NM after/i,()=>_int(()=>{ const fl=pick([20,30,40,60,90,120]), off=pick([1,2,3,4,5,6]); if(off*60%fl) return null; const tke=off*60/fl;
  return [`Using the 1-in-60 rule, how many degrees is ${off} NM off track after ${fl} NM?`,`${tke}°`,[`${tke*2}°`,`${off}°`,`${Math.max(1,tke-1)}°`].filter(v=>v!==`${tke}°`),`Track error = off-track × 60 / distance FLOWN = ${off} × 60 / ${fl} = ${tke}°.`]; }));
add(/along the parallel of 60°N|positions on the parallel of 60°N/i,()=>{ const dl=pick([2,4,6,10,20,30]), d=dl*60*0.5;
  return [`Two positions on the parallel of 60°N are ${dl}° of longitude apart. What is the distance between them along the parallel?`,`${f(d)} NM`,[`${f(dl*60)} NM`,`${f(d/2)} NM`,`${f(dl*60*0.87)} NM`],`Departure = Δlong (min) × cos lat = ${dl*60} × 0.5 = ${f(d)} NM.`]; });
add(/rule of thumb of \+2 ?% per 1 000 ft/i,()=>{ const cas=pick([100,120,150,200,250]), alt=pick([5000,10000,15000]), tas=cas*(1+0.02*alt/1000);
  return [`Using the rule of thumb of +2 % per 1 000 ft, what is the approximate TAS at ${f(alt)} ft for a CAS of ${cas} kt?`,`${f(tas)} kt`,[`${f(cas)} kt`,`${f(cas*(1+0.01*alt/1000))} kt`,`${f(cas*(1-0.02*alt/1000))} kt`],`TAS ≈ CAS + 2 % per 1 000 ft: ${alt/1000} × 2 % = ${alt/500} % → ${cas} × ${1+0.02*alt/1000} = ${f(tas)} kt.`]; });
add(/must descend [\d ]+ ft within \d+ NM/i,()=>{ const gs=pick([120,180,240,300,360]), t=pick([4,5,6,8,10]), dist=gs*t/60, rod=pick([500,800,1000,1200,1500]), dh=rod*t;
  return [`An aircraft must descend ${f(dh)} ft within ${f(dist)} NM at a ground speed of ${gs} kt. What rate of descent is required?`,`${f(rod)} ft/min`,[`${f(rod*2)} ft/min`,`${f(dh/dist)} ft/min`,`${f(gs*5)} ft/min`].filter(v=>v!==`${f(rod)} ft/min`),`Time = ${f(dist)} NM / ${gs} kt = ${t} min; ROD = ${f(dh)} / ${t} = ${f(rod)} ft/min.`]; });
add(/must lose [\d ]+ ft at [\d ]+ ft\/min/i,()=>{ const rod=pick([500,1000,1500,2000]), t=pick([4,6,8,10,12]), dh=rod*t, gs=pick([120,180,240,300]), d=gs*t/60;
  return [`An aircraft must lose ${f(dh)} ft at ${f(rod)} ft/min with a ground speed of ${gs} kt. How far before the target point must the descent begin?`,`${f(d)} NM`,[`${f(d*2)} NM`,`${f(t)} NM`,`${f(dh/1000*3)} NM`].filter(v=>v!==`${f(d)} NM`),`Time = ${f(dh)} / ${f(rod)} = ${t} min; distance = ${gs} × ${t}/60 = ${f(d)} NM.`]; });
add(/How far (from the TOD|before the destination) .*(lose|descent from) [\d ]+ ft/i,()=>{ const h=pick([9000,12000,15000,18000,24000,30000,36000]), d=h/1000*3;
  return [`On a 3° path, how far before the destination do you start a descent from ${f(h)} ft to sea level?`,`About ${d} NM`,[`About ${h/1000} NM`,`About ${d*2} NM`,`About ${d/3*5} NM`],`3° path ≈ 300 ft per NM → distance ≈ height (in thousands) × 3 = ${h/1000} × 3 = ${d} NM.`]; });
add(/What is the time (to go|for \d+ NM)|at \d+ kt GS\. What is the time to go/i,()=>{ const gs=pick([120,180,240,300,360,420,480]), t=pick([5,10,15,20,25,30,40]), d=gs*t/60;
  return [`An aircraft is ${f(d)} NM from the destination at ${gs} kt GS. What is the time to go?`,`${t} minutes`,[`${t*2} minutes`,`${Math.round(t/2)||1} minutes`,`${t+5} minutes`],`Time = distance / GS = ${f(d)} / ${gs} h = ${t} min (${gs} kt = ${gs/60} NM per minute).`]; });
add(/You fly \d+ NM in \d+ minutes\. What is the GS/i,()=>{ const gs=pick([120,150,180,210,240,270,300,360]), t=pick([5,10,12,15,20]), d=gs*t/60;
  return [`You fly ${f(d)} NM in ${t} minutes. What is the GS?`,`${gs} kt`,[`${f(d*t)} kt`,`${f(gs/2)} kt`,`${f(d*10)} kt`].filter(v=>v!==`${gs} kt`),`GS = ${f(d)} NM × 60 / ${t} min = ${gs} kt.`]; });
add(/LMT .* at longitude \d+°E\. What is the UTC|It is 1200 UTC\. What is the LMT/i,()=>{ const lg=pick([15,30,45,60,75,90]), ew=pick(['E','W']), utc=rnd(6,18)*60, lmt=utc+(ew==='E'?1:-1)*lg*4;
  return [`It is ${hm(utc)} UTC. What is the LMT at longitude ${String(lg).padStart(3,'0')}°${ew}?`,hm(lmt),[hm(utc-(ew==='E'?1:-1)*lg*4),hm(utc),hm(lmt+60)],`15° = 1 h. ${lg}° = ${lg/15} h. ${ew==='E'?'East: LMT ahead of UTC':'West: LMT behind UTC'} → ${hm(lmt)}.`]; });

// ── Mass & balance / Kraftstoff ──
add(/(litres|liters) of (fuel|JET A-?1|Jet A1).*(specific gravity|SG|kg\/l)|What is the mass of \d+ litres|How many kg are \d+ litres/i,()=>{ const l=pick([100,200,250,400,500,1000,2000,4000,5000]), sgv=pick([0.8,0.8,0.72]), m=l*sgv;
  return [`${f(l)} litres of ${sgv===0.8?'JET A-1':'AVGAS'} (SG ${sgv}) are loaded. What is the fuel mass?`,`${f(m)} kg`,[`${f(l/sgv)} kg`,`${f(l)} kg`,`${f(m*2.2)} kg`],`Mass = volume × SG = ${f(l)} × ${sgv} = ${f(m)} kg.`]; });
add(/How many litres is \d+ kg|You need \d+ kg of AVGAS/i,()=>{ const sgv=pick([0.8,0.72]), l=pick([100,150,200,250,500]), m=l*sgv;
  return [`You need ${f(m)} kg of ${sgv===0.8?'JET A-1':'AVGAS'} (${sgv} kg/l). How many litres is this?`,`${f(l)} l`,[`${f(m*sgv)} l`,`${f(m)} l`,`${f(l*2)} l`],`Volume = mass / SG = ${f(m)} / ${sgv} = ${f(l)} l.`]; });
add(/Two items: \d+ kg at arm|Two items of [\d ]+ kg each are loaded at arms/i,()=>{ const m1=pick([100,200,300,400]), a1=pick([1,2,3]), m2=pick([100,200]), a2=pick([4,5,6,7]), cg=(m1*a1+m2*a2)/(m1+m2);
  return [`Two items: ${m1} kg at arm ${a1} m and ${m2} kg at arm ${a2} m. What is their CG?`,`${f(Math.round(cg*100)/100)} m`,[`${f((a1+a2)/2)} m`,`${f(Math.round((cg+0.5)*100)/100)} m`,`${f(Math.round((cg-0.6)*100)/100)} m`].filter(v=>v!==`${f(Math.round(cg*100)/100)} m`),`CG = Σ moments / Σ mass = (${m1*a1} + ${m2*a2}) / ${m1+m2} = ${f(Math.round(cg*100)/100)} m.`]; });
add(/item is moved \d+ m aft\. By how much does the CG move|kg item is moved/i,()=>{ const M=pick([1000,2000,4000,5000]), m=pick([20,50,100,200]), d=pick([1,2,4,5]), dcg=m*d/M;
  return [`In an aircraft of ${f(M)} kg, a ${m} kg item is moved ${d} m aft. By how much does the CG move?`,`${f(dcg)} m aft`,[`${f(dcg)} m forward`,`${f(m*d)} m aft`,`${f(dcg*10)} m aft`],`ΔCG = m × d / M = ${m} × ${d} / ${f(M)} = ${f(dcg)} m aft.`]; });
add(/LEMAC is .* MAC is .* CG is .* % ?MAC|CG in % ?MAC/i,()=>{ const le=pick([10,12,15,18,20]), mac=pick([2,4,5]), p=pick([10,20,25,30,40,50]), cg=le+mac*p/100;
  return [`LEMAC is ${le} m aft of the datum, the MAC is ${mac} m and the CG is ${f(cg)} m aft of the datum. Where is the CG in % MAC?`,`${p} %`,[`${f((cg/mac)*100/10)} %`,`${p+10} %`,`${f(Math.round((cg-le)*10))} %`].filter(v=>v!==`${p} %`),`% MAC = (CG − LEMAC) / MAC × 100 = (${f(cg)} − ${le}) / ${mac} × 100 = ${p} %.`]; });
add(/trip fuel is [\d ]+ kg\. How much is the contingency fuel at 5 ?%/i,()=>{ const t=rnd(2,20)*1000;
  return [`The trip fuel is ${f(t)} kg. How much is the contingency fuel at 5 %?`,`${f(t*0.05)} kg`,[`${f(t*0.5)} kg`,`${f(t*0.1)} kg`,`${f(t*0.005)} kg`],`Contingency = 5 % of trip = ${f(t)} × 0.05 = ${f(t*0.05)} kg.`]; });
add(/Usable fuel is \d+ litres and the fuel flow|Fuel on board [\d ]+ kg, fuel flow/i,()=>{ const ff=pick([20,25,30,40,50]), h=pick([2,3,4,5]), fuel=ff*h;
  return [`Usable fuel is ${fuel} litres and the fuel flow ${ff} litres per hour. What is the endurance?`,`${h} h`,[`${h*2} h`,`${h+1} h`,`${h-1} h`],`Endurance = fuel / fuel flow = ${fuel} / ${ff} = ${h} h.`]; });
add(/Distance [\d ]+ ?NM.*(ground ?speed|groundspeed).*(PET|point of equal time)|distance to the point of equal time|How far is the PET/i,()=>{ const [o,h]=pick([[400,500],[300,500],[200,300],[150,250],[180,220],[300,300]]), D=(o+h)*pick([1,2,3]), pet=D*h/(o+h);
  return [`Distance ${f(D)} NM, ground speed out (continuing) ${o} kt, ground speed home (returning) ${h} kt. What is the distance to the PET?`,`${f(Math.round(pet))} NM`,[`${f(Math.round(D*o/(o+h)))} NM`,`${f(D/2)} NM`,`${f(Math.round(pet*1.1))} NM`].filter(v=>v!==`${f(Math.round(pet))} NM`),`PET = D × H / (O + H) = ${f(D)} × ${h} / ${o+h} = ${f(Math.round(pet))} NM (moves into the wind).`]; });

// ── Flugleistung / Aerodynamik ──
add(/stall(s)? (speed )?.*(level turn with|bank) (30|45|60)° of bank|stalls at \d+ kt in level flight/i,()=>{ const vs=pick([50,60,80,100,120]), [b,k]=pick([[30,1.07],[45,1.19],[60,1.41]]), v=Math.round(vs*k);
  return [`An aircraft stalls at ${vs} kt in level flight. At what speed will it stall in a level turn with ${b}° of bank?`,`${v} kt`,[`${Math.round(vs*k*k)} kt`,`${vs} kt`,`${Math.round(vs*(1+b/100))} kt`].filter(x=>x!==`${v} kt`),`VS in a turn = VS × √n; n = 1/cos ${b}° = ${({30:1.15,45:1.41,60:2})[b]}; √n ≈ ${k} → ${v} kt.`]; });
add(/load factor in a (level )?\d+° (bank|banked)/i,()=>{ const [b,n]=pick([[30,1.15],[45,1.41],[60,2],[75.5,4]]);
  return [`What is the load factor in a level ${b}° banked turn?`,`${n}`,[`${({30:1.07,45:1.19,60:1.41,75.5:2})[b]}`,`${f(b/30)}`,`1`],`n = 1 / cos φ = 1 / cos ${b}° = ${n}.`]; });
add(/bank angle .*rate-1 turn at \d+ kt|bank angle gives approximately a rate-1/i,()=>{ const tas=pick([80,90,100,110,120,130,150,180]), b=tas/10+7;
  return [`What is the approximate bank angle for a rate-1 turn at ${tas} kt TAS?`,`About ${b}°`,[`About ${tas/10}°`,`About ${b+10}°`,`About ${Math.round(tas/5)}°`].filter(v=>v!==`About ${b}°`),`Rule of thumb: bank ≈ TAS/10 + 7 = ${tas/10} + 7 = ${b}°.`]; });
add(/L\/D (ratio )?(of |= )?\d+ glides from [\d ]+ ft (above the terrain )?(in )?still air|glide ratio of 1:\d+/i,()=>{ const ld=pick([8,10,12,15,20]), h=pick([3000,6000,9000,12000]), d=ld*h/6000;
  return [`An aircraft with a lift/drag ratio of ${ld} glides from ${f(h)} ft above the terrain in still air. What is the approximate glide distance?`,`About ${f(d)} NM`,[`About ${f(ld*h/1000)} NM`,`About ${f(d/2)} NM`,`About ${f(h/ld/100)} NM`].filter(v=>v!==`About ${f(d)} NM`),`Distance = L/D × height = ${ld} × ${f(h)} ft = ${f(ld*h)} ft ≈ ${f(d)} NM (≈ 6 000 ft per NM).`]; });
add(/rate of climb is \d+ ft\/min at a TAS of \d+ kt/i,()=>{ const tas=pick([80,100,120,140,150,200]), g=pick([3,4,5,6,8,10]), roc=tas*g;
  return [`The rate of climb is ${f(roc)} ft/min at a TAS of ${tas} kt. What is the approximate climb gradient?`,`${g} %`,[`${g*2} %`,`${f(roc/1000)} %`,`${g+2} %`],`Gradient (%) ≈ ROC (ft/min) / TAS (kt) = ${f(roc)} / ${tas} = ${g} % (still air).`]; });
add(/1 g stall speed of \d+ kt and a limit load factor|VS1 is \d+ kt and the limit load factor/i,()=>{ const [n,k]=pick([[2.5,1.58],[4,2],[2.25,1.5],[3.8,1.95],[4.4,2.1]]), vs=pick([50,60,80,100]), va=Math.round(vs*k);
  return [`An aircraft has a 1 g stall speed of ${vs} kt and a limit load factor of ${n}. What is VA?`,`${va} kt`,[`${Math.round(vs*n)} kt`,`${vs} kt`,`${Math.round(vs*k*k*0.8)} kt`].filter(x=>x!==`${va} kt`),`VA = VS × √n = ${vs} × √${n} ≈ ${vs} × ${k} = ${va} kt.`]; });
add(/VA is \d+ kt at maximum mass\. The mass is now/i,()=>{ const va=pick([100,120,150,200]), [p,k]=pick([[81,0.9],[64,0.8],[49,0.7],[36,0.6]]);
  return [`VA is ${va} kt at maximum mass. The mass is now ${p} % of the maximum. What is VA?`,`${Math.round(va*k)} kt`,[`${Math.round(va*p/100)} kt`,`${va} kt`,`${Math.round(va/k)} kt`],`VA ∝ √mass: √${p/100} = ${k} → ${va} × ${k} = ${Math.round(va*k)} kt.`]; });

// ── Zeit ──
add(/departs .* at \d\d:\d\d .*UTC[+−-]\d.*flight time is \d+ h|lands in London/i,()=>{ const z1=pick([1,2,0,3]), z2=pick([-5,-4,0,1,8,9]), dep=rnd(6,20)*60, ft=rnd(1,10)*60, arr=dep-z1*60+ft+z2*60;
  return [`An aircraft departs at ${hm(dep)} local time (UTC${z1>=0?'+':'−'}${Math.abs(z1)}). The flight time is ${ft/60} h. What is the local arrival time at the destination (UTC${z2>=0?'+':'−'}${Math.abs(z2)})?`,hm(arr),[hm(dep+ft),hm(arr+120),hm(dep-z1*60+ft)],`Departure in UTC: ${hm(dep)} − (${z1}) h = ${hm(dep-z1*60)}; + ${ft/60} h = ${hm(dep-z1*60+ft)} UTC; local destination = UTC ${z2>=0?'+':'−'} ${Math.abs(z2)} h = ${hm(arr)}.`]; });


// DG apparent wander: Earth rate + transport wander
add(/directional gyro is set to \d+°.*flies for \d+ minutes on a true track/i,()=>{
  const lat=pick([30,45]), sn=lat===30?0.5:0.71, tn=lat===30?0.58:1, gs=pick([360,480,600]), min=pick([30,60,90,120]), west=Math.random()<0.5, trk=west?270:90;
  const er=-15*sn, tw=(west?1:-1)*gs/60*tn, tot=(er+tw)*min/60, r=x=>Math.round(x*2)/2;
  const fl=x=>{ const v=((r(trk+x)%360)+360)%360||360, i=Math.floor(v); return String(i).padStart(3,'0')+(v-i?'.5':'')+'°'; };
  return [`A directional gyro is set to ${String(trk).padStart(3,'0')}°. The aircraft then flies for ${min} minutes on a true track of ${String(trk).padStart(3,'0')}° along the parallel of ${lat}°N at a groundspeed of ${gs} kt. Ignoring real wander, what does the gyro read at the end of the flight? (sin ${lat}° ≈ ${sn}, tan ${lat}° ≈ ${tn})`,
    fl(tot),[fl(-tot),fl(er*min/60),fl((er-tw)*min/60)],
    `Earth rate (NH) = −15 × ${sn} = ${f(Math.round(er*100)/100)}°/h. Transport wander = ${gs}/60 × ${tn} = ${f(Math.round(Math.abs(tw)*100)/100)}°/h, ${west?'westbound → +':'eastbound → −'}. Total ${f(Math.round((er+tw)*100)/100)}°/h × ${min}/60 h ≈ ${f(r(tot))}° → ${fl(tot)}.`]; });

add(/apparent topple rate of a gyro with a horizontal spin axis at latitude/i,()=>{ const [lat,cs]=pick([[0,1],[30,0.87],[60,0.5],[90,0]]), ok=({0:'15',30:'13',60:'7.5',90:'0'})[lat]+'°/h';
  const pool=['0°/h','7.5°/h','13°/h','15°/h','30°/h'].filter(v=>v!==ok);
  const w=[pool.find(v=>v===({0:'0°/h',30:'7.5°/h',60:'13°/h',90:'15°/h'})[lat]),...pool].filter((v,i,a)=>v&&a.indexOf(v)===i).slice(0,3);
  return [`What is the apparent topple rate of a gyro with a horizontal spin axis at latitude ${lat}°?`,ok,w,
    `Apparent topple = 15 × cos ${lat}° = 15 × ${cs} = ${ok} (drift would be 15 × sin lat).`]; });

const keyOf=c=>String(c[1]);
window.cardVariant=function(c){
  if(!c||!c[3]||c[5]) return null;                 // nur Multiple-Choice ohne eigene Frage-Grafik
  const g=G.find(x=>x.re.test(keyOf(c))); if(!g) return null;
  for(let t=0;t<6;t++){
    let r; try{ r=g.g(); }catch(e){ return null; }
    const [q,ok,wr,ex]=r; const w=[...new Set(wr.filter(x=>x&&x!==ok))];
    if(w.length<3){ while(w.length<3){ const x=ok.replace(/[\d.]+/,m=>String(Math.round(+m*(1.2+0.3*w.length)))); if(x===ok||w.includes(x)) break; w.push(x); } }
    if(w.length<3) continue;
    return [c[0],q,ex,[ok,...w.slice(0,3)],0,'',c[6]||'',1];   // [7]=1 → Variante
  }
  return null;
};
window.CARDGEN_COUNT=G.length;
})();
