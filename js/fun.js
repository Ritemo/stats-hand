/* Stats Hand : Le saviez-vous, Bats l'appli, surprises, arbitres.
   Code commun aux deux applis (garçons et filles) : modifier dans stats-hand seulement. */
/* ============ UN PEU DE FUN : « Le saviez-vous ? », « Bats l'appli », petites surprises ============ */
const LS_={ get:(k,d)=>{ try{ const v=localStorage.getItem(APP.id+"-"+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
  set:(k,v)=>{ try{ localStorage.setItem(APP.id+"-"+k,JSON.stringify(v)); }catch(e){} } };
const myMatches=()=>D.cal.filter(m=>m.res&&(m.home===MY_TEAM||m.away===MY_TEAM)).sort((a,b)=>a.j-b.j);
const isG_=e=>e.c==="B"||e.c==="P";

// ---- « Le saviez-vous ? » : des stats vraies mais inattendues, recalculées à chaque ouverture
function saviezVous(){
  const F=[], ms=myMatches(), T=MY_TEAM, sT=shortClub(T); if(!ms.length) return F;
  const side=m=>m.home===T?"h":"a", adv=m=>shortClub(m.home===T?m.away:m.home);
  let pire=0, serie=null, fast=null, late=0, maxBut=null, drought=null;
  ms.forEach(m=>{ const ev=((m.info&&m.info.ev)||[]).filter(isG_).sort((a,b)=>a.t-b.t), s=side(m); if(!ev.length) return;
    let my=0,op=0,run={s:null,n:0,t0:0,t1:0}, lastMine=0;
    ev.forEach(e=>{ if(e.s===s){ my++; if(e.t-lastMine>((drought&&drought.d)||0)&&my>1) drought={d:e.t-lastMine,m,t0:lastMine,t1:e.t}; lastMine=e.t; } else op++;
      pire=Math.min(pire,my-op);
      run=run.s===e.s?{...run,n:run.n+1,t1:e.t}:{s:e.s,n:1,t0:e.t,t1:e.t};
      if(run.s===s&&(!serie||run.n>serie.n)) serie={n:run.n,m,t0:run.t0,t1:run.t1};
      if(e.s===s&&e.n&&(!fast||e.t<fast.t)) fast={t:e.t,n:e.n,m};
      if(e.s===s&&e.t>=3300) late++; });
    const tot=m.res.h+m.res.a; if(!maxBut||tot>maxBut.tot) maxBut={tot,m}; });
  if(pire>-4) F.push(pire===0?`Pas une seule minute derrière au score pour ${sT} cette saison.`:`Jamais plus de ${-pire} but${pire<-1?"s":""} de retard pour ${sT} cette saison. Les adversaires ont à peine eu le temps d'y croire.`);
  if(serie&&serie.n>=5) F.push(`Plus belle série de la saison : ${serie.n}-0 contre ${esc(adv(serie.m))} (J${serie.m.j}), en ${Math.max(1,Math.round((serie.t1-serie.t0)/60))} minutes. ${esc(adv(serie.m))} cherche encore le ballon.`);
  if(fast&&fast.t<=90) F.push(`But le plus rapide de la saison : ${esc(nmFull(fast.n))}, après ${fast.t} secondes contre ${esc(adv(fast.m))}. ${G_("Certains","Certaines")} n'avaient pas fini de lacer leurs chaussures.`);
  if(late>=5) F.push(`${late} buts de ${sT} dans les 5 dernières minutes des matchs cette saison. L'équipe aime finir fort.`);
  if(maxBut) F.push(`Match le plus prolifique de ${sT} : ${maxBut.tot} buts contre ${esc(adv(maxBut.m))} (J${maxBut.m.j}). Le tableau d'affichage a demandé une pause.`);
  if(drought&&drought.d>=420) F.push(`Plus longue disette de ${sT} : ${Math.round(drought.d/60)} minutes sans marquer contre ${esc(adv(drought.m))} (J${drought.m.j}). Le ballon devait être en vacances.`);
  // un joueur décisif : quand il marque beaucoup, on ne perd pas
  D.players.filter(p=>p.club===T&&p.m>=3).forEach(p=>{
    const L=ms.map(m=>{ const pj=D.evo&&D.evo.pj[T+"|"+p.name]; const b=pj?pj.b[m.j-1]:null; return b==null?null:{b,w:(side(m)==="h"?m.res.h-m.res.a:m.res.a-m.res.h)}; }).filter(Boolean);
    if(L.length<3) return; const seuil=[...L.map(x=>x.b)].sort((a,b)=>b-a)[Math.min(2,L.length-1)];
    const top=L.filter(x=>x.b>=seuil), reste=L.filter(x=>x.b<seuil); if(seuil>=5&&top.length>=3&&top.every(x=>x.w>0)&&reste.some(x=>x.w<=0)&&F.filter(f=>f.startsWith("Quand ")).length<1) F.push(`Quand ${esc(nmFull(p.name))} marque ${seuil} buts ou plus, ${sT} gagne : ${top.length} sur ${top.length} cette saison.`);
  });
  // ---- encore des vignettes : d'abord Rioz, puis toute la poule
  const pj=(D.evo&&D.evo.pj)||{}, J=(m,c,n)=>{ const d=pj[c+"|"+n]; return d?{b:d.b[m.j-1],t:d.t[m.j-1]}:null; };
  const allRes=D.cal.filter(m=>m.res), adv2=(m,c)=>shortClub(m.home===c?m.away:m.home);
  const myGoals=ms.reduce((a,m)=>a+(side(m)==="h"?m.res.h:m.res.a),0), myConc=ms.reduce((a,m)=>a+(side(m)==="h"?m.res.a:m.res.h),0);
  // plus large victoire
  const big=ms.map(m=>({m,d:side(m)==="h"?m.res.h-m.res.a:m.res.a-m.res.h})).sort((a,b)=>b.d-a.d)[0];
  if(big&&big.d>=8) F.push(`Plus large victoire de ${sT} : +${big.d} contre ${esc(adv(big.m))} (${big.m.res.h}-${big.m.res.a}, J${big.m.j}). Un match à oublier très vite, côté ${esc(adv(big.m))}.`);
  // un but toutes les ... minutes
  if(myGoals>=40) { const sec=Math.round(ms.length*3600/myGoals); F.push(`${sT} marque en moyenne un but toutes les ${Math.floor(sec/60)} min ${String(sec%60).padStart(2,"0")}. Le temps d'aller chercher un café, et le score a déjà changé.`); }
  // nombre de buteurs différents
  const buteurs=D.players.filter(p=>p.club===T&&p.buts>0); if(buteurs.length>=8) F.push(`${buteurs.length} ${G_("joueurs différents ont","joueuses différentes ont")} déjà marqué pour ${sT} cette saison. Difficile de savoir qui surveiller.`);
  // record individuel sur un match, et match parfait au tir
  let rec=null, parfait=null; ms.forEach(m=>D.players.filter(p=>p.club===T).forEach(p=>{ const x=J(m,T,p.name); if(!x||x.b==null) return;
    if(!rec||x.b>rec.b) rec={b:x.b,p,m}; if(x.t&&x.t>=6&&x.b===x.t&&(!parfait||x.b>parfait.b)) parfait={b:x.b,p,m}; }));
  if(rec&&rec.b>=8) F.push(`Record individuel de ${sT} sur un match : ${esc(nmFull(rec.p.name))}, ${rec.b} buts contre ${esc(adv(rec.m))} (J${rec.m.j}). Ce soir-là, il fallait ${G_("le","la")} marquer à deux.`);
  if(parfait) F.push(`Match parfait : ${esc(nmFull(parfait.p.name))}, ${parfait.b} tirs, ${parfait.b} buts contre ${esc(adv(parfait.m))} (J${parfait.m.j}). 100 % de réussite, zéro excuse pour ${G_("le gardien","la gardienne")} d'en face.`);
  // meilleur pourcentage au tir sur la saison
  const adroit=D.players.filter(p=>p.club===T&&p.tirs>=25).sort((a,b)=>b.buts/b.tirs-a.buts/a.tirs)[0];
  if(adroit) F.push(`${G_("Le plus adroit","La plus adroite")} de ${sT} : ${esc(nmFull(adroit.name))}, ${Math.round(100*adroit.buts/adroit.tirs)} % de réussite (${adroit.buts} buts sur ${adroit.tirs} tirs). Quand ${G_("il","elle")} tire, ça rentre.`);
  // abonnés du banc
  const exc=D.players.filter(p=>p.club===T&&p.excl>=3).sort((a,b)=>b.excl-a.excl);
  if(exc.length) F.push(`${G_("Les abonnés","Les abonnées")} du banc des pénalités : ${exc.slice(0,2).map(p=>`${esc(nmFull(p.name))} (${p.excl} exclusions)`).join(" et ")}. Le chrono des 2 minutes ${exc.length>1?"les":G_("le","la")} connaît par cœur.`);
  else if(ms.length>=4) F.push(`Aucun ${G_("joueur","joueuse")} de ${sT} n'a encore pris plus de 2 exclusions cette saison. Les arbitres s'ennuient.`);
  // mi-temps : quand ça se joue
  let mt1=0, mt2=0; ms.forEach(m=>{ if(m.info&&m.info.mt){ const s=side(m), a=s==="h"?m.info.mt[0]:m.info.mt[1], tot=s==="h"?m.res.h:m.res.a; mt1+=a; mt2+=tot-a; } });
  if(mt1+mt2>=60&&Math.abs(mt1-mt2)>=0.08*(mt1+mt2)) F.push(mt2>mt1?`${sT} marque davantage après la pause : ${mt2} buts en 2e mi-temps contre ${mt1} en 1re. Le discours à la mi-temps doit être bon.`:`${sT} frappe d'entrée : ${mt1} buts en 1re mi-temps contre ${mt2} en 2e. Les adversaires sont souvent cuits avant la pause.`);
  // série en cours
  const sk=streak(T); if(sk&&sk.last==="V"&&sk.same>=3) F.push(`${sk.same} victoires de suite pour ${sT}. La dernière défaite commence à dater.`);
  // avance au classement
  const st=D.standings, me=st.find(x=>x.club===T);
  if(me&&me.rank===1&&st[1]) F.push(`${sT} est en tête avec ${me.pts-st[1].pts} point${me.pts-st[1].pts>1?"s":""} d'avance sur ${esc(shortClub(st[1].club))}. Et le meilleur goal average de la poule : ${me.diff>0?"+":""}${me.diff}.`);
  // supériorité numérique
  const C=D.clubs.find(x=>x.name===T); if(C&&C.num&&C.num.sup.n>=8){ const d=C.num.sup.gf-C.num.sup.ga; F.push(`À ${G_("un de plus","une de plus")}, ${sT} fait ${d>=0?"+":""}${d} en ${C.num.sup.n} supériorités numériques. ${d>0?"Chaque exclusion adverse se paie.":"Il reste du travail sur les supériorités."}`); }
  // le pronostic
  const pr=ms.map(m=>{ const o=oddsOf(m); return o?(side(m)==="h"?o.p1:o.p2):null; }).filter(x=>x!=null);
  if(pr.length>=4){ const moy=pr.reduce((a,x)=>a+x,0)/pr.length; F.push(`Avant ses matchs, l'appli donnait en moyenne ${Math.round(moy*100)} % de chances de victoire à ${sT}. Résultat : ${ms.filter(m=>(side(m)==="h"?m.res.h-m.res.a:m.res.a-m.res.h)>0).length} victoire${ms.length>1?"s":""} en ${ms.length} matchs.`); }
  // ---- toute la poule
  const top=[...D.players].filter(p=>p.m>0).sort((a,b)=>b.buts-a.buts)[0];
  if(top) F.push(`${top.club===T?`${G_("Le meilleur buteur","La meilleure buteuse")} de la poule joue à ${sT}`:`${G_("Meilleur buteur","Meilleure buteuse")} de la poule`} : ${esc(nmFull(top.name))}${top.club===T?"":` (${esc(shortClub(top.club))})`}, ${top.buts} buts en ${top.m} matchs.`);
  let recL=null; allRes.forEach(m=>[m.home,m.away].forEach(c=>D.players.filter(p=>p.club===c).forEach(p=>{ const x=J(m,c,p.name); if(x&&x.b!=null&&(!recL||x.b>recL.b)) recL={b:x.b,p,m,c}; })));
  if(recL&&recL.b>=10&&!(rec&&recL.p===rec.p&&recL.m===rec.m)) F.push(`Record de buts sur un match dans la poule : ${esc(nmFull(recL.p.name))} (${esc(shortClub(recL.c))}), ${recL.b} buts contre ${esc(adv2(recL.m,recL.c))} (J${recL.m.j}).`);
  const dom=allRes.filter(m=>m.res.h>m.res.a).length, nul=allRes.filter(m=>m.res.h===m.res.a).length;
  if(allRes.length>=20) F.push(`Dans la poule, l'équipe qui reçoit gagne ${Math.round(100*dom/allRes.length)} % des matchs.${nul?` Et seulement ${nul} match${nul>1?"s":""} nul${nul>1?"s":""} en ${allRes.length} rencontres : ici, on ne partage pas.`:" Aucun match nul : ici, on ne partage pas."}`);
  const fou=[...allRes].sort((a,b)=>(b.res.h+b.res.a)-(a.res.h+a.res.a))[0]; if(fou&&!(maxBut&&fou===maxBut.m)) F.push(`Match le plus fou de la poule : ${esc(shortClub(fou.home))} - ${esc(shortClub(fou.away))}, ${fou.res.h}-${fou.res.a} (J${fou.j}). ${fou.res.h+fou.res.a} buts, ${G_("les gardiens","les gardiennes")} s'en souviennent.`);
  const surp=allRes.filter(m=>m.j>=3).map(m=>{ const o=oddsOf(m); if(!o) return null; const w=m.res.h>m.res.a?o.p1:m.res.h<m.res.a?o.p2:null; return w==null?null:{m,p:w}; }).filter(Boolean).sort((a,b)=>a.p-b.p)[0];
  if(surp&&surp.p<0.3){ const w=surp.m.res.h>surp.m.res.a?surp.m.home:surp.m.away; F.push(`Plus grosse surprise de la saison : ${esc(shortClub(w))}, vainqueur avec seulement ${Math.round(surp.p*100)} % de chances selon l'appli (J${surp.m.j}, ${surp.m.res.h}-${surp.m.res.a}). Les pronostics, ça reste des pronostics.`); }
  const mur=[...D.keepers].filter(x=>x.matchs>=3).sort((a,b)=>b.arrets/b.matchs-a.arrets/a.matchs)[0];
  if(mur&&mur.club!==T) F.push(`${G_("Le gardien","La gardienne")} le plus ${G_("sollicité","sollicitée")} de la poule : ${esc(nmFull(mur.name))} (${esc(shortClub(mur.club))}), ${fmt1(mur.arrets/mur.matchs)} arrêts par match. ${G_("Il","Elle")} ne doit pas s'ennuyer.`);
  const k=D.keepers.filter(x=>x.club===T).sort((a,b)=>b.arrets-a.arrets)[0];
  if(k&&k.arrets>=30&&k.matchs) F.push(`${esc(nmFull(k.name))} a déjà fait ${k.arrets} arrêts cette saison : un arrêt toutes les ${Math.round(60*k.matchs/k.arrets)} minutes de jeu en moyenne. ${G_("Les attaquants adverses commencent à le connaître","Les attaquantes adverses commencent à la connaître")}.`);
  return F;
}
function saviezCard(){
  const F=saviezVous(); if(!F.length) return ""; if(ui.sv==null) ui.sv=Math.floor(Math.random()*F.length);
  return `<h2>Le saviez-vous ?</h2><div class="card sv"><p>${F[ui.sv%F.length]}</p>${F.length>1?`<button class="sv-n" data-sv>Une autre</button>`:""}</div>`;
}

// ---- « Bats l'appli » : ton pronostic contre celui de l'appli, sur les matchs de Rioz
const PR_PTS={vainqueur:3,ecart:2,exact:3,bonus:2};
// signes − et + dessinés (un caractère n'est jamais parfaitement centré dans un rond)
const PR_MOINS='<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const PR_PLUS='<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12M9 3v12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
function kickoff(m){ if(m.info&&m.info.dt) return m.info.dt; if(m.date){ const d=new Date(m.date); d.setHours(20,0,0,0); return d; } return null; }
const myScorers=()=>D.players.filter(p=>p.club===MY_TEAM&&p.m>0).sort((a,b)=>b.buts-a.buts).slice(0,5);
const evOf=m=>(m.info&&m.info.ev)||[];
function bonusQ(m){
  const s=m.home===MY_TEAM?"h":"a", sT=shortClub(MY_TEAM), Q=[
    { q:`Qui sera ${G_("le meilleur buteur","la meilleure buteuse")} de ${sT} ?`, opts:myScorers().map(p=>nmFull(p.name)),
      check:()=>{ const c={}; evOf(m).filter(e=>isG_(e)&&e.s===s&&e.n).forEach(e=>c[e.n]=(c[e.n]||0)+1); const mx=Math.max(0,...Object.values(c)); if(!mx) return null; return myScorers().map(p=>nmFull(p.name)).filter(n=>Object.keys(c).some(k=>c[k]===mx&&nnP(k)===nnP(n))); },
      app:()=>myScorers()[0]&&nmFull(myScorers()[0].name) },
    { q:`${sT} en tête à la mi-temps ?`, opts:["Oui","Non"],
      check:()=>m.info&&m.info.mt?[(s==="h"?m.info.mt[0]-m.info.mt[1]:m.info.mt[1]-m.info.mt[0])>0?"Oui":"Non"]:null,
      app:()=>{ const o=oddsOf(m); return o&&(s==="h"?o.d:-o.d)>0?"Oui":"Non"; } },
    { q:`Les ${G_("gardiens","gardiennes")} de ${sT} passent-${G_("ils","elles")} la barre des 10 arrêts ?`, opts:["Oui","Non"],
      check:()=>{ const n=evOf(m).filter(e=>e.c==="A"&&e.s===s).length; return evOf(m).length?[n>=10?"Oui":"Non"]:null; },
      app:()=>{ const c=D.clubs.find(x=>x.name===MY_TEAM), n=clubData(MY_TEAM).n||1; return c&&c.arrets/n>=10?"Oui":"Non"; } },
    { q:`Combien d'exclusions de 2 min pour ${sT} ?`, opts:["0 ou 1","2","3 ou plus"],
      check:()=>{ if(!evOf(m).length) return null; const n=evOf(m).filter(e=>e.c==="X"&&e.s===s).length; return [n<=1?"0 ou 1":n===2?"2":"3 ou plus"]; },
      app:()=>{ const c=D.clubs.find(x=>x.name===MY_TEAM), n=clubData(MY_TEAM).n||1, x=c?c.excl/n:2; return x<1.5?"0 ou 1":x<2.5?"2":"3 ou plus"; } },
    { q:"Le match se termine-t-il avec 10 buts d'écart ou plus ?", opts:["Oui","Non"],
      check:()=>[Math.abs(m.res.h-m.res.a)>=10?"Oui":"Non"], app:()=>{ const o=oddsOf(m); return o&&Math.abs(o.d)>=10?"Oui":"Non"; } },
  ];
  const q=Q[m.j%Q.length]; return q.opts.length>=2?q:Q[1];
}
function pronoApp(m){ const o=oddsOf(m), sp=scorePrevu(m); if(!o||!sp) return null;
  return { w:sp.h>sp.a?"h":sp.h<sp.a?"a":"n", h:sp.h, a:sp.a, b:bonusQ(m).app() }; }
function pointsProno(m,p){
  if(!p||!m.res) return null; const r=m.res, w=r.h>r.a?"h":r.h<r.a?"a":"n", det=[]; let pts=0;
  if(p.w===w){ pts+=PR_PTS.vainqueur; det.push("vainqueur"); if(p.h-p.a===r.h-r.a){ pts+=PR_PTS.ecart; det.push("écart"); } if(p.h===r.h&&p.a===r.a){ pts+=PR_PTS.exact; det.push("score exact"); } }
  const ok=bonusQ(m).check(); if(ok&&p.b&&ok.includes(p.b)){ pts+=PR_PTS.bonus; det.push("bonus"); }
  return {pts,det};
}
function pronoCard(){
  const P=LS_.get("pronos",{}), next=nextMatch(MY_TEAM);
  const joues=myMatches().filter(m=>P[m.j]&&P[m.j].moi);
  let moi=0, app=0; joues.forEach(m=>{ moi+=(pointsProno(m,P[m.j].moi)||{pts:0}).pts; app+=(pointsProno(m,P[m.j].app)||{pts:0}).pts; });
  const last=joues[joues.length-1];
  let h=`<h2>Bats l'appli${tipI(`Avant chaque match de ${shortClub(MY_TEAM)}, donne ton pronostic : ${PR_PTS.vainqueur} points pour le bon vainqueur, ${PR_PTS.ecart} de plus pour le bon écart, ${PR_PTS.exact} de plus pour le score exact, et ${PR_PTS.bonus} pour la question bonus. L'appli joue aussi avec ses propres pronostics. Ton pronostic est gardé sur ce téléphone et se verrouille au coup d'envoi.`)}</h2><div class="card pr">`;
  if(joues.length) h+=`<div class="pr-tot"><span>Toi <b>${moi}</b></span><span class="pr-vs">${moi>app?"tu mènes":moi<app?"l'appli mène":"égalité"}</span><span>L'appli <b>${app}</b></span></div>`;
  if(last){ const a=pointsProno(last,P[last.j].moi), b=pointsProno(last,P[last.j].app);
    h+=`<p class="pr-last">J${last.j} (${last.res.h}-${last.res.a}) : toi ${a.pts} pt${a.pts>1?"s":""}${a.det.length?" ("+a.det.join(", ")+")":""}, l'appli ${b.pts} pt${b.pts>1?"s":""}.</p>`; }
  if(next){
    const ko=kickoff(next), locked=ko&&Date.now()>=ko.getTime(), mine=P[next.j]&&P[next.j].moi, q=bonusQ(next);
    const hs=shortClub(next.home), as=shortClub(next.away);
    if(locked) h+=`<p>J${next.j} : ${mine?`ton pronostic ${mine.h}-${mine.a} est verrouillé. Verdict après le match !`:"le match a commencé, trop tard pour pronostiquer."}</p>`;
    else if(mine&&!ui.prEdit) h+=`<p><b>J${next.j}, ${esc(hs)} - ${esc(as)}</b> : ton pronostic <b>${mine.h}-${mine.a}</b>, bonus « ${esc(mine.b||"aucun")} ».</p><button class="sv-n" data-pr-edit>Modifier</button>`;
    else { const d=ui.pr&&ui.pr.j===next.j?ui.pr:(ui.pr={j:next.j,h:mine?mine.h:0,a:mine?mine.a:0,b:mine?mine.b:null});   // départ à 0-0 : ne pas influencer par le score prévu
      const w=d.h>d.a?"h":d.h<d.a?"a":"n";
      h+=`<p class="pr-m"><b>J${next.j}</b> ${esc(hs)} - ${esc(as)}</p>
        <div class="pr-sc"><div><small>${esc(hs)}</small><div class="pr-st"><button data-pr-s="h-1" aria-label="moins">${PR_MOINS}</button><input class="pr-in" data-pr-in="h" type="number" inputmode="numeric" min="0" max="70" value="${d.h}" aria-label="Buts ${esc(hs)}"><button data-pr-s="h1" aria-label="plus">${PR_PLUS}</button></div></div>
        <div><small>${esc(as)}</small><div class="pr-st"><button data-pr-s="a-1" aria-label="moins">${PR_MOINS}</button><input class="pr-in" data-pr-in="a" type="number" inputmode="numeric" min="0" max="70" value="${d.a}" aria-label="Buts ${esc(as)}"><button data-pr-s="a1" aria-label="plus">${PR_PLUS}</button></div></div></div>
        <p class="pr-w">${w==="n"?"Match nul":"Victoire de "+esc(w==="h"?hs:as)}</p>
        <p class="pr-q">Bonus : ${esc(q.q)}</p><div class="pr-b">${q.opts.map(o=>`<button data-pr-b="${esc(o)}" aria-pressed="${d.b===o}">${esc(o)}</button>`).join("")}</div>
        <button class="btn-main" data-pr-ok>Valider mon pronostic</button>`; }
  }
  return h+`</div>`;
}
function pronoClick(t){
  const P=LS_.get("pronos",{}), next=nextMatch(MY_TEAM); if(!next) return false;
  const s=t.closest("[data-pr-s]"), b=t.closest("[data-pr-b]"), ok=t.closest("[data-pr-ok]"), ed=t.closest("[data-pr-edit]");
  if(ed){ ui.prEdit=true; ui.pr=null; render(); return true; }
  if(!ui.pr||ui.pr.j!==next.j) return false;
  if(s){ const v=s.dataset.prS, k=v[0], d=+v.slice(1); ui.pr[k]=Math.max(0,Math.min(70,ui.pr[k]+d)); render(); return true; }
  if(b){ ui.pr.b=b.dataset.prB; render(); return true; }
  if(ok){ const ko=kickoff(next); if(ko&&Date.now()>=ko.getTime()){ ui.prEdit=false; render(); return true; }
    const d=ui.pr, w=d.h>d.a?"h":d.h<d.a?"a":"n";
    P[next.j]={moi:{w,h:d.h,a:d.a,b:d.b,at:Date.now()},app:pronoApp(next)}; LS_.set("pronos",P); ui.prEdit=false; ui.pr=null; render(); return true; }
  return false;
}

// ---- petites surprises
const calme=()=>{ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } };
function fete(kind){
  if(calme()) return; const box=document.createElement("div"); box.className="fx "+kind; box.setAttribute("aria-hidden","true");
  const cols=kind==="pluie"?["#7aa7d9","#a9c6e8"]:["#FF6D00","#ffcf5a","#fff","#1fd17a","var(--team,#3D6BF2)"];
  for(let i=0;i<(kind==="pluie"?60:90);i++){ const p=document.createElement("i"); p.style.left=Math.random()*100+"%"; p.style.background=cols[i%cols.length];
    p.style.animationDelay=(Math.random()*0.9)+"s"; p.style.animationDuration=(kind==="pluie"?0.9+Math.random()*0.6:1.8+Math.random()*1.4)+"s"; box.appendChild(p); }
  document.body.appendChild(box); setTimeout(()=>box.remove(),4200);
}
function surprises(){
  const {page,arg}=route(), last=myMatches().pop(); if(!last) return;
  if(page==="home"){ const vu=LS_.get("fete",0); if(vu!==last.j){ LS_.set("fete",last.j); const s=last.home===MY_TEAM?"h":"a", d=s==="h"?last.res.h-last.res.a:last.res.a-last.res.h; if(d>0) fete("confettis"); else if(d<0) fete("pluie"); } }
  if(page==="duel"){ const m=D.cal.find(x=>String(x.j)===String(arg)&&x.res&&(x.home===MY_TEAM||x.away===MY_TEAM)); if(m&&!ui["vib"+m.j]){ ui["vib"+m.j]=1; const s=m.home===MY_TEAM?"h":"a", d=s==="h"?m.res.h-m.res.a:m.res.a-m.res.h; if(d===1&&navigator.vibrate&&!calme()) navigator.vibrate(20); } }
}
document.addEventListener("input",e=>{
  const i=e.target.closest&&e.target.closest("[data-pr-in]"); if(!i||!ui.pr) return;
  ui.pr[i.dataset.prIn]=Math.max(0,Math.min(70,parseInt(i.value,10)||0));
  const w=document.querySelector(".pr-w"), n=nextMatch(MY_TEAM); if(w&&n){ const d=ui.pr; w.textContent=d.h===d.a?"Match nul":"Victoire de "+shortClub(d.h>d.a?n.home:n.away); }
});
document.addEventListener("click",e=>{
  const t=e.target; if(!t.closest) return;
  if(t.closest("[data-sv]")){ ui.sv=(ui.sv||0)+1; render(); return; }
  if(t.closest("[data-pr-s],[data-pr-b],[data-pr-ok],[data-pr-edit]")){ if(pronoClick(t)) { e.preventDefault(); } return; }
  const lg=t.closest(".top .logo, .brand .logo"); if(lg&&!calme()){ lg.classList.remove("spin"); void lg.offsetWidth; lg.classList.add("spin"); }
});

/* ============ ARBITRES : qui sanctionne le plus (exclusions 2 min, cartons rouges, d'après les feuilles de match) ============ */
let ARB=null;
function arbStats(){
  if(ARB&&ARB.at===D.at) return ARB;
  const by={}, ms=D.cal.filter(m=>m.res&&m.info&&(m.info.arb||[]).length&&m.info.ev&&m.info.ev.length);
  ms.forEach(m=>{ const I=m.info, ex=I.ex||[], eh=ex.filter(x=>x[1]==="h").length, ea=ex.length-eh, red=(I.red||[]).length, p7=I.ev.filter(e=>e.c==="P").length;
    I.arb.forEach(n=>{ const k=slug(n), a=by[k]||(by[k]={k,name:n,ms:[],excl:0,eh:0,ea:0,red:0,p7:0});
      a.ms.push(m); a.excl+=ex.length; a.eh+=eh; a.ea+=ea; a.red+=red; a.p7+=p7; }); });
  const L=Object.values(by); L.forEach(a=>{ a.n=a.ms.length; a.pm=a.excl/a.n; a.rpm=a.red/a.n; a.p7m=a.p7/a.n; });
  const tot=ms.length, moy=tot?ms.reduce((s,m)=>s+(m.info.ex||[]).length,0)/tot:0, moy7=tot?ms.reduce((s,m)=>s+m.info.ev.filter(e=>e.c==="P").length,0)/tot:0;
  return ARB={at:D.at,L,moy,moy7,tot};
}
/* Match à venir : les arbitres désignés (site de la fédération) et leur sévérité cette saison. */
function arbMatchHTML(m){
  const L=(m.info&&m.info.arb)||[]; if(!L.length) return "";
  const A=arbStats(), rows=L.map(n=>{ const a=A.L.find(x=>x.k===slug(n));
    const d=a&&a.n>=2?a.pm-A.moy:null, lab=d==null?"":Math.abs(d)<0.5?"dans la moyenne":d>0?"plutôt sévère":"plutôt clément";
    return `<button class="row" data-go="arbitres/${slug(n)}"><span class="who"><span class="n">${esc(nmFull(n))}</span><span class="c">${a?`${plurE(a.n,"match","matchs")} cette saison${lab?", "+lab:""}`:"Pas encore arbitré dans la poule"}</span></span>${a?`<span class="val"><span class="num">${fmt1(a.pm)}</span><span class="s">2 min / match</span></span>`:""}</button>`; }).join("");
  return `<h2>Arbitrage${tipI(`Arbitres désignés par la fédération (ils peuvent encore changer). Exclusions de 2 min par match qu'ils ont arbitré cette saison, les deux équipes confondues ; moyenne de la poule : ${fmt1(A.moy)}.`)}</h2><div class="list">${rows}</div>`;
}
const arbCourt=m=>{ const L=(m.info&&m.info.arb)||[]; if(!L.length) return ""; const A=arbStats();
  return L.map(n=>{ const a=A.L.find(x=>x.k===slug(n)); return `${esc(nmFull(n))}${a?` (${fmt1(a.pm)} × 2 min par match)`:""}`; }).join(" et "); };
function pArbitres(k){
  const A=arbStats();
  let h=pageHead(k?"Arbitre":"Classement",!!k)+"<main>";
  if(!k){
    h+=(D.standings.length?viewSeg(SEG_CLASS,"arbitres"):"");
    if(!A.L.length) return h+`<div class="empty">Les noms des arbitres arrivent avec les prochaines feuilles de match lues par le robot.</div></main>`;
    const ok=A.L.filter(a=>a.n>=2).sort((a,b)=>b.pm-a.pm||b.rpm-a.rpm), peu=A.L.filter(a=>a.n<2).sort((a,b)=>b.pm-a.pm);
    const row=(a,i)=>{ const w=Math.max(4,Math.min(100,a.pm/Math.max(1,...A.L.map(x=>x.pm))*100));
      return `<button class="row arb-r" data-go="arbitres/${a.k}">${i!=null?`<span class="rank ${i===0?"p1":""}">${i+1}</span>`:""}<span class="who"><span class="n">${esc(nmFull(a.name))}</span><span class="c">${plurE(a.n,"match")}${a.red?`, ${plurE(a.red,"carton rouge","cartons rouges")}`:""}</span><span class="meter"><i style="width:${Math.round(w)}%"></i></span></span><span class="val"><span class="num">${fmt1(a.pm)}</span><span class="s">2 min / match</span></span></button>`; };
    h+=`<p class="arb-moy">En moyenne dans la poule : <b>${fmt1(A.moy)}</b> exclusions de 2 min par match (${plurE(A.tot,"match")} avec arbitre connu).</p>`;
    h+=`<div class="list">${ok.map(row).join("")}</div>`;
    if(peu.length) h+=`<h2>Un seul match arbitré</h2><div class="list">${peu.map(a=>row(a,null)).join("")}</div>`;
    h+=noteTip("Comptés sur les feuilles de match : exclusions de 2 minutes (les deux équipes) et cartons rouges, rapportés au nombre de matchs arbitrés. Quand deux arbitres officient ensemble, le match compte pour chacun. Classés à partir de 2 matchs.");
    return h+stamp()+"</main>";
  }
  const a=A.L.find(x=>x.k===k); if(!a) return h+`<div class="empty">Arbitre introuvable.</div></main>`;
  const ecart=a.pm-A.moy, nous=a.ms.filter(m=>m.home===MY_TEAM||m.away===MY_TEAM);
  const t=(v,l)=>`<div><b>${v}</b><small>${l}</small></div>`;
  h+=`<div class="arb-h"><h2>${esc(nmFull(a.name))}</h2><p>${plurE(a.n,"match arbitré","matchs arbitrés")} cette saison${a.n>=2?`, ${Math.abs(ecart)<0.5?"dans la moyenne de la poule":ecart>0?`plus sévère que la moyenne (+${fmt1(ecart)} exclusion${ecart>=1.5?"s":""} par match)`:`plus clément que la moyenne (${fmt1(ecart)} par match)`}`:""}.</p></div>`;
  h+=`<div class="arb-t">${t(fmt1(a.pm),"2 min par match")}${t(fmt1(A.moy),"moyenne de la poule")}${t(a.red,a.red>1?"cartons rouges":"carton rouge")}</div>`;
  h+=`<div class="arb-t">${t(a.eh,"2 min à l'équipe qui reçoit")}${t(a.ea,"2 min aux visiteurs")}${t(fmt1(a.p7m),"7 m marqués / match")}</div>`;
  if(nous.length){ const nb=nous.reduce((s,m)=>s+(m.info.ex||[]).filter(x=>x[1]===(m.home===MY_TEAM?"h":"a")).length,0), eux=nous.reduce((s,m)=>s+(m.info.ex||[]).filter(x=>x[1]!==(m.home===MY_TEAM?"h":"a")).length,0);
    const v=nous.filter(m=>{const s=m.home===MY_TEAM?"h":"a";return s==="h"?m.res.h>m.res.a:m.res.a>m.res.h;}).length;
    h+=`<p class="arb-moy">Avec ${esc(shortClub(MY_TEAM))} : ${plurE(nous.length,"match")}, ${plurE(v,"victoire")}, ${nb} exclusion${nb>1?"s":""} pour nous et ${eux} pour l'adversaire.</p>`; }
  h+=`<h2>Ses matchs</h2><div class="list">${[...a.ms].sort((x,y)=>y.j-x.j).map(m=>{ const ex=m.info.ex||[], eh=ex.filter(x=>x[1]==="h").length, ea=ex.length-eh, rd=(m.info.red||[]).length;
    return `<button class="row arb-m${m.home===MY_TEAM||m.away===MY_TEAM?" mine":""}" data-go="duel/${m.j}/${slug(m.home)}"><span class="rank">J${m.j}</span><span class="who"><span class="n">${esc(shortClub(m.home))} ${m.res.h}-${m.res.a} ${esc(shortClub(m.away))}</span><span class="c">2 min : ${eh} - ${ea}${rd?`, ${plurE(rd,"carton rouge","cartons rouges")}`:""}${m.info.arb.length>1?`, avec ${esc(m.info.arb.filter(n=>slug(n)!==k).map(nmFull).join(", "))}`:""}</span></span><span class="val"><span class="num">${ex.length}</span><span class="s">2 min</span></span></button>`; }).join("")}</div>`;
  return h+stamp()+"</main>";
}

