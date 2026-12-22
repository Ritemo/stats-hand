/* Stats Hand : Réglages, outils, données, graphiques, navigation, gabarits.
   Code commun aux deux applis (garçons et filles) : modifier dans stats-hand seulement. */
/* ============ CONFIGURATION ============ */
/* ============ RÉGLAGES : fichier config.js, propre à chaque appli (garçons / filles) ============
   index.html et sw.js sont identiques dans les deux dépôts ; seul config.js change. */
const APP = self.APP || {};
// Couleurs propres à chaque appli (config.js) : en-tête et accent décoratif. L'orange reste réservé à Rioz et à la sélection.
(()=>{ const r=document.documentElement.style; r.setProperty("--head",APP.entete||"#1C1C1C"); r.setProperty("--team",APP.accent||"#FF6D00");
  const t=document.querySelector('meta[name="theme-color"]'); if(t&&APP.entete) t.content=APP.entete; })();
document.title = APP.titre || "Stats Hand";
const G_ = (m, f) => APP.feminin ? f : m;     // accords : G_("Joueurs","Joueuses")
const BASE = APP.sheet;
const GID = APP.gid;
const MY_TEAM = "Pays Riolais HB";          // équipe mise en avant (orange) dans les classements
const NTFY_TOPIC_TOUS = APP.ntfyTous;   // abonnement « tous les résultats » (« ntfy_topic_tous » du robot)
const NTFY_TOPIC = APP.ntfy;           // abonnement ntfy des notifications du robot (même nom que « ntfy_topic » dans la configuration du robot)
const PLACEHOLDER = "non detaille";          // ligne du score J1, exclue des stats individuelles
const LOGO_DIR = "logos/";                   // logos : logos/<nom-du-club>.png (voir LISTE-LOGOS.txt)

/* ============ OUTILS ============ */
const norm = s => (s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const slug = s => norm(s).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const toNum = v => { if(v==null) return 0; const n=parseFloat(String(v).replace(/[%\s\u00a0\u202f]/g,"").replace(",",".")); return isNaN(n)?0:n; };
const pct = (a,b) => b>0 ? a/b : null;
const fmtPct = p => p==null ? "-" : (Math.round(p*1000)/10).toString().replace(".",",")+" %";
const fmt1 = x => (Math.round(x*10)/10).toString().replace(".",",");
const ordM = n => n===1?'1<sup>er</sup>':n+'<sup>e</sup>';
const ordF = n => n===1?'1<sup>re</sup>':n+'<sup>e</sup>';
const esc = s => String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
try{ ["deb-vus","une-vus","swipe-h"].forEach(k=>localStorage.removeItem(k)); }catch(e){}   // anciennes clés communes aux deux applis
const store = { get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}, set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}} };

function parseCSV(text){
  const rows=[];let row=[],f="",q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){f+='"';i++} else q=false } else f+=c }
    else if(c==='"') q=true; else if(c===','){row.push(f);f=""}
    else if(c==='\n'){row.push(f);rows.push(row);row=[];f=""} else if(c!=='\r') f+=c;
  }
  if(f!==""||row.length){row.push(f);rows.push(row)}
  return rows;
}
function table(rows){
  const h=rows.findIndex(r=>norm(r[0])==="club"); if(h<0) return [];
  const head=rows[h].map(norm);
  return rows.slice(h+1).map(r=>{const o={};head.forEach((k,i)=>o[k]=(r[i]||"").trim());return o});
}
const col=(o,...keys)=>{for(const k of keys){const f=Object.keys(o).find(x=>x.startsWith(k)); if(f) return o[f];} return "";};
function splitName(full){
  const parts=full.trim().split(/\s+/),last=[],first=[];
  parts.forEach(p=>{(p===p.toUpperCase()&&/[A-Z]/.test(p)&&first.length===0?last:first).push(p)});
  return {first:first.map(w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join(" "),last:last.join(" ")||full};
}
const nameHTML=n=>{const s=splitName(n);return `${esc(s.first)} <span class="ln">${esc(s.last)}</span>`;};
const SHORT=APP.nomsCourts||{};   // noms courts particuliers (config.js)
const proseName=n=>/v[ée]sulien/i.test(n)?"Vesoul":/^BEEX/i.test(n)?"Montbéliard":shortClub(n).replace(/^Ent\.\s*/,"").replace(/^ASCAP\s+/,"").replace(/^Maiche$/,"Maîche").trim();   // nom employé dans les débriefs et articles
const shortClub=n=>SHORT[n]||n.replace(/\s*\([A-Z]\)\s*$/,"").replace(/\s+Haute-Sa[oô]ne$/i,"").replace(/^(HBC|HB|CA|CS|JA)\s+/,"").replace(/\s+HB$/,"").replace(/^des\s+/,"");
const mono=n=>{const w=n.replace(/\(.*?\)/g,"").split(/[\s-]+/).filter(x=>x&&!/^(de|des|du)$/i.test(x));return w.map(x=>x[0]).join("").toUpperCase().slice(0,4);};
function logoHTML(club,size){
  return `<span class="logo l${size}"><img src="${LOGO_DIR}${slug(club)}.png" alt="" loading="lazy" onerror="this.outerHTML='<span class=&quot;mono&quot;>${esc(mono(club))}</span>'"></span>`;
}
function ranked(arr,keyFn){let prev=null,r=0;return arr.map((x,i)=>{const k=keyFn(x);if(k!==prev){r=i+1;prev=k}return{...x,rank:r}});}
const scorerSort=(a,b)=>b.buts-a.buts||(pct(b.buts,b.tirs)||0)-(pct(a.buts,a.tirs)||0);

/* ============ DONNÉES ============ */
let D=null, loading=true;
async function fetchCSV(gid){
  const r=await fetch(`${BASE}&gid=${gid}&single=true&t=${Date.now()}`,{cache:"no-store"});
  if(!r.ok) throw new Error("HTTP "+r.status);
  return parseCSV(await r.text());
}
function build(raw){
  const players=table(raw.joueurs).map(o=>({club:o["club"],name:col(o,"joueur"),buts:toNum(col(o,"total buts")),tirs:toNum(col(o,"total tirs")),excl:toNum(col(o,"total excl"))}))
    .filter(p=>p.club&&p.name&&p.name!=="0"&&norm(p.name)!==PLACEHOLDER);
  const keepers=table(raw.gardiens).map(o=>({club:o["club"],name:col(o,"gardien"),arrets:toNum(col(o,"total arrets")),matchs:toNum(col(o,"nb matchs"))}))
    .filter(g=>g.club&&g.name&&g.name!=="0"&&norm(g.name)!==PLACEHOLDER);   // ligne « Non détaillé » : arrêts d'équipe d'une journée sans détail
  const clubs=table(raw.clubs).filter(o=>o["club"]&&col(o,"buts marques")!=="").map(o=>{
    const name=o["club"],ps=players.filter(p=>p.club===name);
    const b=ps.reduce((s,p)=>s+p.buts,0),t=ps.reduce((s,p)=>s+p.tirs,0);
    const arr=toNum(col(o,"arrets")),enc=toNum(col(o,"buts encaisses"));
    const rawPT=col(o,"% tir"); let pt=pct(b,t);
    if(rawPT!==""){ pt=toNum(rawPT); if(pt>1) pt=pt/100; }   // % tir corrigé du Comparatif (matchs à stats incomplètes exclus)
    const rawPA=col(o,"% arret"); let pa=null;
    if(rawPA!==""){ pa=toNum(rawPA); if(pa>1) pa=pa/100; }   // % corrigé du Comparatif (journées avec arrêts saisis)
    return {name,marques:toNum(col(o,"buts marques")),encaisses:enc,arrets:arr,pctArret:pa,pctTir:pt,excl:toNum(col(o,"exclusions"))};
  });
  // Classement : colonnes Classement, J, V, N, D, BP, BC, Pts, Diff ajoutées au Comparatif Clubs
  const standings=table(raw.clubs).filter(o=>o["club"]&&o["pts"]!==undefined&&o["pts"]!=="").map(o=>({
    club:o["club"],rank:toNum(o["classement"]),pts:toNum(o["pts"]),j:toNum(o["j"]),v:toNum(o["v"]),n:toNum(o["n"]),d:toNum(o["d"]),bp:toNum(o["bp"]),bc:toNum(o["bc"]),diff:toNum(o["diff"])
  })).sort((a,b)=>a.rank-b.rank);
  const evo=buildEvo(raw);
  // matchs joués par joueur (journées renseignées dans _Data_Joueurs_J)
  players.forEach(p=>{const d=evo&&evo.pj[p.club+"|"+p.name]; p.m=d?d.b.filter((v,i)=>v!=null||d.t[i]!=null).length:0;});
  const cal=buildCal(raw,clubs.map(c=>c.name),evo);
  const hasM=buildMatchs(raw,clubs.map(c=>c.name),cal,evo);
  const nn=s=>norm(s).replace(/\([^)]*\)/g,"").replace(/[^a-z]/g,"");
  players.forEach(p=>{p.b7=0;p.red=0;p.ta=0;p.sh=false;}); clubs.forEach(c=>{c.red=0;c.num=numStats(cal,c.name);});
  cal.forEach(m=>{ if(m.info) (m.info.sh||[]).forEach(x=>{const p=players.find(q=>q.club===x.club&&nn(q.name)===nn(x.nom)); if(p){p.ta+=x.a;p.sh=true;}}); });
  cal.forEach(m=>{ if(!m.info) return;
    (m.info.m7||[]).forEach(x=>{const p=players.find(q=>q.club===x.club&&nn(q.name)===nn(x.nom)); if(p) p.b7+=x.n;});
    (m.info.red||[]).forEach(x=>{const p=players.find(q=>q.club===x.club&&nn(q.name)===nn(x.nom)); if(p) p.red++; const c=clubs.find(c=>c.name===x.club); if(c) c.red++;}); });
  return {players,keepers,clubs,standings,evo,cal,hasM};
}
/* ---------- Évolution par journée ---------- */
function rowsWithHeader(rows,first){
  const h=(rows||[]).findIndex(r=>norm(r[0])===first); if(h<0) return [];
  const head=rows[h].map(norm);
  return rows.slice(h+1).map(r=>{const o={};head.forEach((k,i)=>o[k]=(r[i]||"").trim());return o});
}
function buildEvo(raw){
  if(!raw.journees) return null;
  const games=rowsWithHeader(raw.journees,"club").filter(o=>o["club"]&&toNum(o["joue"])===1&&o["bc"]!=="").map(o=>({
    club:o["club"],j:toNum(o["j"]),adv:o["adversaire"]||"",bp:toNum(o["bp"]),bc:toNum(o["bc"]),
    tirs:(t=>t>toNum(o["bp"])?t:null)(toNum(o["tirs"])),   // tirs <= buts : stats incomplètes, match ignoré pour le % tir
    arrets:o["arrets"]===""?null:toNum(o["arrets"]),excl:toNum(o["excl"])}));
  if(!games.length) return null;
  // adversaire déduit du score si l'en-tête ne le donne pas
  games.forEach(g=>{ if(!g.adv){ const o=games.find(x=>x.j===g.j&&x.club!==g.club&&x.bp===g.bc&&x.bc===g.bp); if(o) g.adv=o.club; } });
  const maxJ=Math.max(...games.map(g=>g.j));
  const clubs=[...new Set(games.map(g=>g.club))];
  const rankHist={}; clubs.forEach(c=>rankHist[c]=[]);
  for(let j=1;j<=maxJ;j++){
    const tab=clubs.map(c=>{const gs=games.filter(g=>g.club===c&&g.j<=j);
      const pts=gs.reduce((s,g)=>s+(g.bp>g.bc?3:g.bp===g.bc?2:1),0), bp=gs.reduce((s,g)=>s+g.bp,0), bc=gs.reduce((s,g)=>s+g.bc,0);
      return {c,pts,diff:bp-bc,bp};}).sort((a,b)=>b.pts-a.pts||b.diff-a.diff||b.bp-a.bp);
    tab.forEach((x,i)=>rankHist[x.c][j-1]=i+1);
  }
  const pj={};
  if(raw.joueursJ){
    rowsWithHeader(raw.joueursJ,"club").forEach(o=>{ if(!o["joueur"]||o["joueur"]==="0") return;
      const b=[],t=[]; for(let j=1;j<=22;j++){ b.push(o["b"+j]===""?null:toNum(o["b"+j])); t.push(o["t"+j]===""?null:toNum(o["t"+j])); }
      pj[o["club"]+"|"+o["joueur"]]={b,t}; });
  }
  return {games,maxJ,rankHist,nClubs:clubs.length,pj};
}
const resOf=g=>g.bp>g.bc?"V":g.bp===g.bc?"N":"D";
/* ---------- Graphiques SVG ---------- */
const W=340,H=150,PL=26,PR=8,PT=14,PB=20;
function xPos(i,n){return PL+(n<=1?(W-PL-PR)/2:i*(W-PL-PR)/(n-1));}
function lineChart(labels,series,{min,max,invert=false,fmt=v=>v,ticks=[]}){
  const n=labels.length, y=v=>{const t=(v-min)/((max-min)||1);return PT+(invert?t:1-t)*(H-PT-PB);};
  let g=ticks.map(t=>`<line class="ax" x1="${PL}" x2="${W-PR}" y1="${y(t)}" y2="${y(t)}"/><text x="${PL-5}" y="${y(t)+3}" text-anchor="end">${fmt(t)}</text>`).join("");
  g+=labels.map((l,i)=>`<text x="${xPos(i,n)}" y="${H-5}" text-anchor="middle">${l}</text>`).join("");
  series.forEach(se=>{
    let d="",pen=false;
    se.vals.forEach((v,i)=>{ if(v==null){pen=false;return;} d+=(pen?"L":"M")+xPos(i,n).toFixed(1)+","+y(v).toFixed(1); pen=true; });
    g+=`<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    se.vals.forEach((v,i)=>{ if(v!=null) g+=`<circle cx="${xPos(i,n)}" cy="${y(v)}" r="3.5" fill="${se.color}"/>${se.labels?`<text class="lbl" x="${xPos(i,n)}" y="${y(v)-7}" text-anchor="middle">${fmt(v)}</text>`:""}`; });
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Graphique de la saison, journée par journée">${g}</svg>`;
}
function barChart(labels,series,{max}){
  const n=labels.length, slot=(W-PL-PR)/n, bw=Math.min(16,slot/(series.length+0.8)), y=v=>PT+(1-v/(max||1))*(H-PT-PB);
  let g=`<line class="ax" x1="${PL}" x2="${W-PR}" y1="${y(0)}" y2="${y(0)}"/>`;
  labels.forEach((l,i)=>{
    const cx=PL+slot*(i+.5); g+=`<text x="${cx}" y="${H-5}" text-anchor="middle">${l}</text>`;
    series.forEach((se,k)=>{ const v=se.vals[i]; const x=cx-(series.length*bw)/2+k*bw;
      if(v==null){ g+=`<text x="${x+bw/2}" y="${y(0)-4}" text-anchor="middle">·</text>`; return; }
      g+=`<rect x="${x+1}" y="${y(v)}" width="${bw-2}" height="${Math.max(0,y(0)-y(v))}" rx="2" fill="${se.color}"/><text class="lbl" x="${x+bw/2}" y="${y(v)-3}" text-anchor="middle">${v}</text>`; });
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Graphique de la saison, journée par journée">${g}</svg>`;
}
const legend=items=>`<div class="legend">${items.map(([c,l])=>`<span><i style="background:${c}"></i>${l}</span>`).join("")}</div>`;
function evoClubHTML(c,part){
  const E=D.evo; if(!E) return "";
  const gs=E.games.filter(g=>g.club===c.name).sort((a,b)=>a.j-b.j); if(!gs.length) return "";
  const O="#FF6D00", K="var(--ink)";
  const labels=Array.from({length:E.maxJ},(_,i)=>"J"+(i+1));
  const byJ=j=>gs.find(g=>g.j===j);
  const ranks=E.rankHist[c.name]||[];
  const last5=gs.slice(-5);
  const sk=streak(c.name);
  const forme=`<div class="formline"><div class="form" aria-label="Forme">${last5.map(g=>`<span class="${resOf(g)}" title="J${g.j}">${resOf(g)}</span>`).join("")}</div>${sk?`<span class="streak ${sk.k}">${sk.t}</span>`:""}</div>`;
  if(part==="forme") return `<h2>Forme</h2>`+forme;
  let h=`<h2>Évolution</h2>`;
  h+=`<div class="chart"><h3>Classement après chaque journée</h3>${lineChart(labels,[{vals:ranks,color:O,labels:true}],{min:1,max:E.nClubs,invert:true,ticks:[1,Math.ceil(E.nClubs/2),E.nClubs],fmt:v=>v})}</div>`;
  const bps=labels.map((_,i)=>byJ(i+1)?.bp??null), bcs=labels.map((_,i)=>byJ(i+1)?.bc??null);
  h+=`<div class="chart"><h3>Buts par match</h3>${barChart(labels,[{vals:bps,color:O},{vals:bcs,color:K}],{max:Math.max(1,...bps.filter(v=>v!=null),...bcs.filter(v=>v!=null))})}${legend([[O,"Marqués"],[K,"Encaissés"]])}</div>`;
  const pt=labels.map((_,i)=>{const g=byJ(i+1);return g&&g.tirs?g.bp/g.tirs:null;});
  const pa=labels.map((_,i)=>{const g=byJ(i+1);return g&&g.arrets!=null&&(g.arrets+g.bc)>0?g.arrets/(g.arrets+g.bc):null;});
  if(pt.some(v=>v!=null)||pa.some(v=>v!=null))
    h+=`<div class="chart"><h3>% tir et % arrêt par match</h3>${lineChart(labels,[{vals:pt,color:O},{vals:pa,color:K}],{min:0,max:1,ticks:[0,.5,1],fmt:v=>Math.round(v*100)+"%"})}${legend([[O,"% tir"],[K,"% arrêt"]])}</div>`;
  if(!D.cal.length) h+=`<div class="list matches">${[...gs].reverse().map(g=>`<div class="row"><span class="res ${resOf(g)}">${resOf(g)}</span>
    <span class="who"><span class="n">${g.adv?esc(g.adv):"Adversaire"}</span><span class="c">Journée ${g.j}${g.tirs?`, ${fmtPct(g.bp/g.tirs)} au tir`:""}</span></span>
    <span class="val"><span class="num">${g.bp}-${g.bc}</span></span></div>`).join("")}</div>`;
  return h;
}
function evoPlayerHTML(p){
  const E=D.evo; if(!E) return "";
  const d=E.pj[p.club+"|"+p.name]; if(!d) return "";
  const labels=Array.from({length:E.maxJ},(_,i)=>"J"+(i+1)), b=d.b.slice(0,E.maxJ);
  if(!b.some(v=>v!=null)) return "";
  const played=b.map((v,i)=>v!=null?{v,j:i+1}:null).filter(Boolean), best=played.reduce((a,x)=>x.v>a.v?x:a,played[0]);
  return `<div class="chart" style="margin-top:14px"><h3>Buts par journée</h3>${barChart(labels,[{vals:b,color:"#FF6D00"}],{max:Math.max(1,...played.map(x=>x.v))})}
    <div class="legend"><span>Meilleur match : ${best.v} but${best.v>1?"s":""} (J${best.j})</span><span>· = pas de donnée</span></div></div>`;
}
async function load(spin){
  setSpin(spin);
  try{
    const opt=g=>g?fetchCSV(g).catch(()=>null):Promise.resolve(null);
    const [joueurs,gardiens,clubs,journees,joueursJ,calendrier,matchs,coupes]=await Promise.all([fetchCSV(GID.joueurs),fetchCSV(GID.gardiens),fetchCSV(GID.clubs),opt(GID.journees),opt(GID.joueursJ),opt(GID.calendrier),opt(GID.matchs),opt(GID.coupes)]);
    const raw={joueurs,gardiens,clubs,journees,joueursJ,calendrier,matchs,coupes},built=build(raw);
    if(!built.clubs.length) throw new Error("format");
    for(const k in oddsCache) delete oddsCache[k];
    D={...built,coupes:buildCoupes(raw.coupes,built.clubs),at:Date.now(),offline:false}; store.set(APP.cache,{raw,at:D.at});
  }catch(e){
    const c=store.get(APP.cache);
    if(c){ const b=build(c.raw); D={...b,coupes:buildCoupes(c.raw.coupes,b.clubs),at:c.at,offline:true}; } else D=null;
  }
  loading=false; setSpin(false); render();
}
function setSpin(on){document.querySelectorAll("[data-refresh]").forEach(b=>b.classList.toggle("spin",!!on));}

/* ============ NAVIGATION (#/, #/classement, #/buteurs, #/gardiens, #/club/<slug>) ============ */
const ui={notes:"top",septj:"",clubTab:"resume",buteurs:"champ",gardiens:"gardiens",metric:"marques",general:"all",jour:"",calAll:""};
function route(){const h=location.hash.replace(/^#\/?/,"").split("/");return{page:h[0]||"home",arg:decodeURIComponent(h[1]||""),arg2:decodeURIComponent(h[2]||"")};}
let depth=0;
const scrollMem={}, navStack=[], hkey=()=>location.hash.replace(/^#\/?/,"");
function go(path){scrollMem[hkey()]=window.scrollY;navStack.push(hkey());depth++;location.hash="#/"+path;}
window.addEventListener("hashchange",()=>{
  const back=navStack.length&&navStack[navStack.length-1]===hkey(); if(back) navStack.pop();   // retour : on retrouve sa position dans la liste
  closeSheet();ui.calAll="";render();window.scrollTo(0,back?(scrollMem[hkey()]||0):0);});

/* ============ GABARITS ============ */
const IC={
  ticket:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M9 9h6M9 12h6M9 15h3"/></svg>`,
  refresh:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>`,
  back:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>`,
  court:`<svg class="court" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M200 40 A60 60 0 0 0 200 160"/><path d="M200 10 A90 90 0 0 0 200 190" stroke-dasharray="8 7"/><line x1="200" y1="85" x2="200" y2="115" stroke-width="8"/><line x1="132" y1="96" x2="132" y2="104"/></svg>`,
  table:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 20V11M12 20V5M19 20v-6"/></svg>`,
  ball:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3c-2.5 3-2.5 15 0 18M3.5 9h17M3.5 15h17"/></svg>`,
  trophy:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v3M8 20h8M9 17h6"/></svg>`,
  home:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>`,
  teams:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/></svg>`,
  search:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>`,
  pin:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>`,
  cal:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>`,
  news:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M7.5 9h6M7.5 12.5h6M7.5 16h4"/></svg>`,
  bell:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>`,
  goal:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 20V6h18v14"/><path d="M3 10h18M8 6v14M16 6v14" stroke-dasharray="2 2.5"/></svg>`
};
const refreshBtn=`<button class="icon-btn" data-search aria-label="Rechercher">${IC.search}</button><button class="icon-btn" data-refresh aria-label="Actualiser les stats">${IC.refresh}</button>`;
const backBtn=`<button class="icon-btn" data-back aria-label="Retour à l'accueil">${IC.back}</button>`;
function pageHead(title,back=true){return `<header class="top">${IC.court}<div class="bar-top">${back?backBtn:""}<div class="t"><div class="page-title">${esc(title)}</div></div>${refreshBtn}</div></header>`;}
function stamp(){
  const d=new Date(D.at),t=d.toLocaleDateString("fr-FR",{day:"numeric",month:"long"})+" à "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
  return `<p class="stamp">${D.offline?"Hors connexion, stats du ":"Mis à jour le "}${t}</p>`;
}
function seg(key,opts){return `<div class="seg" role="group">${opts.map(([v,l])=>`<button data-seg="${key}" data-v="${v}" aria-pressed="${ui[key]===v}">${l}</button>`).join("")}</div>`;}
function chips(key,opts){return `<div class="chips">${opts.map(([v,l])=>`<button class="chip" data-seg="${key}" data-v="${v}" aria-pressed="${ui[key]===v}">${l}</button>`).join("")}</div>`;}
function playerRow(p,{showClub=true,rank=null,max=1,moy=false,sept=false}={}){
  const avg=p.m?p.buts/p.m:null, v=sept?p.b7:moy?avg||0:p.buts;
  return `<button class="row${showClub&&p.club===MY_TEAM?" mine":""}" data-player="${esc(p.club+"|"+p.name)}">
    ${rank!=null?`<span class="rank ${rank===1?"p1":""}">${rank}</span>`:""}
    <span class="who"><span class="n">${nameHTML(p.name)}</span>
      <span class="c">${showClub?esc(shortClub(p.club))+", ":""}${p.tirs} tirs, ${fmtPct(pct(p.buts,p.tirs))}</span>
      <span class="meter"><i style="width:${Math.round(100*v/max)}%"></i></span></span>
    <span class="val"><span class="num">${sept?p.b7:moy?fmt1(v):p.buts}</span><span class="s">${sept?"sur 7 m":moy?p.buts+" buts":avg!=null?fmt1(avg)+" / match":"buts"}</span></span></button>`;
}
function keeperRow(k,{rank=null,showClub=true,max=1}={}){
  return `<button class="row${showClub&&k.club===MY_TEAM?" mine":""}" data-keeper="${esc(k.club+"|"+k.name)}">${rank!=null?`<span class="rank ${rank===1?"p1":""}">${rank}</span>`:""}
    <span class="who"><span class="n">${nameHTML(k.name)}</span><span class="c">${showClub?esc(shortClub(k.club))+", ":""}${k.matchs} match${k.matchs>1?"s":""}, ${k.matchs?fmt1(k.arrets/k.matchs):0} par match</span>
    <span class="meter"><i style="width:${Math.round(100*k.arrets/max)}%"></i></span></span>
    <span class="val"><span class="num">${k.arrets}</span><span class="s">arrêts</span></span></button>`;
}

