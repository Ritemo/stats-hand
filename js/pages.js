/* Stats Hand : Pages principales : accueil, classements, calendrier, coupes.
   Code commun aux deux applis (garçons et filles) : modifier dans stats-hand seulement. */
/* ============ PAGES ============ */
function pHome(){
  const nc=nextCard(MY_TEAM), ld=lastDayHTML();
  return `<header class="top slim">${IC.court}<div class="bar-top">
      <div class="brand">${logoHTML(MY_TEAM,40)}<span><b>${APP.marque[0]} <em>${APP.marque[1]}</em></b><small>${APP.marque[2]}</small></span></div>${refreshBtn}</div></header>
  <main>
    ${nc}${(()=>{ try{ return saisonCard()+concoursCard(); }catch(e){ return ""; } })()}${(()=>{ try{ return ccUrl()?"":pronoCard(); }catch(e){ return ; } })()}${ld}${(()=>{ try{ return saviezCard(); }catch(e){ return ; } })()}
    ${!nc&&!ld?`<div class="empty">Ajoute l'onglet Calendrier au fichier pour voir le prochain match et les derniers résultats.</div>`:""}
    <button class="more ntfy-b" data-notif>${IC.bell}Être prévenu des résultats</button>
    ${stamp()}
  </main>`;
}
function pEquipes(){
  const clubs=[...D.clubs].sort((a,b)=>(b.name===MY_TEAM)-(a.name===MY_TEAM)||a.name.localeCompare(b.name,"fr"));
  return pageHead("Classement",false)+`<main>${D.standings.length?viewSeg(SEG_CLASS,"equipes"):""}
    <div class="clubs-grid">${clubs.map(c=>{const st=D.standings.find(x=>x.club===c.name);
      return `<button class="club-card${c.name===MY_TEAM?" mine":""}" data-go="club/${slug(c.name)}">${logoHTML(c.name,64)}<span>${esc(shortClub(c.name))}</span>${st?`<span class="sub">${ordM(st.rank)}, ${st.pts} pts</span>`:""}</button>`;}).join("")}</div>
    ${noteTip(`Touchez un club pour voir son classement, son calendrier, ses records et ses ${G_("joueurs","joueuses")}.`)}${stamp()}</main>`;
}
const viewSeg=(opts,cur)=>`<div class="seg" role="group">${opts.map(([p,l])=>`<button data-go="${p}" data-rep aria-pressed="${p===cur}">${l}</button>`).join("")}</div>`;
const SEG_CLASS=[["general","Classement"],["classement","Stats"],["equipes","Équipes"],["arbitres","Arbitres"]], SEG_JOUEURS=[["buteurs",G_("Buteurs","Buteuses")],["gardiens",G_("Gardiens","Gardiennes")],["notes","Notes"]];
const METRICS={
  marques:{l:"Attaque",get:c=>c.marques,desc:true,show:c=>c.marques,sub:c=>`${c.marques} buts marqués`},
  encaisses:{l:"Défense",get:c=>c.encaisses,desc:false,show:c=>c.encaisses,sub:c=>`${c.encaisses} buts encaissés`},
  pctTir:{l:"% tir",get:c=>c.pctTir||0,desc:true,show:c=>fmtPct(c.pctTir),sub:()=>`Hors matchs à stats incomplètes`},
  pctArret:{l:"% arrêt",get:c=>c.pctArret||0,desc:true,show:c=>fmtPct(c.pctArret),sub:c=>`${c.arrets} arrêts, hors journées sans arrêts saisis`},
  arrets:{l:"Total arrêts",get:c=>c.arrets,desc:true,show:c=>c.arrets,sub:c=>`${fmtPct(c.pctArret)} d'arrêts`},
  sup:{l:"Supériorité",get:c=>perP(c.num&&c.num.sup)??-99,desc:true,show:c=>c.num&&c.num.sup.n?sign1(perP(c.num.sup)):"-",sub:c=>c.num&&c.num.sup.n?`${c.num.sup.gf} marqués, ${c.num.sup.ga} encaissés en ${c.num.sup.n} supériorités`:"Pas encore de donnée"},
  inf:{l:"Infériorité",get:c=>perP(c.num&&c.num.inf)??-99,desc:true,show:c=>c.num&&c.num.inf.n?sign1(perP(c.num.inf)):"-",sub:c=>c.num&&c.num.inf.n?`${c.num.inf.gf} marqués, ${c.num.inf.ga} encaissés en ${c.num.inf.n} infériorités`:"Pas encore de donnée"},
  bilan:{l:"Bilan sup./inf.",get:c=>{const b=numBilan(c);return b?b.reel:-99;},desc:true,show:c=>{const b=numBilan(c);return b?sign1(b.reel):"-";},sub:c=>{const b=numBilan(c);return b?`Théorique ${sign1(b.theo)} par match`:"Pas encore de donnée";}},
  excl:{l:"Discipline",get:c=>c.excl+3*(c.red||0),desc:false,show:c=>c.excl,sub:c=>`${c.excl} exclusions 2 min${c.red?`, ${c.red} carton${c.red>1?"s":""} rouge${c.red>1?"s":""}`:""}`}
};
function clubRank(c,key){const m=METRICS[key];return ranked([...D.clubs].sort((a,b)=>m.desc?m.get(b)-m.get(a):m.get(a)-m.get(b)),x=>m.get(x)).find(x=>x.name===c.name).rank;}
function pClassement(){
  const m=METRICS[ui.metric];
  const cs=ranked([...D.clubs].sort((a,b)=>m.desc?m.get(b)-m.get(a):m.get(a)-m.get(b)),c=>m.get(c));
  const max=Math.max(...cs.map(m.get))||1;
  return pageHead("Classement",false)+`<main>${viewSeg(SEG_CLASS,"classement")}${chips("metric",Object.entries(METRICS).map(([k,v])=>[k,v.l]))}
    <div class="list">${cs.map(c=>`<button class="row${c.name===MY_TEAM?" mine":""}" data-go="club/${slug(c.name)}"><span class="rank ${c.rank===1?"p1":""}">${c.rank}</span>
      ${logoHTML(c.name,32)}<span class="who"><span class="n">${esc(c.name)}</span><span class="c">${m.sub(c)}</span>
      <span class="meter"><i style="width:${Math.round(100*m.get(c)/max)}%"></i></span></span>
      <span class="val"><span class="num">${m.show(c)}</span></span></button>`).join("")}</div>
    ${noteTip(`${m.desc?"Du plus haut au plus bas.":"Moins, c'est mieux."} Touchez un club pour voir toutes ses stats.`)}${stamp()}</main>`;
}
const sign=n=>n>0?"+"+n:String(n);
function pGeneral(){
  const venue=D.cal.some(m=>m.res), k=venue?ui.general:"all";
  const st=k==="all"?D.standings:venueTable(k), max=Math.max(1,...st.map(x=>x.pts));
  return pageHead("Classement",false)+`<main>${D.standings.length?viewSeg(SEG_CLASS,"general"):""}${venue?chips("general",[["all","Général"],["dom","Domicile"],["ext","Extérieur"]]):""}<div class="list">${st.map(x=>`<button class="row${x.club===MY_TEAM?" mine":""}" data-go="club/${slug(x.club)}"><span class="rank ${x.rank===1?"p1":""}">${x.rank}</span>
    ${logoHTML(x.club,32)}<span class="who"><span class="n">${esc(x.club)}</span><span class="c">${x.j} J, ${x.v} V, ${x.n} N, ${x.d} D, diff. ${sign(x.diff)}</span>
    <span class="meter"><i style="width:${Math.round(100*x.pts/max)}%"></i></span></span>
    <span class="val"><span class="num">${x.pts}</span><span class="s">pts</span></span></button>`).join("")}</div>
    ${k==="all"&&D.cal.some(m=>m.res)&&D.cal.some(m=>!m.res)?`<button class="more pj-link" data-go="projection">Projection de fin de saison ›</button>`:""}
    ${noteTip(`${k==="dom"?"Uniquement les matchs joués à domicile. ":k==="ext"?"Uniquement les matchs joués à l'extérieur. ":""}Victoire 3 points, nul 2, défaite 1. À égalité de points, départage à la différence de buts puis aux buts marqués.`)}${stamp()}</main>`;
}
function pButeurs(){
  let h=viewSeg(SEG_JOUEURS,"buteurs")+chips("buteurs",[["champ","Total"],["moy","Par match"],...(D.hasM?[["sept","7 m"]]:[]),["club",G_("Meilleur","Meilleure")+" par club"]]);
  if(ui.buteurs==="champ"){
    const top=ranked([...D.players].sort(scorerSort).slice(0,30),p=>p.buts+"|"+(pct(p.buts,p.tirs)||0).toFixed(4));
    h+=`<div class="list">${top.map(p=>playerRow(p,{rank:p.rank,max:top[0]?.buts||1})).join("")}</div>${noteTip(`À buts égaux, le meilleur pourcentage au tir passe devant.`)}`;
  }else if(ui.buteurs==="sept"){
    const top=ranked(D.players.filter(p=>p.b7>0).sort((a,b)=>b.b7-a.b7||b.buts-a.buts).slice(0,30),p=>p.b7);
    h+=top.length?`<div class="list">${top.map(p=>playerRow(p,{rank:p.rank,max:top[0].b7,sept:true})).join("")}</div>${noteTip(`Buts marqués sur jet de 7 m, d'après les feuilles de match (les 7 m manqués n'y figurent pas).`)}`:`<div class="empty">Aucun but sur 7 m relevé pour l'instant.</div>`;
  }else if(ui.buteurs==="moy"){
    const pool=D.players.filter(p=>p.m>=2), avg=p=>p.buts/p.m;
    const top=ranked(pool.sort((a,b)=>avg(b)-avg(a)||b.buts-a.buts).slice(0,30),p=>avg(p).toFixed(4));
    h+=top.length?`<div class="list">${top.map(p=>playerRow(p,{rank:p.rank,max:top[0]?avg(top[0]):1,moy:true})).join("")}</div>${noteTip(`Buts par match joué, ${G_("joueurs","joueuses")} ayant disputé au moins 2 matchs.`)}`:`<div class="empty">Il faut au moins 2 matchs joués pour ce classement.</div>`;
  }else{
    const best=D.clubs.map(c=>D.players.filter(p=>p.club===c.name).sort(scorerSort)[0]).filter(Boolean).sort(scorerSort);
    h+=`<div class="list">${best.map(p=>playerRow(p,{max:best[0]?.buts||1})).join("")}</div>`;
  }
  return pageHead(G_("Joueurs","Joueuses"),false)+`<main>${h}${stamp()}</main>`;
}
function pGardiens(){
  let h=viewSeg(SEG_JOUEURS,"gardiens")+chips("gardiens",[["gardiens","Individuel"],["pct","% arrêt équipe"],["total","Arrêts équipe"]]);
  if(ui.gardiens==="gardiens"){
    const ks=ranked(D.keepers.filter(k=>k.matchs>0).sort((a,b)=>b.arrets-a.arrets||a.matchs-b.matchs).slice(0,20),k=>k.arrets+"|"+k.matchs);
    h+=`<div class="list">${ks.map(k=>keeperRow(k,{rank:k.rank,max:ks[0]?.arrets||1})).join("")}</div>
      ${noteTip(`La feuille de match ne donne pas les buts encaissés par ${G_("gardien","gardienne")} : le pourcentage d'arrêt n'existe qu'au niveau de l'équipe (filtre « % arrêt équipe »).`)}`;
  }else{
    const byPct=ui.gardiens==="pct";
    const cs=ranked([...D.clubs].sort((a,b)=>byPct?((b.pctArret||0)-(a.pctArret||0)||b.arrets-a.arrets):(b.arrets-a.arrets||(b.pctArret||0)-(a.pctArret||0))),c=>byPct?(c.pctArret||0).toFixed(4):c.arrets+"|"+(c.pctArret||0).toFixed(4));
    const max=Math.max(...cs.map(c=>byPct?(c.pctArret||0):c.arrets))||1;
    h+=`<div class="list">${cs.map(c=>{const v=byPct?(c.pctArret||0):c.arrets;return `<button class="row${c.name===MY_TEAM?" mine":""}" data-go="club/${slug(c.name)}"><span class="rank ${c.rank===1?"p1":""}">${c.rank}</span>
      ${logoHTML(c.name,32)}<span class="who"><span class="n">${esc(c.name)}</span><span class="c">${c.arrets} arrêts, ${c.encaisses} buts encaissés</span>
      <span class="meter"><i style="width:${Math.round(100*v/max)}%"></i></span></span>
      <span class="val"><span class="num">${byPct?fmtPct(c.pctArret):c.arrets}</span></span></button>`}).join("")}</div>
      ${noteTip(`% d'arrêt équipe = arrêts ÷ (arrêts + buts encaissés), calculé uniquement sur les journées où les arrêts sont saisis.`)}`;
  }
  return pageHead(G_("Joueurs","Joueuses"),false)+`<main>${h}${stamp()}</main>`;
}
function pClub(s){
  const c=D.clubs.find(x=>slug(x.name)===s); if(!c) return pageHead("Club introuvable")+`<main><div class="empty">Ce club n'existe pas dans le fichier.</div></main>`;
  const ps=D.players.filter(p=>p.club===c.name).sort(scorerSort), ks=D.keepers.filter(k=>k.club===c.name).sort((a,b)=>b.arrets-a.arrets);
  const st=D.standings.find(x=>x.club===c.name), T=ui.clubTab||"resume";
  const r=k=>clubRank(c,k), maxP=Math.max(1,...ps.map(p=>p.buts)), maxK=Math.max(1,...ks.map(k=>k.arrets));
  const rk=(k,l)=>{const v=r(k);return `<div class="rk${v===1?" best":""}"><div class="num">${ordM(v)}</div><div class="l">${l}</div></div>`;};
  return `<header class="top">${IC.court}<div class="bar-top">${backBtn}<div class="t"></div>${refreshBtn}</div>
    <div class="club-head">${logoHTML(c.name,72)}<div><h1>${esc(c.name)}</h1><div class="sub">${esc(APP.championnat)}</div></div></div>
    <div class="board"><div><div class="ttl">Buts marqués</div><div class="num">${c.marques}</div><div class="lbl">${ordF(r("marques"))} attaque de la poule</div></div>
      <div><div class="ttl">Buts encaissés</div><div class="num">${c.encaisses}</div><div class="lbl">${ordF(r("encaisses"))} défense de la poule</div></div></div>
    <div class="minis"><div><b>${fmtPct(c.pctTir)}</b>Réussite au tir</div><div><b>${fmtPct(c.pctArret)}</b>Arrêts équipe</div><div><b>${c.excl}</b>Exclusions 2 min</div></div></header>
  <main>${seg("clubTab",[["resume","Résumé"],["stats","Statistiques"],["effectif","Effectif"]])}
    ${T==="resume"?`${nextCard(c.name)}
    ${st?`<h2>Classement</h2><div class="standing"><div class="pos"><div class="num">${ordM(st.rank)}</div><div class="l">sur ${D.standings.length}</div></div>
      <div class="grid"><div><div class="num">${st.pts}</div><div class="l">Points</div></div><div><div class="num">${sign(st.diff)}</div><div class="l">Goal average</div></div><div><div class="num">${st.j}</div><div class="l">Matchs joués</div></div>
      <div><div class="num">${st.v}</div><div class="l">Victoires</div></div><div><div class="num">${st.n}</div><div class="l">Nuls</div></div><div><div class="num">${st.d}</div><div class="l">Défaites</div></div></div></div>`:""}
    ${evoClubHTML(c,"forme")}
    ${clubCalHTML(c)}
    <h2>Rang par statistique</h2>
    <div class="ranks">${rk("marques","Attaque")}${rk("encaisses","Défense")}${rk("pctTir","% tir")}${rk("pctArret","% arrêt")}${rk("arrets","Total arrêts")}${rk("excl","Discipline")}</div>`:""}
    ${T==="stats"?`${evoClubHTML(c,"courbes")}${recordsHTML(c)}${numHTML(c)}${D.evo?"":`<div class="empty">Les statistiques détaillées apparaîtront après la première journée.</div>`}`:""}
    ${T==="effectif"?`<h2>${G_("Joueurs","Joueuses")}</h2>
    ${ps.length?`<div class="list">${ps.map(p=>playerRow(p,{showClub:false,max:maxP})).join("")}</div>`:`<div class="empty">${G_("Aucun joueur saisi","Aucune joueuse saisie")}.</div>`}
    <h2 style="margin-top:22px">${G_("Gardiens","Gardiennes")}</h2>
    ${ks.length?`<div class="list">${ks.map(k=>keeperRow(k,{showClub:false,max:maxK})).join("")}</div>`:`<div class="empty">${G_("Aucun gardien saisi","Aucune gardienne saisie")}.</div>`}
    ${noteTip(`Une journée sans feuille de match détaillée compte dans les totaux d'équipe, pas dans les stats individuelles.`)}`:""}
    ${stamp()}</main>`;
}
function render(){
  const app=document.getElementById("app");
  if(!D){ document.getElementById("tabbar").innerHTML=""; app.innerHTML=`<header class="top">${IC.court}<div class="bar-top"><div class="t"><div class="page-title">Stats Hand</div></div>${refreshBtn}</div></header>
    <main>${loading?`<div class="empty">Chargement des stats…</div>`:`<div class="error"><b>Impossible de charger les stats</b>Vérifie ta connexion internet, puis appuie sur le bouton d'actualisation.</div>`}</main>`; return; }
  const {page,arg,arg2}=route();
  try{ app.innerHTML=({home:pHome,classement:pClassement,buteurs:pButeurs,gardiens:pGardiens,club:()=>pClub(arg),general:pGeneral,journees:()=>pJournees(arg),duel:()=>pDuel(arg,arg2),equipes:pEquipes,une:()=>pUne(arg),projection:pProjection,notes:pNotes,coupe:()=>pCoupe(arg),concours:pConcours,arbitres:()=>pArbitres(arg)}[page]||pHome)(); }
  catch(err){ console.error(err);      // une page qui plante ne doit pas bloquer l'appli : message clair, les autres onglets restent utilisables
    app.innerHTML=`<header class="top">${IC.court}<div class="bar-top"><div class="t"><div class="page-title">Oups</div></div>${refreshBtn}</div></header><main><div class="error"><b>Cette page n'a pas pu s'afficher</b>Les autres onglets fonctionnent. Envoie une capture de cet écran à la personne qui gère l'appli.<br><small>${esc(String(err&&err.message||err))}</small></div></main>`; }
  const tab={journees:"journees",duel:"journees",general:"general",classement:"general",buteurs:"buteurs",gardiens:"buteurs",notes:"buteurs",equipes:"general",club:"general",une:"une",projection:"general",coupe:"journees",concours:"concours",arbitres:"general"}[page]||"home";
  const tabs=[["home","Accueil",IC.home],...(D.cal.some(m=>m.res)?[["une","À la une",IC.news]]:[]),...(D.cal.length?[["journees","Calendrier",IC.cal]]:[]),[D.standings.length?"general":"classement","Classement",IC.trophy],["buteurs",G_("Joueurs","Joueuses"),IC.ball],...(ccUrl()?[["concours","Pronos",IC.ticket]]:[])];
  const dot=p=>p==="une"&&uneJs().some(uneNew)?'<i class="tb-dot"></i>':"";
  document.getElementById("tabbar").innerHTML=`<div class="in${tabs.length>5?" t6":""}">${tabs.map(([p,l,ic])=>`<button data-go="${p==="home"?"":p}" data-tab ${(p===tab||(tab==="general"&&p==="classement"))?'aria-current="page"':""}>${ic}${dot(p)}<span>${l}</span></button>`).join("")}</div>`;
  app.querySelectorAll(".chips").forEach(cs=>{const c=cs.querySelector('[aria-pressed="true"]'); if(c) cs.scrollLeft=c.offsetLeft-cs.clientWidth/2+c.clientWidth/2;});
  try{ surprises(); }catch(e){}
}

/* ============ CALENDRIER, DUELS, RECORDS ============ */
const DAY=864e5;
function parseDate(s){ s=(s||"").trim(); let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if(m) return new Date(+m[1],m[2]-1,+m[3]);
  m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if(m) return new Date(+m[3],m[2]-1,+m[1]); return null; }
const today0=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime();};
function wkLabel(d){ if(!d) return ""; const s=new Date(d.getTime()+DAY), mo=x=>x.toLocaleDateString("fr-FR",{month:"short"});
  return d.getMonth()===s.getMonth()?`${d.getDate()}-${s.getDate()} ${mo(s)}`:`${d.getDate()} ${mo(d)} - ${s.getDate()} ${mo(s)}`; }
function buildCal(raw,names,evo){
  if(!raw.calendrier) return [];
  const find=n=>names.find(x=>slug(x)===slug(n))||n.trim();
  const cal=rowsWithHeader(raw.calendrier,"j").filter(o=>toNum(o["j"])>0&&o["domicile"]&&o["exterieur"])
    .map(o=>({j:toNum(o["j"]),date:parseDate(col(o,"samedi","week","date")),home:find(o["domicile"]),away:find(o["exterieur"])}));
  const gs=evo?evo.games:[];
  cal.forEach(m=>{ const g=gs.find(x=>x.club===m.home&&x.j===m.j), g2=gs.find(x=>x.club===m.away&&x.j===m.j);
    m.res=g?{h:g.bp,a:g.bc}:g2?{h:g2.bc,a:g2.bp}:null; });
  // lieu du match connu : on complète l'adversaire si besoin
  gs.forEach(g=>{ const m=cal.find(x=>x.j===g.j&&(x.home===g.club||x.away===g.club)); if(m){ g.home=m.home===g.club; if(!g.adv) g.adv=g.home?m.away:m.home; } });
  return cal;
}
function calInfo(){
  const C=D.cal; if(!C.length) return null;
  const Js=[...new Set(C.map(m=>m.j))].sort((a,b)=>a-b), played=j=>C.some(m=>m.j===j&&m.res);
  const last=[...Js].reverse().find(played)||null, t=today0();
  const next=Js.find(j=>j>(last||0)&&(()=>{const d=C.find(m=>m.j===j&&m.date)?.date;return !d||d.getTime()+2*DAY>t;})())||Js.find(j=>j>(last||0))||null;
  return {Js,last,next};
}
function nextMatch(club){
  const t=today0();
  return D.cal.filter(m=>(m.home===club||m.away===club)&&!m.res&&(!m.date||m.date.getTime()+2*DAY>t))
    .sort((a,b)=>((a.date?a.date.getTime():0)-(b.date?b.date.getTime():0))||a.j-b.j)[0]||null;
}
let HOMO=null;   // noms de famille + initiale portés par plusieurs joueurs (ex. Marceau et Mathis Faivre-Rampant)
const homoKey=s=>norm(s.last)+"|"+norm(s.first||"").charAt(0);
function homonymes(){ if(HOMO&&HOMO.d===D) return HOMO.set; const firsts={};
  [...(D?D.players:[]),...(D?D.keepers:[])].forEach(p=>{const s=splitName(p.name),k=homoKey(s); (firsts[k]=firsts[k]||new Set()).add(norm(s.first||""));});
  HOMO={d:D,set:new Set(Object.keys(firsts).filter(k=>firsts[k].size>1))}; return HOMO.set; }
const pName=n=>{const s=splitName(n); if(!s.first) return s.last; return (homonymes().has(homoKey(s))?s.first+" ":s.first[0]+". ")+s.last;};
function scorers(club,j){
  const pj=D.evo?D.evo.pj:{};
  return Object.entries(pj).filter(([k,d])=>k.startsWith(club+"|")&&d.b[j-1]>0).map(([k,d])=>({name:k.slice(club.length+1),b:d.b[j-1],t:d.t[j-1]}))
    .filter(x=>norm(x.name)!==PLACEHOLDER).sort((a,b)=>b.b-a.b);
}
function streak(club){
  const rs=(D.evo?D.evo.games:[]).filter(g=>g.club===club).sort((a,b)=>a.j-b.j).map(resOf); if(!rs.length) return null;
  const run=f=>{let n=0;for(let i=rs.length-1;i>=0&&f(rs[i]);i--)n++;return n;};
  const last=rs[rs.length-1], same=run(r=>r===last), unb=run(r=>r!=="D"), winless=run(r=>r!=="V");
  if(last==="V") return same>1?{t:`${same} victoires de suite`,k:"good"}:{t:"Sur une victoire",k:"good"};
  if(last==="N") return unb>1?{t:`Invaincu depuis ${unb} matchs`,k:"good"}:{t:"Sur un match nul",k:""};
  if(winless>same) return {t:`Sans victoire depuis ${winless} matchs`,k:"bad"};
  return same>1?{t:`${same} défaites de suite`,k:"bad"}:{t:"Sur une défaite",k:"bad"};
}
function venueRec(club,kind){
  const x={j:0,v:0,n:0,d:0,bp:0,bc:0,pts:0};
  D.cal.forEach(m=>{ if(!m.res||(kind==="dom"?m.home:m.away)!==club) return;
    const bp=kind==="dom"?m.res.h:m.res.a, bc=kind==="dom"?m.res.a:m.res.h;
    x.j++;x.bp+=bp;x.bc+=bc; if(bp>bc){x.v++;x.pts+=3}else if(bp===bc){x.n++;x.pts+=2}else{x.d++;x.pts+=1} });
  x.diff=x.bp-x.bc; return x;
}
function venueTable(kind){
  const arr=D.clubs.map(c=>({club:c.name,...venueRec(c.name,kind)})).sort((a,b)=>b.pts-a.pts||b.diff-a.diff||b.bp-a.bp);
  return ranked(arr,x=>x.pts+"|"+x.diff+"|"+x.bp);
}
const recTxt=x=>x.j?`${x.v} V, ${x.n} N, ${x.d} D`:"Aucun match";

/* ---------- Composants ---------- */
function matchRow(m,{scorersLine=false,odds=false,deb=false}={}){
  const r=m.res, hw=r&&r.h>r.a, aw=r&&r.a>r.h, mine=m.home===MY_TEAM||m.away===MY_TEAM;
  let sc="";
  if(r&&scorersLine){ const f=c=>{const s=scorers(c,m.j)[0];return s?`${esc(pName(s.name))} (${s.b})`:"";}; const a=f(m.home),b=f(m.away);
    if(a||b) sc=`<span class="mr-sc"><span>${a}</span><span></span><span>${b}</span></span>`; }
  return `<button class="mrow${mine?" mine":""}" data-go="duel/${m.j}/${slug(m.home)}">
    <span class="mr-l"><span class="mr-n${hw?" w":""}">${esc(shortClub(m.home))}</span>${logoHTML(m.home,32)}</span>
    <span class="mr-s">${r?`${r.h}<i>-</i>${r.a}`:`<small>vs</small>${m.info&&m.info.dt?`<small class="hr">${fmtDay(m.info.dt)}</small>`:""}`}</span>
    <span class="mr-r">${logoHTML(m.away,32)}<span class="mr-n${aw?" w":""}">${esc(shortClub(m.away))}</span></span>${sc}${deb&&r?(()=>{try{const d=debrief(m);return d?`<span class="mr-t">${esc(d.title.replace(/\s*\(\d+-\d+\)$/,""))}</span>`:"";}catch(e){return "";}})():""}${odds?oddsLine(m):""}${r&&isNew(m)?`<span class="nv">Nouveau</span>`:""}</button>`;
}
/* Accueil : notre saison en trois chiffres (rang, écart, chances de titre), chacun mène à l'écran détaillé, puis le dernier article. */
function saisonCard(){
  const E=D.evo; if(!E||!E.maxJ) return "";
  const j=E.maxJ, RH=E.rankHist, rk=c=>RH[c]&&RH[c][j-1], me=rk(MY_TEAM); if(!me) return "";
  const pts=c=>E.games.filter(g=>g.club===c).reduce((s,g)=>s+(g.bp>g.bc?3:g.bp===g.bc?2:1),0), at=r=>Object.keys(RH).find(c=>RH[c][j-1]===r);
  const ref=me===1?at(2):at(1), g=ref?pts(MY_TEAM)-pts(ref):0;
  let pr=null; try{ const P=projection(); pr=P&&P.rest?P.rows.find(r=>r.club===MY_TEAM):null; }catch(e){}
  const Js=uneJs(), a=Js.length?journeeArticle(Math.max(...Js)):null;
  const t=(go,v,l)=>`<button data-go="${go}"><b>${v}</b><small>${l}</small></button>`;
  return `<div class="ss">${t("classement",ordM(me),`${pts(MY_TEAM)} points`)}${ref?t("classement",g>0?"+"+g:g<0?String(g):"=",me===1?`sur ${esc(shortClub(ref))}`:g?"du 1er":"à égalité avec le 1er"):""}${pr?t("projection",pctP(pr.p1),"chances de titre"):""}</div>
    ${a?`<button class="ss-une" data-go="une/${a.j}"><span>À la une</span><b>${esc(a.title)}</b></button>`:""}`;
}
function nextCard(club){
  const m=nextMatch(club); if(!m) return "";
  return `<h2>Prochain match</h2><button class="next" data-go="duel/${m.j}/${slug(m.home)}">
    <span class="nx-top"><span class="nx-when"><b>Journée ${m.j}</b>${m.info&&m.info.dt?`<span>${fmtDT(m.info.dt)}</span>`:m.date?`<span>${wkLabel(m.date)}</span>`:""}</span><span class="tag">${m.home===club?"À domicile":"À l'extérieur"}</span></span>
    <span class="nx-teams"><span class="nx-t">${logoHTML(m.home,64)}<span>${esc(shortClub(m.home))}</span></span><span class="nx-vs">VS</span>
      <span class="nx-t">${logoHTML(m.away,64)}<span>${esc(shortClub(m.away))}</span></span></span>
    ${arbCourt(m)?`<span class="nx-arb">Arbitrage : ${arbCourt(m)}</span>`:""}<span class="nx-go">Voir le face-à-face ›</span></button>${routeHTML(m)||'<div style="height:12px"></div>'}`;
}
function lastDayHTML(){
  const info=calInfo(); if(!info||!info.last) return "";
  const ms=D.cal.filter(m=>m.j===info.last), d=ms.find(m=>m.date)?.date;
  return `<h2>Dernière journée <span class="h2s">J${info.last}${d?", "+wkLabel(d):""}</span></h2>
    <div class="list" style="margin-bottom:22px">${ms.map(m=>matchRow(m)).join("")}</div>`;
}
function clubMatchRow(m,club){
  const home=m.home===club, adv=home?m.away:m.home, r=m.res, g=r?{bp:home?r.h:r.a,bc:home?r.a:r.h}:null;
  return `<button class="row" data-go="duel/${m.j}/${slug(m.home)}">${g?`<span class="res ${resOf(g)}">${resOf(g)}</span>`:`<span class="res U">J${m.j}</span>`}
    ${logoHTML(adv,32)}<span class="who"><span class="n">${esc(adv)}</span><span class="c">J${m.j}, ${home?"domicile":"extérieur"}${m.date?", "+wkLabel(m.date):""}</span></span>
    <span class="val"><span class="num">${g?`${g.bp}-${g.bc}`:""}</span></span></button>`;
}
function clubCalHTML(c){
  const ms=D.cal.filter(m=>m.home===c.name||m.away===c.name).sort((a,b)=>a.j-b.j); if(!ms.length) return "";
  let show=ms;
  if(!ui.calAll){ const done=ms.filter(m=>m.res), todo=ms.filter(m=>!m.res); show=[...done.slice(-3),...todo.slice(0,3)]; }
  return `<h2>Calendrier et résultats</h2><div class="list">${show.map(m=>clubMatchRow(m,c.name)).join("")}</div>
    ${show.length<ms.length||ui.calAll?`<button class="more" data-seg="calAll" data-v="${ui.calAll?"":"1"}">${ui.calAll?"Réduire":`Voir les ${ms.length} journées`}</button>`:""}`;
}
function recordsHTML(c){
  const gs=(D.evo?D.evo.games:[]).filter(g=>g.club===c.name); if(!gs.length) return "";
  const vs=g=>`contre ${esc(shortClub(g.adv||"?"))}, J${g.j}`, best=(arr,f)=>arr.reduce((a,x)=>f(x)>f(a)?x:a,arr[0]);
  const cards=[];
  const w=best(gs,g=>g.bp-g.bc); if(w.bp>w.bc) cards.push(["+"+(w.bp-w.bc),"Plus large victoire",`${w.bp}-${w.bc} ${vs(w)}`]);
  const l=best(gs,g=>g.bc-g.bp); if(l.bp<l.bc) cards.push([String(l.bp-l.bc),"Plus lourde défaite",`${l.bp}-${l.bc} ${vs(l)}`]);
  const mx=best(gs,g=>g.bp); cards.push([mx.bp,"Plus de buts marqués",vs(mx)]);
  const mn=best(gs,g=>-g.bc); cards.push([mn.bc,"Moins de buts encaissés",vs(mn)]);
  const tg=gs.filter(g=>g.tirs); if(tg.length){const b=best(tg,g=>g.bp/g.tirs); cards.push([fmtPct(b.bp/b.tirs),"Meilleur % tir",`${b.bp}/${b.tirs} ${vs(b)}`]);}
  const ag=gs.filter(g=>g.arrets); if(ag.length){const b=best(ag,g=>g.arrets); cards.push([b.arrets,"Plus d'arrêts",vs(b)]);}
  let top=null; Object.entries(D.evo.pj).forEach(([k,d])=>{ if(!k.startsWith(c.name+"|")||norm(k.slice(c.name.length+1))===PLACEHOLDER) return;
    d.b.forEach((v,i)=>{ if(v!=null&&v>0&&(!top||v>top.v)) top={v,j:i+1,name:k.slice(c.name.length+1)}; }); });
  if(top){ const g=gs.find(x=>x.j===top.j); cards.push([top.v+" buts","Meilleur match individuel",`${esc(pName(top.name))}, J${top.j}${g?" contre "+esc(shortClub(g.adv||"?")):""}`]); }
  return `<h2>Records de la saison</h2><div class="stats recs">${cards.map(([v,l,d])=>`<div class="stat"><div class="num">${v}</div><div class="l">${l}</div><div class="d">${d}</div></div>`).join("")}</div>`;
}

/* ---------- Pages Calendrier et Face-à-face ---------- */
function pJournees(arg){
  const info=calInfo();
  if(!info) return pageHead("Calendrier",false)+`<main><div class="empty">Ajoute l'onglet Calendrier au fichier pour voir les journées.</div></main>`;
  const j=+ui.jour||+arg||info.next||info.last||info.Js[0];
  const ms=D.cal.filter(m=>m.j===j), d=ms.find(m=>m.date)?.date, played=ms.filter(m=>m.res).length;
  return pageHead("Calendrier",false)+`<main>
    <div class="chips">${info.Js.map(x=>`<button class="chip" data-seg="jour" data-v="${x}" aria-pressed="${x===j}">J${x}</button>`).join("")}${(D.coupes||[]).length?`<button class="chip cup" data-go="coupe">${IC.trophy}Coupe</button>`:""}</div>
    <h2>Journée ${j}${d?` <span class="h2s">${wkLabel(d)}</span>`:""}</h2>
    <div class="list">${ms.map(m=>matchRow(m,{scorersLine:true,odds:true,deb:true})).join("")}</div>
    ${noteTip(`${played?`Sous chaque score, ${G_("le meilleur buteur","la meilleure buteuse")} de chaque équipe. `:""}Touchez une rencontre pour ouvrir le face-à-face. Les pronostics sont indicatifs.`)}${oddsReport(j)}${stamp()}</main>`;
}
/* ============ COUPES (onglet _Coupes) : à part, hors de toutes les stats du championnat ============
   Le robot y range les matchs de coupe de Rioz. Rien ici n'alimente D.cal, les classements, les notes ou les records. */
const CUP_SIGLES=/^(US|HB|HBC|AS|ASC|ASL|CA|CS|JA|SC|ES|AL|FC|AC|SA|HC|EHB|HBV|AHB|ACHB|ESM|SCHB|ASPTT|FO|USM|CSM)$/;
function cupTeam(n,names){
  if(/riolais/i.test(n)) return MY_TEAM;
  const f=(names||[]).find(x=>norm(x)===norm(n)); if(f) return f;
  return n.toLowerCase().split(/(\s+|-)/).map((w,i)=>{const u=w.toUpperCase(); if(CUP_SIGLES.test(u)) return u; if(i&&/^(de|du|des|la|le|les|et|sur)$/.test(w)) return w;
    return w.replace(/^(l'|d')?(.)/,(m,a,c)=>(a?(i?a:a.toUpperCase()):"")+c.toUpperCase());}).join("");
}
function buildCoupes(rows,clubs){
  const names=(clubs||[]).map(c=>c.name);
  return rowsWithHeader(rows,"competition").filter(o=>o["competition"]&&o["competition"]!=="_scan"&&o["rid"]).map(o=>{
    const sc=v=>/^\d+$/.test(v)?+v:null, h=sc(o["score dom"]), a=sc(o["score ext"]);
    const ff=o["score dom"]&&h==null?"h":o["score ext"]&&a==null?"a":"";          // « FO » : forfait
    const dt=/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(o["date"])?new Date(o["date"]):null;
    const der=(o["deroule"]||"").split(" ").map(x=>x.match(/^(\d+):(\d+)-(\d+)$/)).filter(Boolean).map(x=>[+x[1],+x[2],+x[3]]);
    const joueurs=(o["joueurs"]||"").split("|").map(x=>x.match(/^([DE]):(.+)=(\d*),(\d*),(\d*),(\d*),(\d*)$/)).filter(Boolean)
      .map(x=>({side:x[1]==="D"?"home":"away",name:x[2],b:+x[3]||0,t:+x[4]||0,x:+x[5]||0,arr:x[6]===""?null:+x[6],p7:+x[7]||0}));
    const mtd=sc(o["mt dom"]),mte=sc(o["mt ext"]);
    const home=cupTeam(o["domicile"],names), away=cupTeam(o["exterieur"],names), pj={}, m7=[];
    joueurs.filter(p=>p.arr==null).forEach(p=>{ const c=p.side==="home"?home:away; pj[c+"|"+p.name]={b:[p.b],t:[p.t||null]}; if(p.p7) m7.push({club:c,nom:p.name,n:p.p7}); });
    return {rid:o["rid"],comp:o["competition"],tour:o["tour"],home,away,dt,cup:true,pj,
      res:ff?{h:ff==="h"?0:h||0,a:ff==="a"?0:a||0,ff}:(h!=null&&a!=null?{h,a}:null),
      info:{dt,salle:o["salle"],adresse:o["adresse"],lat:o["lat"],lng:o["lng"],fdm:o["fdm"],der:der.length?der:null,mt:mtd!=null&&mte!=null?[mtd,mte]:null,ev:evParse(o["evts"]),m7},joueurs,j:"c"+o["rid"]};
  }).sort((x,y)=>(x.dt||0)-(y.dt||0));
}
const cupPlusFort=n=>(APP.coupePlusForts||[]).some(x=>norm(n).includes(norm(x)));   // adversaires de coupe d'une division au-dessus
function cupRow(m){
  const r=m.res, hw=r&&r.h>r.a, aw=r&&r.a>r.h;
  const when=m.dt?m.dt.toLocaleDateString("fr-FR",{day:"numeric",month:"short"}):"";
  return `<button class="mrow" data-go="coupe/${m.rid}">
    <span class="mr-l"><span class="mr-n${hw?" w":""}">${esc(shortClub(m.home))}</span>${logoHTML(m.home,32)}</span>
    <span class="mr-s">${r?`${r.h}<i>-</i>${r.a}`:`<small>vs</small>${m.dt?`<small class="hr">${fmtDay(m.dt)}</small>`:""}`}</span>
    <span class="mr-r">${logoHTML(m.away,32)}<span class="mr-n${aw?" w":""}">${esc(shortClub(m.away))}</span></span>
    <span class="mr-t">${esc(cap1(m.tour))}${when?`, ${when}`:""}${r&&r.ff?`, forfait`:""}</span></button>`;
}
function pCoupe(rid){
  const C=D.coupes||[];
  if(!rid){
    if(!C.length) return pageHead("Coupe")+`<main><div class="empty">Pas encore de match de coupe cette saison.</div></main>`;
    const comps=[...new Set(C.map(m=>m.comp))];
    return pageHead("Coupe")+`<main>${comps.map(c=>`<h2>${esc(c)}</h2><div class="list">${C.filter(m=>m.comp===c).slice().reverse().map(cupRow).join("")}</div>`).join("")}
      ${noteTip("Matchs de coupe à part : ils ne comptent dans aucun classement, aucune stat et aucune note de l'appli.")}${stamp()}</main>`;
  }
  const m=C.find(x=>x.rid===rid);
  if(!m) return pageHead("Coupe")+`<main><div class="empty">Ce match de coupe est introuvable.</div></main>`;
  const r=m.res, nous=m.home===MY_TEAM?"home":"away", eux=nous==="home"?"away":"home";
  const side=n=>`<div class="dh-t">${logoHTML(n,64)}<span>${esc(shortClub(n))}</span></div>`;
  let h=`<header class="top">${IC.court}<div class="bar-top">${backBtn}<div class="t"><div class="page-title">${esc(cap1(m.tour))}</div></div>${refreshBtn}</div>
    <div class="duel-head">${side(m.home)}<div class="dh-s">${r?`<span class="num">${r.h}-${r.a}</span>`:`<span class="vs">VS</span>`}<small>${m.dt?fmtDT(m.dt):""}</small></div>${side(m.away)}</div></header><main>`;
  h+=`<p class="cup-c">${IC.trophy}<span>${esc(m.comp)}, hors championnat</span></p>`;
  if(!r){ if(m.info.salle) h+=`<h2>Lieu</h2>${routeHTML(m)}`; return h+stamp()+`</main>`; }
  if(r.ff){ const f=r.ff==="h"?m.home:m.away; return h+`<div class="empty">${f===MY_TEAM?"Forfait de Rioz.":`Qualification sur tapis vert : forfait de ${esc(shortClub(f))}.`}</div>${stamp()}</main>`; }
  if(m.info.mt&&!m.info.der) h+=`<p class="cup-mt">Mi-temps : ${m.info.mt[0]}-${m.info.mt[1]}</p>`;
  try{ h+=momentumHTML(m); }catch(e){}
  try{ h+=notesMatchHTML(m); }catch(e){}
  const J=s=>m.joueurs.filter(p=>p.side===s);
  const field=s=>J(s).filter(p=>p.arr==null&&(p.b||p.t||p.x)).sort((a,b)=>b.b-a.b||(b.t?b.b/b.t:0)-(a.t?a.b/a.t:0));
  const gks=s=>J(s).filter(p=>p.arr!=null&&p.arr>0).sort((a,b)=>b.arr-a.arr);
  const list=(arr,f)=>`<div class="list mini">${arr.length?arr.map(p=>`<div class="mini-row"><span>${esc(pName(p.name))}</span><b>${f(p)}</b></div>`).join(""):`<div class="mini-row"><span>Pas de détail sur la feuille</span></div>`}</div>`;
  const encN=nous==="home"?r.a:r.h, arrN=gks(nous).reduce((s,p)=>s+p.arr,0);
  h+=`<h2>${G_("Nos buteurs","Nos buteuses")}</h2>${list(field(nous),p=>`${p.b}${p.t?` <small>/ ${p.t} tirs</small>`:""}${p.x?` <small>· ${p.x}×2 min</small>`:""}`)}`;
  if(gks(nous).length) h+=`<h2>${G_("Nos gardiens","Nos gardiennes")} <span class="h2s">${arrN} arrêts, ${Math.round(100*arrN/(arrN+encN))} %</span></h2>${list(gks(nous),p=>`${p.arr} <small>arrêts</small>`)}`;
  const top=field(eux).slice(0,5);
  if(top.length) h+=`<h2>En face <span class="h2s">${esc(shortClub(m[eux]))}</span></h2>${list(top,p=>`${p.b}`)}`;
  if(/^[A-Z]{4}/.test(m.info.fdm||"")) h+=`<a class="fdm-l" style="margin-top:14px" href="${fdmUrl(m.info.fdm)}" target="_blank" rel="noopener">Voir la feuille de match officielle (PDF)</a>`;
  return h+stamp()+`</main>`;
}
function clubData(name){
  const c=D.clubs.find(x=>x.name===name)||{name,marques:0,encaisses:0,pctTir:null,pctArret:null,excl:0,arrets:0};
  const st=D.standings.find(x=>x.club===name), gs=(D.evo?D.evo.games:[]).filter(g=>g.club===name).sort((a,b)=>a.j-b.j);
  return {c,st,gs,n:(st&&st.j)||gs.length,streak:streak(name)};
}
function pDuel(js,hs){
  const j=+js, m=D.cal.find(x=>x.j===j&&(hs==="nous"?(x.home===MY_TEAM||x.away===MY_TEAM):slug(x.home)===hs))
    ||(hs.length>2?D.cal.find(x=>x.j===j&&slug(x.home).includes(hs)):null);   // lien d'une notification : nom court de l'équipe qui reçoit
  if(!m) return pageHead("Rencontre introuvable")+`<main><div class="empty">Cette rencontre n'est pas dans le calendrier.</div></main>`;
  const A=clubData(m.home), B=clubData(m.away), r=m.res;
  const side=(n,l)=>`<button class="dh-t" data-go="club/${slug(n)}">${logoHTML(n,64)}<span>${esc(shortClub(n))}</span><small>${l}</small></button>`;
  let h=`<header class="top">${IC.court}<div class="bar-top">${backBtn}<div class="t"><div class="page-title">Journée ${j}</div></div>${refreshBtn}</div>
    <div class="duel-head">${side(m.home,"Domicile")}<div class="dh-s">${r?`<span class="num">${r.h}-${r.a}</span>`:`<span class="vs">VS</span>`}<small>${m.info&&m.info.dt?fmtDT(m.info.dt):m.date?wkLabel(m.date):""}</small></div>${side(m.away,"Extérieur")}</div></header><main>`;
  h+=`<div class="chips">${D.cal.filter(x=>x.j===j).map(x=>`<button class="chip" data-go="duel/${j}/${slug(x.home)}" data-rep aria-pressed="${x===m}">${esc(shortClub(x.home))} - ${esc(shortClub(x.away))}</button>`).join("")}</div>`;
  h+=swipeHint();
  if(!r&&m.info&&m.info.salle) h+=`<h2>Lieu</h2>${routeHTML(m)}`;
  if(r){ try{ h+=debriefHTML(m); }catch(e){} if(m.info&&/^[A-Z]{4}/.test(m.info.fdm||"")) h+=`<a class="fdm-l" href="${fdmUrl(m.info.fdm)}" target="_blank" rel="noopener">Voir la feuille de match officielle (PDF)</a>`; markSeen(m); }
  if(!r) h+=oddsBlock(m);
  if(r){
    const col2=n=>{const s=scorers(n,j);return `<div class="list mini">${s.length?s.map(x=>`<div class="mini-row"><span>${esc(pName(x.name))}</span><b>${x.b}${x.t?`<small class="tr"> / ${x.t}</small>`:""}</b></div>`).join(""):`<div class="mini-row"><span>Pas de détail</span></div>`}</div>`;};
    // match joué : notes et buteurs d'abord ; courbe du score et avant-match repliés (résumé visible sans déplier)
    if((m.info.arb||[]).length) h+=`<p class="arb-moy">Arbitrage : ${m.info.arb.map(n=>`<button class="cc-lien" data-go="arbitres/${slug(n)}">${esc(nmFull(n))}</button>`).join(" et ")}</p>`;
    try{ h+=notesMatchHTML(m); }catch(e){}
    h+=`<h2>${G_("Buteurs","Buteuses")} du match${tipI("Buts, puis tirs tentés (quand la feuille de match les donne).")}</h2><div class="two">${col2(m.home)}${col2(m.away)}</div>`;
    try{ h+=gardiensMatchHTML(m); }catch(e){}
    const mo=momentumHTML(m), HT=m.info&&m.info.mt;
    if(mo) h+=foldH2(mo,HT?`Mi-temps ${HT[0]}-${HT[1]}`:"");
    const ob=oddsBlock(m), o0=oddsOf(m);
    if(ob) h+=foldH2(ob,o0?`${esc(shortClub(o0.fav==="h"?m.home:m.away))} ${fmtP(o0.fav==="h"?o0.p1:o0.p2)}, ${(o0.fav==="h"?r.h>r.a:r.a>r.h)?"vu juste":"surprise"}`:"","Avant le match");
  }
  const o=D.cal.find(x=>x.home===m.away&&x.away===m.home);
  if(o&&o.res) h+=`<h2>${o.j<j?"Match aller":"Match retour"} <span class="h2s">J${o.j}${o.date?", "+wkLabel(o.date):""}</span></h2><div class="list" style="margin-bottom:22px">${matchRow(o,{scorersLine:true})}</div>`;
  const cmp=(a,b,bt)=>a==null||b==null||a===b||!bt?0:(bt==="high"?(a>b?1:-1):(a<b?1:-1));
  const row=(l,a,b,f,bt)=>{const w=cmp(a,b,bt);return `<div class="drow"><span class="dv${w>0?" win":""}"><em class="pv">${a==null?"-":f(a)}</em></span><span class="dl">${l}</span><span class="dv r${w<0?" win":""}"><em class="pv">${b==null?"-":f(b)}</em></span></div>`;};
  const rowH=(l,a,b)=>`<div class="drow"><span class="dv">${a}</span><span class="dl">${l}</span><span class="dv r">${b}</span></div>`;
  const per=(X,v)=>X.n?v/X.n:null, dots=X=>`<span class="form sm">${X.gs.slice(-5).map(g=>`<span class="${resOf(g)}">${resOf(g)}</span>`).join("")}</span>`;
  let rows="";
  if(A.st&&B.st) rows+=row("Classement",A.st.rank,B.st.rank,v=>ordM(v),"low")+row("Points",A.st.pts,B.st.pts,v=>v,"high")+row("Goal average",A.st.diff,B.st.diff,sign,"high");
  if(A.gs.length||B.gs.length) rows+=rowH("Forme",dots(A),dots(B))+rowH("Série",`<small class="${A.streak?.k||""}">${A.streak?A.streak.t:"-"}</small>`,`<small class="${B.streak?.k||""}">${B.streak?B.streak.t:"-"}</small>`);
  if(D.cal.some(x=>x.res)){ const a=venueRec(m.home,"dom"), b=venueRec(m.away,"ext");
    rows+=rowH("Bilan à domicile / à l'extérieur",`<small>${recTxt(a)}</small>`,`<small>${recTxt(b)}</small>`); }
  rows+=row("Buts marqués par match",per(A,A.c.marques),per(B,B.c.marques),fmt1,"high")+row("Buts encaissés par match",per(A,A.c.encaisses),per(B,B.c.encaisses),fmt1,"low")
    +row("% tir",A.c.pctTir,B.c.pctTir,fmtPct,"high")+row("% arrêt",A.c.pctArret,B.c.pctArret,fmtPct,"high")+row("Exclusions par match",per(A,A.c.excl),per(B,B.c.excl),fmt1,"low");
  if((A.c.num&&A.c.num.sup.n)||(B.c.num&&B.c.num.sup.n)) rows+=row("En supériorité, écart par 2 min",perP(A.c.num&&A.c.num.sup),perP(B.c.num&&B.c.num.sup),sign1,"high");
  if((A.c.num&&A.c.num.inf.n)||(B.c.num&&B.c.num.inf.n)) rows+=row("En infériorité, écart par 2 min",perP(A.c.num&&A.c.num.inf),perP(B.c.num&&B.c.num.inf),sign1,"high");
  { const ba=numBilan(A.c), bb=numBilan(B.c); if(ba||bb) rows+=row("Bilan sup. + inf. sur la saison, par match",ba&&ba.reel,bb&&bb.reel,sign1,"high"); }
  if(!r){ h+=fichesHTML(m); try{ h+=arbMatchHTML(m); }catch(e){} try{ h+=discDuelHTML(m); }catch(e){} }
  let ff=`<h2>Face-à-face${tipI(`Sur fond vert, l'équipe la mieux placée sur chaque ligne. Chiffres de toute la saison à ce jour, stats individuelles hors journées non détaillées.`)}</h2><div class="duel">${rows}</div>`;
  ff+=`<h2>À surveiller</h2>`+[m.home,m.away].map(n=>{const ps=D.players.filter(p=>p.club===n).sort(scorerSort).slice(0,3);
    return `<div class="list" style="margin-bottom:10px"><div class="lh">${logoHTML(n,32)}<b>${esc(n)}</b></div>${ps.length?ps.map(p=>playerRow(p,{showClub:false,max:ps[0].buts||1})).join(""):`<div class="empty">${G_("Aucun joueur saisi","Aucune joueuse saisie")}.</div>`}</div>`;}).join("");
  h+=r?fold("Les deux équipes",ff.replace(/^<h2>Face-à-face/,'<h2 class="h3">Face-à-face').replace("<h2>À surveiller",'<h2 class="h3">À surveiller'),"Comparatif, joueurs clés"):ff;   // match joué : comparatif replié
  h+=`${stamp()}</main>`;
  return h;
}



/* ============ DÉBRIEFS LUS (pastille « Nouveau »), GLISSEMENT ENTRE LES MATCHS ============ */
const SEEN_KEY=APP.id+"-deb-vus"; let SEEN=null;
const debKey=m=>m.j+"|"+m.home+"|"+(m.res?m.res.h+"-"+m.res.a:"");
function seenSet(){ if(SEEN) return SEEN; let v=null; try{ v=localStorage.getItem(SEEN_KEY); }catch(e){}
  try{ SEEN=v?new Set(JSON.parse(v)):null; }catch(e){ SEEN=null; }
  if(!SEEN){ SEEN=new Set((D&&D.cal?D.cal:[]).filter(m=>m.res).map(debKey)); seenSave(); }   // première visite : rien n'est « nouveau »
  return SEEN; }
function seenSave(){ try{ localStorage.setItem(SEEN_KEY,JSON.stringify([...SEEN].slice(-500))); }catch(e){} }
const isNew=m=>!!(m.res&&!seenSet().has(debKey(m)));
function markSeen(m){ if(m.res&&!seenSet().has(debKey(m))){ SEEN.add(debKey(m)); seenSave(); } }
const fdmUrl=c=>`https://fdm.fdme.ffhandball.fr/${c[0]}/${c[1]}/${c[2]}/${c[3]}/${c}.pdf`;
function swipeHint(){ let n=0; try{ n=+(localStorage.getItem(APP.id+"-swipe-h")||0); localStorage.setItem(APP.id+"-swipe-h",n+1); }catch(e){ n=9; }
  return n<4?`<p class="swipe-h">Glissez vers la gauche ou la droite pour changer de match</p>`:""; }
let swX=null, swY=null;
document.addEventListener("touchstart",e=>{ swX=null; if(!location.hash.startsWith("#/duel/")||e.touches.length!==1) return;
  if(e.target.closest(".chips,svg,.seg,.sheet")) return; swX=e.touches[0].clientX; swY=e.touches[0].clientY; },{passive:true});
document.addEventListener("touchend",e=>{ if(swX==null) return; const t=e.changedTouches[0], dx=t.clientX-swX, dy=t.clientY-swY; swX=null;
  if(Math.abs(dx)<70||Math.abs(dy)>Math.abs(dx)*0.6||!D) return;
  const R=route(), j=+R.arg, ms=D.cal.filter(x=>x.j===j), i=ms.findIndex(x=>slug(x.home)===R.arg2); if(i<0) return;
  const n=ms[i+(dx<0?1:-1)]; if(n) location.replace("#/duel/"+j+"/"+slug(n.home)); },{passive:true});

