/* Stats Hand : Cotes, fiche adversaire, recherche, notes des joueurs.
   Code commun aux deux applis (garçons et filles) : modifier dans stats-hand seulement. */
/* ============ COTES (modèle de force des équipes) ============
   Note de force par équipe = moindres carrés sur les écarts de buts, adversaire pris en compte,
   tirée vers la moyenne en début de saison. Écart prévu = note dom. - note ext. + avantage domicile.
   L'écart réel varie autour de la prévision (loi normale) : on en tire les probabilités 1 / N / 2. */
const ODDS={home:1.5,shrink:1.5,sigmaMin:5.5,margin:1,nul:0.6};   // nul 0.6 (17/11/2026) : nuls trop probables avant (5 % prévus, 1 sur 72 observé)   // margin 1 : cote = 1 / probabilité, sans marge de bookmaker (1,07 jusqu'au 09/11/2026)   // shrink 4 jusqu'au 09/11/2026 : écarts prévus trop prudents (audit J6)
const oddsCache={};
function modelBefore(j){
  if(oddsCache[j]) return oddsCache[j];
  const teams=D.clubs.map(c=>c.name), idx=Object.fromEntries(teams.map((t,i)=>[t,i])), n=teams.length;
  const ms=D.cal.filter(m=>m.res&&m.j<j&&idx[m.home]!=null&&idx[m.away]!=null);
  if(!ms.length) return oddsCache[j]=null;
  const A=Array.from({length:n},(_,i)=>Array.from({length:n},(_,k)=>i===k?ODDS.shrink:0)), b=Array(n).fill(0);
  ms.forEach(m=>{const h=idx[m.home],a=idx[m.away],y=m.res.h-m.res.a-ODDS.home;
    A[h][h]++;A[a][a]++;A[h][a]--;A[a][h]--;b[h]+=y;b[a]-=y;});
  for(let c=0;c<n;c++){ let p=c; for(let r=c+1;r<n;r++) if(Math.abs(A[r][c])>Math.abs(A[p][c])) p=r;   // Gauss
    [A[c],A[p]]=[A[p],A[c]];[b[c],b[p]]=[b[p],b[c]];
    for(let r=0;r<n;r++){ if(r===c) continue; const f=A[r][c]/A[c][c]; for(let k=c;k<n;k++) A[r][k]-=f*A[c][k]; b[r]-=f*b[c]; } }
  const r=b.map((v,i)=>v/A[i][i]);
  const res=ms.map(m=>m.res.h-m.res.a-ODDS.home-(r[idx[m.home]]-r[idx[m.away]]));
  const sigma=Math.max(ODDS.sigmaMin,Math.sqrt(res.reduce((s,x)=>s+x*x,0)/res.length+1));
  return oddsCache[j]={r:Object.fromEntries(teams.map((t,i)=>[t,r[i]])),sigma,n:ms.length};
}
const Phi=z=>{const t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p;};
function oddsOf(m){
  const M=modelBefore(m.j); if(!M) return null;
  const d=(M.r[m.home]||0)-(M.r[m.away]||0)+ODDS.home, s=M.sigma;
  // planchers : même un gros favori perd parfois (1 surprise sur 28 matchs avec un favori à plus de 80 % sur le début de saison)
  let p1=Math.max(0.03,1-Phi((0.5-d)/s)), pn=Math.max(0.01,(ODDS.nul??1)*(Phi((0.5-d)/s)-Phi((-0.5-d)/s))), p2=Math.max(0.03,Phi((-0.5-d)/s));
  const T=p1+pn+p2; p1/=T; pn/=T; p2/=T;
  const c=p=>Math.max(1.01,1/(p*ODDS.margin));
  return {d,p1,pn,p2,c1:c(p1),cn:c(pn),c2:c(p2),fav:p1>=p2?"h":"a"};
}
/* Audit des cotes : chaque match joué comparé à ce que prévoyait le modèle avant la journée.
   Pente = écart réel / écart prévu (1 = bien calibré, au-dessus = prévisions trop prudentes).
   On teste aussi d'autres réglages du frein de début de saison (shrink) pour voir s'il faudrait le changer. */
function auditCotes(){
  const mesure=()=>{ const P=[]; D.cal.filter(m=>m.res&&m.j>=2).forEach(m=>{ const o=oddsOf(m); if(!o) return; const y=m.res.h-m.res.a;
      P.push({j:m.j,d:o.d,y,ok:y!==0&&(o.d>0)===(y>0),pr:y>0?o.p1:y<0?o.p2:o.pn}); });
    if(!P.length) return null; const mo=f=>P.reduce((a,x)=>a+f(x),0)/P.length;
    return {P,n:P.length,ok:P.filter(x=>x.ok).length,dPrev:mo(x=>Math.abs(x.d)),dReel:mo(x=>Math.abs(x.y)),mae:mo(x=>Math.abs(x.y-x.d)),
      pente:P.reduce((a,x)=>a+x.d*x.y,0)/Math.max(1e-9,P.reduce((a,x)=>a+x.d*x.d,0)),ll:-mo(x=>Math.log(Math.max(1e-3,x.pr)))}; };
  const vider=()=>Object.keys(oddsCache).forEach(k=>delete oddsCache[k]);
  const cur=ODDS.shrink, A=mesure(); if(!A) return null;
  const essais=[0.5,1,1.5,2,3,4].map(sh=>{ ODDS.shrink=sh; vider(); const x=mesure(); return {sh,ll:x.ll,pente:x.pente,ok:x.ok}; });
  ODDS.shrink=cur; vider();
  const best=essais.reduce((a,b)=>b.ll<a.ll?b:a), moi=essais.find(e=>e.sh===cur)||{ll:A.ll};
  const js=[...new Set(A.P.map(x=>x.j))].sort((a,b)=>a-b).map(j=>{ const q=A.P.filter(x=>x.j===j), mo=f=>q.reduce((a,x)=>a+f(x),0)/q.length;
    return {j,n:q.length,ok:q.filter(x=>x.ok).length,dPrev:mo(x=>Math.abs(x.d)),dReel:mo(x=>Math.abs(x.y))}; });
  const verdict=A.n<12?"pas encore assez de matchs pour juger":A.pente>1.25?"prévisions trop prudentes (écarts sous-estimés)":A.pente<0.8?"prévisions trop tranchées (écarts surestimés)":"prévisions bien calibrées";
  const changer=A.n>=12&&best.sh!==cur&&moi.ll-best.ll>0.02&&(A.pente>1.2||A.pente<0.85);   // seulement si mal calibré, pas pour un gain minime
  return {...A,js,verdict,best,cur,changer};
}
const fmtP=p=>Math.round(p*100)+" %";      // chances de gagner, affichées à la place des cotes
function oddsLine(m){
  const o=oddsOf(m); if(!o) return "";
  if(!m.res) return `<span class="mr-odds"><span class="one">Favori : <b class="fav">${esc(shortClub(o.fav==="h"?m.home:m.away))} ${fmtP(o.fav==="h"?o.p1:o.p2)}</b></span></span>`;
  const favName=o.fav==="h"?m.home:m.away, ok=o.fav==="h"?m.res.h>m.res.a:m.res.a>m.res.h;
  return `<span class="mr-odds"><span class="one">Favori ${esc(shortClub(favName))} (${fmtP(o.fav==="h"?o.p1:o.p2)}) ${ok?`<b class="good">✓ vu juste</b>`:`<b class="bad">✗ surprise</b>`}</span></span>`;
}
// score prévu : total de buts attendu (attaque de chacun et défense d'en face, matchs joués avant), réparti selon l'écart prévu
function scorePrevu(m){
  const o=oddsOf(m); if(!o) return null;
  const ms=D.cal.filter(x=>x.res&&x.j<m.j); if(!ms.length) return null;
  const st=t=>{ const q=ms.filter(x=>x.home===t||x.away===t); if(!q.length) return null;
    return {gf:q.reduce((a,x)=>a+(x.home===t?x.res.h:x.res.a),0)/q.length, ga:q.reduce((a,x)=>a+(x.home===t?x.res.a:x.res.h),0)/q.length}; };
  const moy=ms.reduce((a,x)=>a+x.res.h+x.res.a,0)/ms.length/2, H=st(m.home)||{gf:moy,ga:moy}, A=st(m.away)||{gf:moy,ga:moy};
  const T=(H.gf+A.ga)/2+(A.gf+H.ga)/2;
  let h=Math.round((T+o.d)/2), a=Math.round((T-o.d)/2); if(h===a&&Math.abs(o.d)>=0.5){ if(o.d>0) h++; else a++; }
  return {h,a};
}
function oddsBlock(m){
  const o=oddsOf(m); if(!o) return "";
  const O="#FF6D00", G="#8A8A8A", K="var(--ink)";
  const fav=o.fav==="h"?m.home:m.away, ecart=Math.round(Math.abs(o.d));
  let v="";
  if(m.res){ const ok=o.fav==="h"?m.res.h>m.res.a:m.res.a>m.res.h; v=` <span class="verdict ${ok?"good":"bad"}">${ok?"✓ Le favori a gagné":"✗ Surprise"}</span>`; }
  const tip=`Estimation à partir des résultats de la saison : force de chaque équipe, adversaires et avantage du terrain. ${modelBefore(m.j).n<24?"Peu de matchs joués : pronostic encore peu fiable. ":""}${m.res?"":"L'avantage lié à la discipline tient compte des exclusions habituelles de chaque équipe et de leur efficacité à un de plus et à un de moins."}`;
  return `<h2>Chances de gagner${m.res?` <span class="h2s">avant le match</span>`:""}${tipI(tip)}</h2>
    <div class="odds"><div class="odd${o.fav==="h"?" fav":""}"><small>${esc(shortClub(m.home))}</small><div class="num">${fmtP(o.p1)}</div></div>
      <div class="odd"><small>Match nul</small><div class="num">${fmtP(o.pn)}</div></div>
      <div class="odd${o.fav==="a"?" fav":""}"><small>${esc(shortClub(m.away))}</small><div class="num">${fmtP(o.p2)}</div></div></div>
    <div class="pbar"><i style="width:${o.p1*100}%;background:${o.fav==="h"?O:K}"></i><i style="width:${o.pn*100}%;background:${G}"></i><i style="width:${o.p2*100}%;background:${o.fav==="a"?O:K}"></i></div>
    ${(()=>{ const sp=scorePrevu(m); if(!sp) return "";
      const ok=m.res?(Math.sign(sp.h-sp.a)===Math.sign(m.res.h-m.res.a)):null;
      return `<div class="sprev"><span>Score prévu</span><b>${sp.h} - ${sp.a}</b>${m.res?`<span>Résultat</span><b>${m.res.h} - ${m.res.a} <span class="${ok?"good":"bad"}">${ok?"✓":"✗"}</span></b>`:""}</div>`; })()}
    <p class="note" style="margin-top:0">${ecart>=1?`${esc(shortClub(fav))} favori, écart prévu d'environ ${ecart} but${ecart>1?"s":""}.`:"Match très serré, aucun favori net."}${v}${m.res?"":(()=>{ const e=numAttendu(clubData(m.home).c,clubData(m.away).c); if(!e) return "";
      const x=Math.round(e.exp*10)/10; return `<br>Avantage théorique lié à la discipline : ${x?`${esc(shortClub(x>0?m.home:m.away))} ${sign1(Math.abs(x))} but`:"aucun, les deux équipes s'équilibrent"}.`; })()}</p>`;
}
function oddsReport(jSel){
  const all=D.cal.filter(m=>m.res&&oddsOf(m)); if(!all.length) return "";
  const stat=ms=>{let ok=0,sur=null; ms.forEach(m=>{const o=oddsOf(m), fh=o.fav==="h", won=fh?m.res.h>m.res.a:m.res.a>m.res.h; if(won) ok++;
    else if(m.res.h!==m.res.a){ const c=fh?o.c2:o.c1; if(!sur||c>sur.c) sur={m,c}; }}); return {ok,n:ms.length,sur};};
  const S=stat(all), day=all.filter(m=>m.j===jSel), J=day.length?stat(day):null;
  const Js=[...new Set(all.map(m=>m.j))].sort((a,b)=>a-b), range=Js.length>1?`J${Js[0]} à J${Js[Js.length-1]}`:`J${Js[0]}`;
  const line=(t,x)=>`<div class="rep"><span>${t}</span><b>${x.ok} / ${x.n}</b><small>${Math.round(100*x.ok/x.n)} %</small></div>`;
  const sur=(J&&J.sur)||S.sur;
  return `<div class="card"><h3 style="font-family:'Barlow Condensed',sans-serif;font-size:19px">Fiabilité des pronostics${tipI("Pronostics calculés avant chaque match, avec uniquement les résultats connus à ce moment-là. La J1 n'est pas comptée (aucun résultat avant). Un écart réel un peu plus grand que l'écart prévu est normal : un pronostic ne peut pas annoncer les gros cartons.")}</h3><p style="margin:0 0 4px">Nombre de favoris qui ont gagné</p>
    ${J?line(`Journée ${jSel}`,J):""}${line(`Saison (${range})`,S)}
    ${(()=>{ const a=auditCotes(); return a?`<p style="margin:6px 0 0">Écart moyen : ${fmt1(a.dPrev)} buts prévus, ${fmt1(a.dReel)} réels. ${cap1(a.verdict)}.</p>`:""; })()}
    ${sur?`<p>Plus grosse surprise ${J&&J.sur?"de la journée":"de la saison"} : ${esc(shortClub(sur.m.res.h>sur.m.res.a?sur.m.home:sur.m.away))} gagne avec ${fmtP(1/sur.c)} de chances (J${sur.m.j}, ${sur.m.res.h}-${sur.m.res.a}).</p>`:""}
</div>`;
}

/* Attaque et défense ajustées au calendrier : buts par match corrigés de la force des adversaires déjà rencontrés
   (avoir joué les équipes faibles ne gonfle plus le rang). Sert aux rangs des fiches et de la page club. */
function rangAjuste(name,kind){
  const C=ncache(), key="adj"; let R=C.get(key);
  if(!R){ const F=forceEquipes(), T=F.T, v={att:{},def:{}};
    Object.keys(T).forEach(c=>{ const ms=D.cal.filter(m=>m.res&&(m.home===c||m.away===c)); if(!ms.length) return;
      const opp=ms.map(m=>T[m.home===c?m.away:m.home]).filter(Boolean), oGA=opp.reduce((a,x)=>a+x.ga/x.m,0)/opp.length, oGF=opp.reduce((a,x)=>a+x.gf/x.m,0)/opp.length;
      v.att[c]=(T[c].gf/T[c].m)*F.gaL/oGA; v.def[c]=(T[c].ga/T[c].m)*F.gaL/oGF; });
    R={}; ["att","def"].forEach(k=>{ const L=Object.entries(v[k]).sort((a,b)=>k==="att"?b[1]-a[1]:a[1]-b[1]); R[k]={}; L.forEach(([c],i)=>R[k][c]=i+1); });
    C.set(key,R); }
  return R[kind][name]||null;
}
/* ============ FICHE ADVERSAIRE (points forts et faibles rédigés à partir des rangs) ============ */
const ordT=n=>n===1?"1re":n+"e";
function ficheHTML(name,kind){
  const c=D.clubs.find(x=>x.name===name); if(!c) return "";
  const n=D.clubs.length, X=clubData(name), nb=X.n; if(!nb) return "";
  const rk=k=>clubRank(c,k), top=r=>r<=3, low=r=>r>=n-2;
  const F=[],W=[],I=[];
  // rang absolu ; le calendrier (adversaires déjà rencontrés) n'est qu'une nuance, ajoutée si l'écart de rang est net
  const nuance=(k,brut)=>{ const a=rangAjuste(name,k); return a&&Math.abs(a-brut)>=3?(a>brut?" (calendrier plutôt facile jusqu'ici)":" (calendrier plutôt difficile jusqu'ici)"):""; };
  let r=rk("marques"); const am=fmt1(c.marques/nb);
  if(top(r)) F.push(`${ordT(r)} attaque de la poule, ${am} buts par match${nuance("att",r)}`); else if(low(r)) W.push(`Attaque en difficulté : ${am} buts par match (${ordT(r)} de la poule)${nuance("att",r)}`);
  r=rk("encaisses"); const de=fmt1(c.encaisses/nb);
  if(top(r)) F.push(`${ordT(r)} défense de la poule, ${de} buts encaissés par match${nuance("def",r)}`); else if(low(r)) W.push(`Défense perméable : ${de} buts encaissés par match${nuance("def",r)}`);
  if(c.pctTir!=null){ r=rk("pctTir"); if(top(r)) F.push(`Adroite au tir : ${fmtPct(c.pctTir)} de réussite`); else if(low(r)) W.push(`Maladroite au tir : ${fmtPct(c.pctTir)} de réussite`); }
  if(c.pctArret!=null){ r=rk("pctArret"); if(top(r)) F.push(`Gardiens performants : ${fmtPct(c.pctArret)} d'arrêts`); else if(low(r)) W.push(`Peu d'arrêts : ${fmtPct(c.pctArret)}`); }
  r=rk("excl"); const ex=fmt1(c.excl/nb);
  if(top(r)) F.push(`Équipe disciplinée : ${ex} exclusion${c.excl/nb>=2?"s":""} par match`); else if(low(r)) W.push(`Beaucoup d'exclusions (${ex} par match) : des supériorités à exploiter`);
  if(c.num&&c.num.sup.n>=2){ const v=perP(c.num.sup); r=rk("sup"); if(top(r)&&v>0) F.push(`Efficace en supériorité numérique (${sign1(v)} par 2 min)`); else if(low(r)) W.push(`Peu efficace en supériorité numérique (${sign1(v)} par 2 min)`); }
  if(c.num&&c.num.inf.n>=2){ const v=perP(c.num.inf); r=rk("inf"); if(top(r)&&v>=0) F.push(`Solide en infériorité numérique (${sign1(v)} par 2 min)`); else if(low(r)&&v<0) W.push(`Souffre en infériorité numérique (${sign1(v)} par 2 min)`); }
  if(D.cal.some(m=>m.res)){ const v=venueRec(name,kind), ou=kind==="dom"?"à domicile":"à l'extérieur";
    if(v.j>=2&&v.d===0) F.push(`Invaincue ${ou} (${recTxt(v)})`); else if(v.j>=2&&v.v===0) W.push(`Aucune victoire ${ou} (${recTxt(v)})`); }
  if(X.streak){ if(X.streak.k==="good"&&/suite|Invaincu/.test(X.streak.t)) F.push(`En forme : ${X.streak.t.toLowerCase()}`); else if(X.streak.k==="bad"&&/suite|Sans/.test(X.streak.t)) W.push(`En difficulté : ${X.streak.t.toLowerCase()}`); }
  const ps=D.players.filter(p=>p.club===name).sort(scorerSort), tot=ps.reduce((a,p)=>a+p.buts,0);
  if(ps[0]&&tot){ const sh=ps[0].buts/tot; I.push(`${pName(ps[0].name)} marque ${fmtPct(sh)} des buts de l'équipe${sh>=.3?" : attaque très dépendante":""}`); }
  if(ps[0]&&ps[0].sh&&ps[0].tirs>ps[0].buts) I.push(`Ses tirs manqués : ${Math.min(ps[0].ta,ps[0].tirs-ps[0].buts)} arrêté${ps[0].ta>1?"s":""}, ${Math.max(0,ps[0].tirs-ps[0].buts-ps[0].ta)} hors cadre`);
  const b7=ps.filter(p=>p.b7>0).sort((a,b)=>b.b7-a.b7)[0]; if(b7) I.push(`Aux 7 m : ${pName(b7.name)} (${b7.b7} marqué${b7.b7>1?"s":""})`);
  const k=D.keepers.filter(k=>k.club===name&&k.matchs>0).sort((a,b)=>b.arrets-a.arrets)[0];
  if(k) I.push(`${G_("Le gardien","La gardienne")} : ${pName(k.name)}, ${fmt1(k.arrets/k.matchs)} arrêts par match`);
  const last=X.gs.slice(-3).reverse().map(g=>`${resOf(g)==="V"?"victoire":resOf(g)==="N"?"nul":"défaite"} ${g.bp}-${g.bc} contre ${shortClub(g.adv||"?")}`);
  if(last.length) I.push(`Derniers matchs : ${last.join(", ")}`);
  const ul=(cls,t,a)=>a.length?`<h3 class="${cls}">${t}</h3><ul>${a.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:"";
  return `<div class="fiche"><div class="fiche-h">${logoHTML(name,32)}<b>${esc(name)}</b></div>${ul("good","Points forts",F)}${ul("bad","Points faibles",W)}${ul("info","À savoir",I)}
    ${!F.length&&!W.length?`<p class="note" style="margin:6px 0 0">Pas de point saillant : équipe dans la moyenne de la poule sur toutes les statistiques.</p>`:""}</div>`;
}
// section repliée par défaut : on touche le titre pour l'ouvrir
const foldH2=(html,resume="",titre)=>{ const x=html.match(/^\s*<h2>([\s\S]*?)<\/h2>([\s\S]*)$/); return x?fold(titre||x[1],x[2],resume):html; };   // bloc « <h2>titre</h2>contenu » replié
const fold=(t,body,resume="",tip="")=>`<details class="fold"><summary><h2>${t}${tip}</h2>${resume?`<span class="fs">${resume}</span>`:""}</summary>${body}</details>`;
function fichesHTML(m){
  const mine=m.home===MY_TEAM||m.away===MY_TEAM;
  if(mine){ const adv=m.home===MY_TEAM?m.away:m.home; return fold("Fiche adversaire",ficheHTML(adv,adv===m.home?"dom":"ext"),esc(shortClub(adv)))+fold("Notre fiche",ficheHTML(MY_TEAM,MY_TEAM===m.home?"dom":"ext"),esc(shortClub(MY_TEAM))); }
  return fold("Fiches des équipes",ficheHTML(m.home,"dom")+ficheHTML(m.away,"ext"));
}

/* ============ RECHERCHE ============ */
function openSearch(){
  if(!D) return;
  openSheet(`<div class="qbar"><input id="q" type="search" placeholder="${G_("Joueur","Joueuse")} ou club" autocomplete="off" enterkeyhint="search"><button data-close>Fermer</button></div><div id="qres" class="list"></div>`,true);
  setTimeout(()=>{const q=document.getElementById("q"); if(q) q.focus();},250);
}
function searchResults(v){
  const q=norm(v); if(q.length<2) return "";
  const ws=q.split(/\s+/), hit=t=>ws.every(w=>norm(t).includes(w));
  const cs=D.clubs.filter(c=>hit(c.name)).slice(0,6), ps=D.players.filter(p=>hit(p.name)).sort(scorerSort).slice(0,15);
  const ks=D.keepers.filter(k=>k.matchs>0&&hit(k.name)&&!ps.some(p=>p.club===k.club&&norm(p.name)===norm(k.name))).slice(0,6);
  if(!cs.length&&!ps.length&&!ks.length) return `<div class="empty">Aucun résultat.</div>`;
  return cs.map(c=>{const st=D.standings.find(x=>x.club===c.name);return `<button class="row" data-go="club/${slug(c.name)}">${logoHTML(c.name,32)}<span class="who"><span class="n">${esc(c.name)}</span><span class="c">Club${st?`, ${st.rank}e, ${st.pts} pts`:""}</span></span><span class="go">›</span></button>`;}).join("")
    +ps.map(p=>`<button class="row" data-player="${esc(p.club+"|"+p.name)}"><span class="who"><span class="n">${nameHTML(p.name)}</span><span class="c">${esc(shortClub(p.club))}, ${p.buts} but${p.buts>1?"s":""}</span></span><span class="go">›</span></button>`).join("")
    +ks.map(k=>`<button class="row" data-go="club/${slug(k.club)}"><span class="who"><span class="n">${nameHTML(k.name)}</span><span class="c">${esc(shortClub(k.club))}, ${k.arrets} arrêts</span></span><span class="go">›</span></button>`).join("");
}
document.addEventListener("input",e=>{ if(e.target&&e.target.id==="q"){ const r=document.getElementById("qres"); if(r) r.innerHTML=searchResults(e.target.value); } });

/* ============ FICHE JOUEUR ============ */
const sheet=document.getElementById("sheet"),bg=document.getElementById("sheetBg");
function openSheet(h,top){sheet.classList.toggle("full",!!top);sheet.innerHTML=`<div class="grip"></div>`+h;sheet.classList.add("open");bg.classList.add("open");}
function closeSheet(){sheet.classList.remove("open");bg.classList.remove("open");}
bg.onclick=closeSheet;
function playerSheet(p){
  p=D.players.find(x=>x.club===p.club&&x.name===p.name)||p;   // fiche ouverte depuis une liste classée (copie)
  const rc=[...D.players].sort(scorerSort).indexOf(p)+1, mates=D.players.filter(x=>x.club===p.club).sort(scorerSort), rt=mates.indexOf(p)+1;
  openSheet(`<h3>${nameHTML(p.name)}</h3><p class="c">${esc(p.club)}</p><div class="stats">
    <div class="stat"><div class="num">${p.buts}</div><div class="l">Buts</div></div>
    <div class="stat"><div class="num">${fmtPct(pct(p.buts,p.tirs))}</div><div class="l">Réussite au tir (${p.tirs} tirs)</div></div>
    <div class="stat"><div class="num">${ordM(rc)}</div><div class="l">${G_("Buteur","Buteuse")} du championnat</div></div>
    <div class="stat"><div class="num">${ordM(rt)}</div><div class="l">${G_("Buteur","Buteuse")} de l'équipe</div></div>
    <div class="stat"><div class="num">${p.excl}</div><div class="l">Exclusions 2 min</div></div>
    <div class="stat"><div class="num">${fmtPct(pct(p.buts,mates.reduce((s,x)=>s+x.buts,0)))}</div><div class="l">Part des buts de l'équipe</div></div>
    ${D.hasM?`<div class="stat"><div class="num">${p.b7}</div><div class="l">Buts sur 7 m</div></div>`:""}${p.red?`<div class="stat"><div class="num">${p.red}</div><div class="l">Carton${p.red>1?"s":""} rouge${p.red>1?"s":""}</div></div>`:""}
    ${p.m?`<div class="stat"><div class="num">${p.m}</div><div class="l">Matchs joués</div></div><div class="stat"><div class="num">${fmt1(p.buts/p.m)}</div><div class="l">Buts par match</div></div>`:""}
    ${(()=>{ const o=noteMoy(p.club,p.name); return o?`<div class="stat"><div class="num">${fmt1(o.sai)}</div><div class="l">Note de saison (${o.n} match${o.n>1?"s":""})${tipI(`Moitié moyenne des notes (${fmt1(o.avg)}), pour que les très bons et très mauvais matchs comptent, moitié note médiane (${fmt1(o.med)}), pour récompenser la régularité : ${fmt1(o.brut)}. Ajustée selon les matchs manqués : rien si tu as joué autant de matchs que le plus assidu ; sinon la note est un peu ramenée vers 5,5 pour chaque match manqué, car elle est moins significative.`)}</div></div>`:""; })()}
  </div>${shotsHTML(p)}${evoPlayerHTML(p)}${playerMatchesHTML(p)}${noteTip(`Stats individuelles hors journées non détaillées.`)}`);
}


/* ============ NOTES DES JOUEURS (sur 10, par match) ============
   Calculées à partir des feuilles de match seulement : buts, tirs, 7 m, exclusions, déroulé minute par minute.
   La défense, les passes et le temps de jeu ne figurent pas sur les feuilles : un joueur avec trop peu d'actions
   n'est pas noté (« nn »), plutôt que de recevoir une note qui ne voudrait rien dire.
   Joueurs de champ : base 5, + buts (un 7 m compte moins), - tirs manqués, + buts dans les moments chauds
   (15 dernières minutes avec 3 buts d'écart ou moins), - exclusions et carton rouge, petit bonus selon le résultat.
   Gardiens : % d'arrêts comparé à la moyenne du championnat (plus il y a de tirs, plus ce % compte, jusqu'à 25 tirs, un match normal ; au-delà, aucun bonus au volume).
   Avec le déroulé, chaque but encaissé est attribué au gardien qui était dans le but à ce moment-là ;
   Déroulé : bonus pour un but qui fait passer devant ou égaliser (plus fort en fin de match), qui casse une série
   adverse ou entretient la sienne ; une exclusion pendant laquelle l'équipe encaisse coûte davantage. */
const NOTE_CACHE=new Map(); let NOTE_AT=null;
function ncache(){ if(NOTE_AT!==D.at){ NOTE_CACHE.clear(); NOTE_AT=D.at; } return NOTE_CACHE; }   // vidé à chaque rechargement des données
const NOTE_P={fb:4.8,fa:5.4,fs:5.6,gb:5.25,ga:4.8,gs:3.88,gv:3.4,cap:25,rv:0.2};   // 22/11/2026 : haut de l'échelle ouvert (gardien : 30 % ≈ 5,5 ; 40 % ≈ 7,5 ; 50 % ≈ 8,5-9 ; 60 % et plus ≈ 9,5-10)   // cap : au-delà de 25 tirs (un match normal), plus de tirs ne rapporte plus rien ;   // gv : gardiens notés sur le % d'arrêts (15/11/2026, avant : arrêts au-dessus de la moyenne, qui avantageait les gardiens très sollicités)   // base, amplitude et douceur de l'échelle (champ, gardiens)
function noteArrondi(x){ return Math.round(Math.max(2,Math.min(10,x))*10)/10; }   // au dixième
function moyArretsChamp(){
  if(ncache().has("pct")) return ncache().get("pct");
  let a=0,b=0; D.cal.filter(m=>m.res&&m.info&&m.info.ev).forEach(m=>{ const ev=m.info.ev;
    ["h","a"].forEach(s=>{ const sv=ev.filter(e=>e.c==="A"&&e.s===s).length; if(sv&&ev.some(e=>e.n)){ a+=sv; b+=sv+(s==="h"?m.res.a:m.res.h); } }); });
  const p=b?a/b:0.3; ncache().set("pct",p); return p;
}
function forceEquipes(){
  const C=ncache(); if(C.has("force")) return C.get("force");
  const T={}; const t=c=>T[c]||(T[c]={m:0,gf:0,ga:0,cadF:0,butsF:0});
  D.cal.filter(m=>m.res).forEach(m=>{ const ev=(m.info&&m.info.ev)||[], named=ev.some(e=>e.n);
    [["h",m.home,m.res.h,m.res.a],["a",m.away,m.res.a,m.res.h]].forEach(([s,c,f,a])=>{ const x=t(c); x.m++; x.gf+=f; x.ga+=a;
      if(named){ const svAdv=ev.filter(e=>e.c==="A"&&e.s!==s).length; x.butsF+=f; x.cadF+=f+svAdv; } }); });
  const L=Object.values(T), gaL=L.reduce((a,x)=>a+x.ga,0)/Math.max(1,L.reduce((a,x)=>a+x.m,0));
  const conv=L.reduce((a,x)=>a+x.butsF,0)/Math.max(1,L.reduce((a,x)=>a+x.cadF,0));
  const r={T,gaL,conv}; C.set("force",r); return r;
}
// coefficient de difficulté pour un buteur : défense de l'adversaire comparée à la moyenne (bornée)
function coefDefAdv(adv){ const F=forceEquipes(), x=F.T[adv]; if(!x||x.m<2) return 1; return Math.max(0.9,Math.min(1.1,1+0.4*(F.gaL/(x.ga/x.m)-1))); }   // effet volontairement modéré (± 10 % au plus)
// % d'arrêts attendu face à cet adversaire : moitié moyenne du championnat, moitié réussite de cet adversaire au tir
function pctAttendu(adv,pct){ const F=forceEquipes(), x=F.T[adv]; if(!x||x.cadF<40) return pct; return 0.75*pct+0.25*(1-x.butsF/x.cadF); }   // effet volontairement modéré
function noteWhyEnd(why,res,force,raw){   // détail d'une note : [libellé, valeur, compte dans le total ?]
  if(res) why.push([res>0.1?"Victoire":res<0?"Défaite":"Match nul",res,1]);
  if(force) why.push([force>0?"Adversaire du haut de tableau":"Adversaire du bas de tableau",force,1]);
  return {rows:why,raw};
}
function notesMatch(m){
  if(!m||!m.res) return null;
  const k="m|"+m.j+"|"+m.home; if(ncache().has(k)) return ncache().get(k);
  const I=m.info||{}, ev=(I.ev||[]).slice().sort((x,y)=>x.t-y.t), named=ev.some(e=>e.n), pj=m.cup?m.pj:D.evo?D.evo.pj:{}, ji=m.cup?0:m.j-1, out={h:[],a:[]};   // coupe : stats du match lues sur sa feuille (m.pj), hors championnat
  const isG=e=>e.c==="B"||e.c==="P";
  // ---- déroulé : poids de chaque but selon le moment et le score
  // passer devant, égaliser, casser une série adverse, prolonger sa propre série, marquer dans le money time
  const imp=new Map(), tag=new Map(), add=(map,key,v)=>map.set(key,(map.get(key)||0)+v);
  const gkImp=new Map(), exImp=new Map();
  let sc={h:0,a:0}, run={s:null,n:0};
  ev.forEach(e=>{
    const o=e.s==="h"?"a":"h", w=Math.max(0.25,e.t/3600), late=e.t>=2700&&Math.abs(sc.h-sc.a)<=3;   // les 15 dernières minutes d'un match serré
    if(isG(e)){
      if(e.n){ const key=e.s+"|"+nnP(e.n), d=sc[e.s]-sc[o]; let v=0;
        if(d===0){ v+=0.35*w; add(tag,key+"|dev",1); }             // passe devant
        else if(d===-1){ v+=0.3*w; add(tag,key+"|ega",1); }        // égalise
        if(run.s===o&&run.n>=3){ v+=0.3; add(tag,key+"|stop",1); } // casse une série adverse de 3 buts ou plus
        else if(run.s===e.s&&run.n>=2) v+=0.1;                       // entretient la dynamique
        if(late){ v+=0.3; add(tag,key+"|chaud",1); }
        add(imp,key,v); }
      run=run.s===e.s?{s:e.s,n:run.n+1}:{s:e.s,n:1}; sc[e.s]++;
    } else if(e.c==="A"&&e.n){ const key=e.s+"|"+nnP(e.n); let v=0;
      if(late) v+=0.15;                                              // arrêt dans le money time
      if(run.s===o&&run.n>=3) v+=0.1;                                // arrêt qui coupe une série adverse
      add(gkImp,key,v);
    } else if(e.c==="X"&&e.n){ const key=e.s+"|"+nnP(e.n);
      const pend=ev.filter(g=>isG(g)&&g.t>e.t&&g.t<=e.t+120), diff=pend.filter(g=>g.s===o).length-pend.filter(g=>g.s===e.s).length;
      const cx=-(diff>0?0.15*diff:0)-(late?0.2:0); add(imp,key,cx); add(exImp,key,cx); }             // une exclusion qui coûte des buts pèse plus
  });
  const pct=moyArretsChamp();
  ["h","a"].forEach(s=>{
    const club=s==="h"?m.home:m.away, my=s==="h"?m.res.h:m.res.a, op=s==="h"?m.res.a:m.res.h;
    const res=my>op?NOTE_P.rv:my<op?-NOTE_P.rv:0;      // bonus de victoire / malus de défaite, volontairement modéré
    const force=0, adv=s==="h"?m.away:m.home, sup=m.cup&&cupPlusFort(adv), cD=sup?1.1:coefDefAdv(adv), pA=pctAttendu(adv,pct)-(sup?0.03:0);   // coupe : adversaire d'une division au-dessus (config.js, coupePlusForts)   // force de l'adversaire : coefficient sur les buts, % d'arrêts attendu
    // ---- gardiens : buts encaissés attribués au gardien en place
    const gk=new Map(); const svs=ev.filter(e=>e.c==="A"&&e.s===s&&e.n);
    svs.forEach(e=>{ const n=nnP(e.n); if(!gk.has(n)) gk.set(n,{name:e.n,sv:0,conc:0,est:0}); gk.get(n).sv++; });
    // arrêts sans nom sur la feuille : attribués au gardien qui était dans le but (celui de l'arrêt nommé le plus proche)
    if(svs.length) ev.filter(e=>e.c==="A"&&e.s===s&&!e.n).forEach(u=>{ let best=null,dt=1e9; svs.forEach(e=>{ const d=Math.abs(e.t-u.t); if(d<dt){dt=d;best=e;} }); if(best){ const g=gk.get(nnP(best.n)); g.sv++; g.est++; } });
    const conc=ev.filter(e=>isG(e)&&e.s!==s);
    // correction manuelle (config.js, relaisGardiens) : gardien entré en cours de match, sans arrêt sur la feuille
    const rl=(APP.relaisGardiens||[]).find(r=>r.j===m.j&&(r.club||MY_TEAM)===club), rlN=rl?nnP(rl.nom):null, rlT=rl?rl.minute*60:0;
    if(rl&&!gk.has(rlN)) gk.set(rlN,{name:rl.nom,sv:0,conc:0,est:0,relais:true});
    if(gk.size){
      conc.forEach(g=>{
        if(rl&&g.t>=rlT){ gk.get(rlN).conc++; return; }
        let best=null,dt=1e9; svs.forEach(e=>{ if(rl&&nnP(e.n)===rlN) return; const d=Math.abs(e.t-g.t)+(e.t>g.t?30:0); if(d<dt){dt=d;best=e;} });
        if(best) gk.get(nnP(best.n)).conc++; });
      gk.forEach((g,n)=>{ if(!g.relais&&g.sv<3&&gk.size>1&&g.sv<g.conc/4) return;      // joueur de champ passé dans le but un instant
        const tirs=g.sv+g.conc, ecartPct=tirs?NOTE_P.gv*(g.sv/tirs-pA)*Math.sqrt(NOTE_P.cap?Math.min(tirs,NOTE_P.cap):tirs):0, pts=ecartPct+(gkImp.get(s+"|"+n)||0);   // % d'arrêts comparé à la moyenne ; le nombre de tirs ne fait que rendre ce % plus ou moins fiable
        const act=NOTE_P.ga*Math.tanh(pts/NOTE_P.gs), raw=NOTE_P.gb+act+res+force, note=noteArrondi(raw), gi=gkImp.get(s+"|"+n)||0;
        const why=[["Base",NOTE_P.gb,1],
          [`${fmtPct(tirs?g.sv/tirs:0)} d'arrêts (${g.sv} sur ${tirs} tirs${g.est?`, dont ${g.est} arrêt${g.est>1?"s":""} sans nom sur la feuille, attribué${g.est>1?"s":""} au gardien en place`:""}), contre ${fmtPct(pA)} attendus face à ${shortClub(adv)} (${sup?`moyenne du championnat ${fmtPct(pct)}, moins 3 points : adversaire d'une division au-dessus`:`moyenne du championnat ${fmtPct(pct)}, légèrement ajustée à la réussite au tir de cet adversaire`})`,ecartPct,0]];
        if(gi) why.push(["Arrêts dans les moments chauds ou qui coupent une série adverse",gi,0]);
        why.push(["Bilan des arrêts, ramené sur la note",act,1]);
        out[s].push({name:g.name,club,gk:true,note,sv:g.sv,est:g.est||0,conc:g.conc,pct:tirs?g.sv/tirs:null,why:noteWhyEnd(why,res,force,raw)}); });
    }
    // ---- joueurs de champ
    Object.entries(pj).forEach(([key,d])=>{
      if(!key.startsWith(club+"|")) return; const name=key.slice(club.length+1);
      if(norm(name)===PLACEHOLDER) return;
      const b=d.b[ji], t=d.t[ji]; if(b==null&&t==null) return;
      const n=nnP(name); if(out[s].some(x=>x.gk&&nnP(x.name)===n)) return;
      const evs=ev.filter(e=>e.s===s&&e.n&&nnP(e.n)===n);
      const p7=(I.m7||[]).filter(x=>x.club===club&&nnP(x.nom)===n).reduce((a,x)=>a+x.n,0);
      const ex=evs.filter(e=>e.c==="X").length, red=evs.some(e=>e.c==="R");
      const sansTirs=t==null&&b>0&&!Object.entries(pj).some(([k2,d2])=>k2.startsWith(club+"|")&&d2.t[ji]!=null);   // feuille sans les tirs de l'équipe
      const bb=b||0, tt=t&&t>=bb?t:null, miss=tt!=null?tt-bb:sansTirs?Math.round(bb/0.6)-bb:0, kk=s+"|"+n;
      const actions=(tt!=null?tt:bb)+ex+(red?1:0);
      if(actions<2) { out[s].push({name,club,note:null,b:bb,t:tt,ex}); return; }
      const eff=tt!=null&&tt>=4?(bb/tt-0.6)*Math.min(tt,10)*0.12:0;   // réussite, d'autant plus parlante que le volume est gros
      const pts=cD*(0.45*(bb-p7)+0.25*p7)-0.2*miss+eff+(imp.get(kk)||0);
      const act=NOTE_P.fa*Math.tanh(pts/NOTE_P.fs), fo=pts>0?force:0, raw=NOTE_P.fb+act-0.4*ex-(red?1.5:0)+res+fo, note=noteArrondi(raw);
      const tg=x=>tag.get(kk+"|"+x)||0;
      const why=[["Base",NOTE_P.fb,1]], pl=(n,w)=>n+" "+w+(n>1?"s":"");
      if(bb-p7) why.push([pl(bb-p7,"but")+(p7?" dans le jeu":""),0.45*(bb-p7),0]);
      if(p7) why.push([pl(p7,"but")+" sur 7 m",0.25*p7,0]);
      if(cD!==1&&bb) why.push([sup?`${shortClub(adv)} joue une division au-dessus : buts comptés à ${Math.round(cD*100)} %`:`Défense de ${shortClub(adv)} ${cD>1?"plus solide":"plus faible"} que la moyenne : buts comptés à ${Math.round(cD*100)} %`,(cD-1)*(0.45*(bb-p7)+0.25*p7),0]);
      if(miss) why.push([pl(miss,"tir")+" "+(miss>1?"manqués":"manqué")+(sansTirs?" (estimés : tirs absents de la feuille, réussite moyenne de 60 % supposée)":""),-0.2*miss,0]);
      if(eff) why.push([`Réussite au tir de ${fmtPct(bb/tt)} sur ${tt} tirs (référence 60 %)`,eff,0]);
      const ig=(imp.get(kk)||0)-(exImp.get(kk)||0), ix=exImp.get(kk)||0;
      if(ig){ const d=[tg("dev")&&pl(tg("dev"),"but")+" qui fait passer devant",tg("ega")&&pl(tg("ega"),"but")+" "+(tg("ega")>1?"égalisateurs":"égalisateur"),tg("stop")&&pl(tg("stop"),"but")+" qui casse une série adverse",tg("chaud")&&pl(tg("chaud"),"but")+" dans les 15 dernières minutes serrées"].filter(Boolean);
        why.push(["Déroulé : "+(d.length?d.join(", "):"buts qui entretiennent une série"),ig,0]); }
      else if(bb) why.push(["Déroulé : aucun but décisif (pas d'égalisation, pas de passage devant, pas de fin de match serrée)",0,0]);
      if(ix) why.push(["Exclusion pendant laquelle l'équipe encaisse ou en fin de match serrée",ix,0]);
      why.push(["Bilan des actions, ramené sur la note",act,1]);
      if(ex) why.push([pl(ex,"exclusion")+" de 2 min",-0.4*ex,1]);
      if(red) why.push(["Carton rouge",-1.5,1]);
      out[s].push({name,club,note,b:bb,t:tt,p7,ex,red,hot:tg("chaud"),dev:tg("dev"),ega:tg("ega"),stop:tg("stop"),why:noteWhyEnd(why,res,fo,raw)});
    });
    out[s].sort((x,y)=>(y.note??-1)-(x.note??-1)||(y.b||0)-(x.b||0));
  });
  out.ok=named; ncache().set(k,out); return out;
}
function septJournee(j){
  const all=[]; D.cal.filter(m=>m.j===j&&m.res).forEach(m=>{ const n=notesMatch(m); if(n&&n.ok) ["h","a"].forEach(s=>n[s].forEach(p=>{ if(p.note!=null) all.push({...p,m}); })); });
  const gk=all.filter(p=>p.gk).sort((a,b)=>b.note-a.note||(b.pct||0)-(a.pct||0))[0];
  const ch=all.filter(p=>!p.gk).sort((a,b)=>b.note-a.note||b.b-a.b).slice(0,6);
  return {gk,ch,top:[gk,...ch].filter(Boolean).sort((a,b)=>b.note-a.note)[0]};
}

/* ---- affichage des notes ---- */
const NOTE_AVERT=`Note sur 10 calculée uniquement à partir des feuilles de match : buts, tirs, 7 m, exclusions, arrêts et déroulé du match (un but qui fait passer devant, égalise ou casse une série adverse compte davantage). La défense, les passes décisives et le temps de jeu n'y figurent pas : la note ne reflète pas tout le match.`;
const fmtN=x=>x==null?"nn":String(Math.round(x*10)/10).replace(".",",");
const ntB=x=>`<span class="nt${x==null?" nn":x>=7.5?" hi":x<=4?" lo":""}">${fmtN(x)}</span>`;
function noteWho(p){
  if(p.gk){ const k=D.keepers.find(k=>k.club===p.club&&nnP(k.name)===nnP(p.name)); return k?{attr:`data-keeper="${esc(k.club+"|"+k.name)}"`,name:k.name}:{attr:"",name:p.name}; }
  const q=D.players.find(x=>x.club===p.club&&x.name===p.name)||D.players.find(x=>x.club===p.club&&nnP(x.name)===nnP(p.name));
  return q?{attr:`data-player="${esc(q.club+"|"+q.name)}"`,name:q.name}:{attr:"",name:p.name};
}
const noteDet=p=>p.gk?`${p.sv} arrêt${p.sv>1?"s":""} sur ${p.sv+p.conc} tirs`:`${p.b} but${p.b>1?"s":""}${p.t!=null?" sur "+p.t+" tirs":""}`;
function notesSaison(){
  const C=ncache(); if(C.has("saison")) return C.get("saison");
  const by=new Map(), Js=new Set();
  D.cal.filter(m=>m.res).sort((a,b)=>a.j-b.j).forEach(m=>{ const n=notesMatch(m); if(!n||!n.ok) return; Js.add(m.j);
    ["h","a"].forEach(s=>n[s].forEach(p=>{ if(p.note==null) return; const k=p.club+"|"+nnP(p.name);
      if(!by.has(k)) by.set(k,{club:p.club,name:p.name,gk:0,L:[]}); const o=by.get(k); o.L.push({j:m.j,m,note:p.note,p}); if(p.gk) o.gk++; })); });
  const all=[...by.values()].map(o=>{ const sum=o.L.reduce((s,x)=>s+x.note,0);
    // note de saison : moitié moyenne (les très bons et très mauvais matchs comptent), moitié médiane (la régularité compte)
    const v=o.L.map(x=>x.note).sort((a,b)=>a-b), k=v.length, med=k%2?v[(k-1)/2]:(v[k/2-1]+v[k/2])/2, avg=sum/k, sai=(avg+med)/2;
    const isGk=o.gk*2>k; let saiF=sai, cum=null;
    if(isGk){ const sv=o.L.reduce((a,x)=>a+(x.p.sv||0),0), ti=o.L.reduce((a,x)=>a+(x.p.sv||0)+(x.p.conc||0),0);
      if(ti){ const pts=NOTE_P.gv*(sv/ti-moyArretsChamp())*Math.sqrt(Math.min(ti,NOTE_P.cap||25)); cum={sv,ti,note:NOTE_P.gb+NOTE_P.ga*Math.tanh(pts/NOTE_P.gs)}; saiF=(sai+cum.note)/2; } }   // gardiens : le % cumulé est plus fiable qu'une moyenne de matchs
    return {...o,gk:isGk,n:k,avg,med,brut:saiF,cum}; });
  // note de saison affichée : ajustée au nombre de matchs manqués par rapport au plus assidu (un demi-match fictif à 5,5 par match manqué).
  // Gardiens : les matchs comptent par rapport au gardien qui en a joué le plus (un gardien ne joue presque jamais tous les matchs).
  const maxCh=Math.max(1,...all.filter(o=>!o.gk).map(o=>o.n)), maxGk=Math.max(1,...all.filter(o=>o.gk).map(o=>o.n));
  all.forEach(o=>{ o.nEff=o.gk?Math.min(maxCh,o.n*maxCh/maxGk):o.n; const man=Math.max(0,maxCh-o.nEff)*0.5; o.sai=(o.brut*o.nEff+5.5*man)/(o.nEff+man); o.idx=o.sai; });   // pas de décote à participation maximale ; un demi-match fictif à 5,5 par match manqué
  const r={all,nJ:Js.size,js:[...Js].sort((a,b)=>a-b),min:Math.max(1,Math.min(3,Math.ceil(Js.size/2)))}; C.set("saison",r); return r;
}
function noteDe(club,name,j){ const m=D.cal.find(x=>x.j===j&&x.res&&(x.home===club||x.away===club)); if(!m) return null;
  const n=notesMatch(m); if(!n||!n.ok) return null; const p=n[m.home===club?"h":"a"].find(x=>nnP(x.name)===nnP(name)); return p?p:null; }
function noteMoy(club,name){ const o=notesSaison().all.find(x=>x.club===club&&nnP(x.name)===nnP(name)); return o||null; }
function noteRow(o,{rank=null,showClub=true,tag=true}={}){
  const w=noteWho(o);
  return `<button class="row${showClub&&o.club===MY_TEAM?" mine":""}" ${w.attr}>${rank!=null?`<span class="rank ${rank===1?"p1":""}">${rank}</span>`:""}
    <span class="who"><span class="n">${nameHTML(w.name)}${tag&&o.gk?` <small class="gk-t">${G_("gardien","gardienne")}</small>`:""}</span>
    <span class="c">${showClub?esc(shortClub(o.club))+", ":""}${o.n} match${o.n>1?"s":""} ${o.n>1?"notés":"noté"}, meilleure note ${fmtN(Math.max(...o.L.map(x=>x.note)))}</span>
    <span class="meter"><i style="width:${Math.round(10*o.sai)}%"></i></span></span>
    <span class="val"><span class="num">${fmt1(o.sai)}</span><span class="s">saison</span></span></button>`;
}
function septRow(p){
  const w=noteWho(p), m=p.m, adv=m.home===p.club?m.away:m.home;
  return `<button class="row${p.club===MY_TEAM?" mine":""}" ${w.attr}><span class="who"><span class="n">${nameHTML(w.name)}</span>
    <span class="c">${esc(shortClub(p.club))} ${m.home===p.club?"contre":"à"} ${esc(shortClub(adv))}, ${noteDet(p)}</span></span>
    <span class="val"><span class="num">${fmtN(p.note)}</span><span class="s">sur 10</span></span></button>`;
}
function septHTML(j){ const S=septJournee(j); if(!S.ch.length) return "";
  return `<div class="list">${S.gk?`<div class="nt-sub">${G_("Gardien","Gardienne")}</div>${septRow(S.gk)}`:""}<div class="nt-sub">${G_("Joueurs de champ","Joueuses de champ")}</div>${S.ch.map(septRow).join("")}</div>`; }
function septTxt(j){ const S=septJournee(j); if(!S.ch.length) return ""; const f=p=>`${nmFull(noteWho(p).name)} (${shortClub(p.club)}) ${fmtN(p.note)}`;
  return "Les 7 de la journée : "+(S.gk?G_("gardien ","gardienne ")+f(S.gk)+" ; ":"")+G_("joueurs de champ ","joueuses de champ ")+S.ch.map(f).join(", ")+"."; }
function pNotes(){
  const S=notesSaison();
  let h=viewSeg(SEG_JOUEURS,"notes");
  if(!S.nJ) return pageHead(G_("Joueurs","Joueuses"),false)+`<main>${h}<div class="empty">Les notes apparaîtront avec les premières feuilles de match détaillées.</div>${stamp()}</main>`;
  const GB=G_("Gardiens","Gardiennes"), CH=G_("Joueurs de champ","Joueuses de champ");
  h+=chips("notes",[["top",CH],["gb",GB],["club","Par club"],["sept","Les 7 de la journée"]]);
  const pool=S.all.filter(o=>o.n>=S.min), srt=(a,b)=>b.sai-a.sai||b.n-a.n, fC=pool.filter(o=>!o.gk), fG=pool.filter(o=>o.gk);
  const crit=`Note de saison : moitié moyenne des notes (les très bons et très mauvais matchs comptent), moitié note médiane (la régularité compte), puis ajustée selon les matchs manqués par rapport au plus assidu : un peu ramenée vers 5,5 pour chaque match manqué, car moins significative. ${S.min>1?`${cap1(G_("joueurs","joueuses"))} ${G_("notés","notées")} sur au moins ${S.min} matchs.`:""}`;
  if(ui.notes==="top"||ui.notes==="gb"){
    const gb=ui.notes==="gb", top=ranked((gb?fG:fC).sort(srt).slice(0,gb?12:20),o=>o.idx.toFixed(3));
    h+=`<h2>${gb?`Top ${top.length} ${GB.toLowerCase()}`:`Top 20 ${CH.toLowerCase()}`}</h2>${top.length?`<div class="list">${top.map(o=>noteRow(o,{rank:o.rank,tag:false})).join("")}</div>`:`<div class="empty">Pas encore assez de matchs notés.</div>`}${noteTip(`${crit}${gb?` Les ${GB.toLowerCase()} sont ${G_("notés","notées")} sur leurs arrêts comparés à la moyenne du championnat, pas comparables directement aux ${CH.toLowerCase()}.`:""}`)}`;
  }else if(ui.notes==="club"){
    const rk=c=>{const s=D.standings.find(x=>x.club===c); return s?s.rank:99;};
    h+=[...D.clubs].sort((a,b)=>rk(a.name)-rk(b.name)).map(c=>{ const L=fC.filter(o=>o.club===c.name).sort(srt).slice(0,3), K=fG.filter(o=>o.club===c.name).sort(srt).slice(0,1);
      return `<div class="list" style="margin-bottom:10px"><div class="lh">${logoHTML(c.name,32)}<b>${esc(c.name)}</b></div>
        <div class="nt-sub">Top 3 ${CH.toLowerCase()}</div>${L.length?L.map(o=>noteRow(o,{showClub:false,tag:false})).join(""):`<div class="empty">Pas encore assez de matchs notés.</div>`}
        <div class="nt-sub">${G_("Meilleur gardien","Meilleure gardienne")}</div>${K.length?K.map(o=>noteRow(o,{showClub:false,tag:false})).join(""):`<div class="empty">Pas encore assez de matchs notés.</div>`}</div>`; }).join("")
      +`${noteTip(`${crit}`)}`;
  }else{
    const j=S.js.includes(+ui.septj)?+ui.septj:S.js[S.js.length-1];
    h+=chips("septj",S.js.map(x=>[String(x),"J"+x])).replace(new RegExp(`data-v="${j}" aria-pressed="false"`),`data-v="${j}" aria-pressed="true"`);
    h+=septHTML(j)+`${noteTip(`${cap1(G_("le meilleur gardien","la meilleure gardienne"))} et les six meilleures notes ${G_("de joueurs de champ","de joueuses de champ")} de la journée, tous clubs confondus.`)}`;
  }
  h+=`${noteTip(`${NOTE_AVERT} « nn » : trop peu d'actions sur la feuille pour noter.`)}`;
  return pageHead(G_("Joueurs","Joueuses"),false)+`<main>${h}${stamp()}</main>`;
}
function notesMatchHTML(m){
  const n=notesMatch(m); if(!n||!n.ok) return "";
  const r=(p,s,i)=>{ const w=noteWho(p); return `<button class="mini-row" data-ntx="${m.j}|${esc(m.home)}|${s}|${i}"><span>${esc(pName(w.name))}</span>${ntB(p.note)}</button>`; };
  const col=s=>{ const R=p=>r(p,s,n[s].indexOf(p)); const G=n[s].filter(p=>p.gk), C=n[s].filter(p=>!p.gk);
    return `<div class="list mini">${G.length?`<div class="nt-sub">${G_("Gardiens","Gardiennes")}</div>${G.map(R).join("")}`:""}<div class="nt-sub">Champ</div>${C.map(R).join("")}</div>`; };
  return `<h2>Notes du match${tipI(`Touchez un nom pour voir le détail de sa note. ${NOTE_AVERT} « nn » : trop peu d'actions pour noter.`)}</h2><div class="two">${col("h")}${col("a")}</div>`;
}
const fmtSg=x=>(x>0.004?"+":x<-0.004?"−":"")+String(Math.abs(Math.round(x*100)/100)).replace(".",",");
function noteSheet(m,p){
  const w=noteWho(p), adv=m.home===p.club?m.away:m.home, my=m.home===p.club?m.res.h:m.res.a, op=m.home===p.club?m.res.a:m.res.h;
  let h=`<h3>${nameHTML(w.name)}</h3><p class="c">${esc(shortClub(p.club))} ${m.home===p.club?"contre":"à"} ${esc(shortClub(adv))}, ${m.cup?esc(m.tour)+" de coupe":"J"+m.j}, ${my}-${op}</p>
    <div class="stats"><div class="stat"><div class="num">${fmtN(p.note)}</div><div class="l">Note sur 10</div></div><div class="stat"><div class="num">${p.gk?p.sv:p.b}</div><div class="l">${noteDet(p).replace(/^\d+ /,"")}</div></div></div>`;
  if(p.note==null) h+=`<p class="note">Pas de note : trop peu d'actions sur la feuille de match.${tipI("Moins de 2 actions sur la feuille de match (tirs, exclusions). Ce qui s'est passé en défense ou à la passe n'y figure pas : une note ne voudrait rien dire.")}</p>`;
  else if(p.why){ const R=p.why.rows;
    h+=`<h2>Pourquoi cette note</h2><div class="list">${R.map(([l,v,c])=>`<div class="mini-row nx${c?"":" sub"}"><span>${esc(l)}</span><b>${c&&l==="Base"?fmtN(Math.round(v*100)/100):fmtSg(v)}</b></div>`).join("")}
      <div class="mini-row nx tot"><span>Total ${String(Math.round(p.why.raw*100)/100).replace(".",",")}, arrondi au dixième${p.why.raw<2||p.why.raw>10?" et borné entre 2 et 10":""}</span><b>${fmtN(p.note)}</b></div></div>
      ${noteTip(`Les lignes en retrait sont des points d'action : leur somme est ramenée sur la note par une échelle qui s'adoucit aux extrêmes (beaucoup d'actions ne font pas monter la note sans fin).`)}`; }
  h+=`${noteTip(`${NOTE_AVERT}`)}${w.attr?`<button class="more" ${w.attr}>Fiche complète</button>`:""}`;
  openSheet(h);
}


