/* Stats Hand : À la une, enjeux, textes des articles, notifications.
   Code commun aux deux applis (garçons et filles) : modifier dans stats-hand seulement. */
/* ============ À LA UNE : un article par journée ============
   Résumé de toute la journée : résultats, surprise au regard des cotes, classement à l'issue de la journée,
   performances individuelles, focus sur notre équipe (avec le débrief de son match) et chiffre de la journée.
   Figé à la journée concernée : le classement et les totaux ne tiennent pas compte des journées suivantes. */
const UNE_KEY=APP.id+"-une-vus"; let UNE_SEEN=null;
function uneSeen(){ if(UNE_SEEN) return UNE_SEEN; let v=null; try{ v=localStorage.getItem(UNE_KEY); }catch(e){}
  try{ UNE_SEEN=v?new Set(JSON.parse(v)):null; }catch(e){ UNE_SEEN=null; }
  if(!UNE_SEEN){ UNE_SEEN=new Set(uneJs().map(uneKey)); uneSave(); }      // première visite : rien n'est « nouveau »
  return UNE_SEEN; }
function uneSave(){ try{ localStorage.setItem(UNE_KEY,JSON.stringify([...UNE_SEEN].slice(-200))); }catch(e){} }
const uneKey=j=>j+"|"+D.cal.filter(m=>m.j===j&&m.res).length;
const uneJs=()=>D&&D.cal?[...new Set(D.cal.filter(m=>m.res).map(m=>m.j))].sort((a,b)=>b-a):[];
const uneNew=j=>!uneSeen().has(uneKey(j));
function uneMark(j){ if(uneNew(j)){ UNE_SEEN.add(uneKey(j)); uneSave(); } }

const lc0=s=>/^(Sur|À|En|Côté|Depuis|Trois|Quatre|Deux|Cinq)(?=[\s,'])/.test(s)?s.charAt(0).toLowerCase()+s.slice(1):s;   // minuscule après « À noter, » sauf nom propre
/* ============ ENJEUX : ce qu'une journée change (classement, projection, suite du calendrier) ============
   Sert aux articles « À la une » et aux résumés de match. Tout est figé à la journée : un vieil article reste juste. */
const ENJ={};
function enjeux(j){
  const key=D.at+"|"+j; if(ENJ[key]) return ENJ[key];
  const RH=D.evo?D.evo.rankHist:{}, games=D.evo?D.evo.games:[], teams=Object.keys(RH);
  const pts=(c,jj)=>games.filter(g=>g.club===c&&g.j<=jj).reduce((s,g)=>s+(g.bp>g.bc?3:g.bp===g.bc?2:1),0);
  const rk=(c,jj)=>jj>=1&&RH[c]?RH[c][jj-1]||null:null;
  const nJ=Math.max(0,...D.cal.map(m=>m.j)), ms=D.cal.filter(m=>m.j===j), complete=ms.length&&ms.every(m=>m.res);
  const row=c=>{ const m=ms.find(x=>x.home===c||x.away===c), g=games.find(x=>x.club===c&&x.j===j);
    return {club:c,pB:pts(c,j-1),pA:pts(c,j),rB:rk(c,j-1),rA:rk(c,j),m,res:g?(g.bp>g.bc?"V":g.bp===g.bc?"N":"D"):null,adv:m?(m.home===c?m.away:m.home):null}; };
  const rows=teams.map(row).sort((a,b)=>(a.rA||99)-(b.rA||99));
  // projections avant / après la journée (tirages moins nombreux que l'écran Projection : assez pour des tendances)
  let pA=null,pB=null;
  if(complete&&j>=3){ try{ pA=projection(j,2000); pB=projection(j-1,2000); }catch(e){} if(pA&&!pA.rest) pA=pB=null; }
  const pr=(P,c)=>P?P.rows.find(r=>r.club===c):null;
  rows.forEach(r=>{ const a=pr(pA,r.club), b=pr(pB,r.club); r.t1A=a?a.p1:null; r.t1B=b?b.p1:null; r.t3A=a?a.top3:null; r.t3B=b?b.top3:null; r.lastA=a?a.last:null; });
  const next=D.cal.filter(m=>m.j===j+1&&!(m.res&&!complete));
  return ENJ[key]={j,nJ,rows,complete,next,by:c=>rows.find(r=>r.club===c)};
}
// petites tournures communes
const pctE=p=>p>=0.995?"plus de 99 %":p<0.01?"moins de 1 %":Math.round(p*100)+" %";
const ptsE=n=>plurE(Math.abs(n),"point");
/* Numéro de l'endroit du code qui demande une variante : chaque phrase-type tourne de façon régulière d'une journée à l'autre
   (journée j : variante j, journée j+1 : la suivante...), au lieu d'un tirage au hasard qui retombe souvent sur la même. */
/* Textes de notre équipe et articles de journée : générés dans l'ordre des journées, avec un compteur par emplacement.
   Chaque fois qu'une phrase-type resservirait, on prend la variante suivante : pas de « Large succès » deux fois de suite. */
const SEQ={deb:{at:null,cache:{},cnt:{}},art:{at:null,cache:{},cnt:{}}};
function seqOf(k){ const S=SEQ[k]; if(S.at!==D.at){ S.at=D.at; S.cache={}; S.cnt={}; } return S; }
function seqPick(S){ return a=>{ const k=slotOf(), n=S.cnt[k]||0; S.cnt[k]=n+1; return a[n%a.length]; }; }
const SLOT={}; function slotOf(){ const k=(new Error().stack||"").split("\n")[3]||""; if(SLOT[k]==null){ let h=0; for(const c of k.replace(/.*:(\d+:\d+)\)?$/,"$1")) h=(h*31+c.charCodeAt(0))>>>0; SLOT[k]=h%97; } return SLOT[k]; }
/* Paragraphe « course en tête et bas de tableau » d'un article de journée. */
function enjeuxTexte(j,T,F){
  const E=enjeux(j); if(!E.complete||j<2) return [];
  const pick=seqPick(seqOf("art")), out=[], R=E.rows, L=R[0], S=R[1]; if(!L||!S) return out;
  const gapA=L.pA-S.pA, sB=R.find(r=>r.rB===2), lB=R.find(r=>r.rB===1), gapB=lB&&sB?lB.pB-sB.pB:null;
  const fx=[S,sB].find(r=>r&&r.res&&r.res!=="V"&&r.club!==L.club);      // le poursuivant a trébuché
  const why=fx?(fx.res==="D"?`la défaite ${deE(T(fx.club))} ${fx.m.home===fx.club?`contre ${T(fx.adv)}`:`à ${T(fx.adv)}`}`:`du nul ${deE(T(fx.club))} face à ${T(fx.adv)}`.replace(/^du /,"le ")):"";
  const ecart=n=>n?`${ptsE(n)} d'avance`:"l'avantage à la différence de buts", nB=gapB?ptsE(gapB):"zéro";
  if(lB&&lB.club===L.club&&gapB!=null){
    if(gapA>gapB) out.push(pick([`L'écart en tête passe de ${nB} à ${ptsE(gapA)}${why?`, ${T(L.club)} profitant de ${why}`:""}.`,
      `${T(L.club)} creuse l'écart : ${ecart(gapA)} sur ${T(S.club)}, contre ${gapB} avant la journée${why?`, après ${why}`:""}.`]));
    else if(gapA<gapB) out.push(gapA?pick([`La course en tête se resserre : plus que ${ptsE(gapA)} entre ${T(L.club)} et ${T(S.club)} (${gapB} avant la journée).`,`${T(S.club)} revient à ${ptsE(gapA)} ${deE(T(L.club))}, contre ${gapB} avant la journée.`])
      :`${T(S.club)} recolle : ${T(L.club)} et ${T(S.club)} sont désormais à égalité de points, seule la différence de buts les départage.`);
    else out.push(gapA?pick([`Son avance sur ${T(S.club)} reste de ${ptsE(gapA)}.`,`L'avance est inchangée : ${ptsE(gapA)} sur ${T(S.club)}, comme avant la journée.`,`Statu quo : ${T(S.club)} reste à ${ptsE(gapA)}.`])
      :`${T(S.club)} reste à égalité de points, seule la différence de buts le sépare de la première place.`);
  } else if(lB) out.push(gapA?`Le nouveau leader compte ${ecart(gapA)} sur ${T(S.club)}.`:`${T(L.club)} et ${T(S.club)} sont à égalité de points, la différence de buts tranchant pour la première place.`);
  // projection : le titre, puis la plus grosse évolution (podium)
  if(L.t1A!=null){ const d=L.t1A-L.t1B, mid=E.nJ&&j===Math.floor(E.nJ/2);
    if(mid) out.push(`À mi-parcours, ${T(L.club)} boucle la phase aller en tête, avec ${pctE(L.t1A)} de chances de finir ${F?"première":"premier"} selon la projection.`);
    else if(Math.abs(d)>=0.05) out.push(pick([`Selon la projection, ${T(L.club)} a désormais ${pctE(L.t1A)} de chances de finir ${F?"première":"premier"}, contre ${pctE(L.t1B)} avant la journée.`,
      `Les chances de titre ${deE(T(L.club))} ${d>0?"grimpent":"baissent"} à ${pctE(L.t1A)} (${pctE(L.t1B)} avant la journée), d'après la projection.`]));
    else if(L.t1A>=0.5) out.push(pick([`${T(L.club)} reste ${F?"la grande favorite":"le grand favori"} pour le titre (${pctE(L.t1A)} selon la projection).`,`La projection lui donne toujours ${pctE(L.t1A)} de chances de terminer en tête.`]));
    else { const c2=R.slice(1).sort((a,b)=>b.t1A-a.t1A)[0]; out.push(`Le titre reste très ouvert : ${pctE(L.t1A)} de chances pour ${T(L.club)}, ${pctE(c2.t1A)} pour ${T(c2.club)} selon la projection.`); }
    const mv=R.filter(r=>r!==L&&r.t3B!=null).map(r=>({r,d:r.t3A-r.t3B})).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d))[0];
    if(mv&&Math.abs(mv.d)>=0.12) out.push(mv.d>0?pick([`Gros coup pour ${T(mv.r.club)} dans la course au podium : ${pctE(mv.r.t3B)} de chances avant la journée, ${pctE(mv.r.t3A)} désormais.`,`${T(mv.r.club)} se replace pour le podium (${pctE(mv.r.t3A)} de chances, contre ${pctE(mv.r.t3B)} avant la journée).`])
      :pick([`Coup d'arrêt pour ${T(mv.r.club)} : ses chances de podium tombent de ${pctE(mv.r.t3B)} à ${pctE(mv.r.t3A)}.`,`${T(mv.r.club)} voit le podium s'éloigner (${pctE(mv.r.t3A)} de chances, contre ${pctE(mv.r.t3B)} avant la journée).`])); }
  // bas de tableau
  const last=R[R.length-1], av=R[R.length-2];
  if(j>=3&&last&&av){ const g=av.pA-last.pA;
    out.push(g>=6?pick([`En bas, ${T(last.club)} est déjà à ${ptsE(g)} de ${T(av.club)}.`,`${T(last.club)} ferme la marche, distancé de ${ptsE(g)} par ${T(av.club)}.`])
      :g===0?`En bas de tableau, ${T(last.club)} et ${T(av.club)} sont à égalité de points.`
      :pick([`En bas de tableau, ${T(last.club)} pointe à ${ptsE(g)} de ${T(av.club)}.`,`${T(last.club)} reste dernier, à ${ptsE(g)} de ${T(av.club)}.`,`La lanterne rouge, ${T(last.club)}, compte ${ptsE(g)} de retard sur ${T(av.club)}.`])); }
  return out;
}
/* Paragraphe « la suite » : l'affiche de la journée suivante et le prochain match de notre équipe. */
function suiteTexte(j,T,F){
  const E=enjeux(j); if(!E.complete||!E.next.length) return [];
  const pick=seqPick(seqOf("art")), out=[], rA=c=>{const r=E.by(c);return r&&r.rA;};
  const af=E.next.filter(m=>m.home!==MY_TEAM&&m.away!==MY_TEAM&&rA(m.home)&&rA(m.away)).sort((a,b)=>(rA(a.home)+rA(a.away))-(rA(b.home)+rA(b.away)))[0];
  if(af&&rA(af.home)+rA(af.away)<=9){ const o=oddsOf(af), fav=o?(o.fav==="h"?af.home:af.away):null, pf=o?(o.fav==="h"?o.p1:o.p2):null;
    out.push(pick([`Prochaine journée, l'affiche opposera ${T(af.home)} (${ordD(rA(af.home))}) à ${T(af.away)} (${ordD(rA(af.away))})`,`À suivre la semaine prochaine : ${T(af.home)} (${ordD(rA(af.home))}) contre ${T(af.away)} (${ordD(rA(af.away))})`])
      +(fav&&pf<0.6?", un match très ouvert selon le modèle.":fav?`, avec ${T(fav)} ${F?"favorite":"favori"} à ${fmtP(pf)}.`:"."));
  }
  const my=E.next.find(m=>m.home===MY_TEAM||m.away===MY_TEAM);
  if(my){ const dom=my.home===MY_TEAM, adv=dom?my.away:my.home, o=oddsOf(my), pw=o?(dom?o.p1:o.p2):null, ra=rA(adv);
    const al=D.cal.find(x=>x.res&&x.j<my.j&&((x.home===adv&&x.away===MY_TEAM)||(x.home===MY_TEAM&&x.away===adv)));
    out.push(pick([`${T(MY_TEAM)} ${dom?`recevra ${T(adv)}`:`se déplacera à ${T(adv)}`}${ra?` (${ordD(ra)})`:""}`,`Pour ${T(MY_TEAM)}, ce sera ${dom?`la réception ${deE(T(adv))}`:`un déplacement à ${T(adv)}`}${ra?` (${ordD(ra)})`:""}`])
      +(pw!=null?`, avec ${fmtP(pw)} de chances de victoire selon le modèle`:"")
      +(al?`. À l'aller, ${(()=>{const mh=al.home===MY_TEAM, my_=mh?al.res.h:al.res.a, op=mh?al.res.a:al.res.h; return my_>op?`victoire ${my_}-${op}`:my_<op?`défaite ${my_}-${op}`:`nul ${my_}-${op}`;})()}.`:"."));
  }
  return out;
}
// petites aides de rédaction communes aux articles et aux résumés
const VOY=/^[aeiouyhéèêàâîôûAEIOUYHÉÈÊÀÂÎÔÛ]/, deE=x=>VOY.test(x)?"d'"+x:"de "+x, queE=x=>VOY.test(x)?"qu'"+x:"que "+x, plurE=(n,w,ws)=>`${n} ${n>1?(ws||w+"s"):w}`;
function journeeArticle(j){
  const S=seqOf("art"); if(j in S.cache) return S.cache[j];
  [...new Set(D.cal.filter(m=>m.res&&m.j<=j).map(m=>m.j))].sort((a,b)=>a-b).filter(x=>!(x in S.cache)).forEach(x=>{ S.cache[x]=journeeArticle_(x); });
  return S.cache[j]??null;
}
function journeeArticle_(j){
  const ms=D.cal.filter(m=>m.j===j), done=ms.filter(m=>m.res); if(!done.length) return null;
  const F=DEB_F, complete=done.length===ms.length;
  let seed=11; for(const ch of "J"+j+"|"+done.map(m=>m.home+m.res.h+"-"+m.res.a).join(",")) seed=(seed*31+ch.charCodeAt(0))>>>0;
  const rnd=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
  const keyOf=x=>{const m=x.match(/ (a|s'est|n'a|est|ont|se sont|pointe|compte|reste|garde|conserve) /); return m&&m.index<45?x.slice(m.index).split(" ").slice(0,3).join(" "):x.slice(0,18);};   // la tournure (« a dominé »), sans les noms
  // variante tournante : deux journées de suite ne reprennent pas la même tournure
  const SQ=seqOf("art"), sp=seqPick(SQ), usedT=new Set(), pick=a=>{const f=a.filter(x=>!usedT.has(keyOf(x))), r=sp(f.length?f:a); usedT.add(keyOf(r)); return r;}, cap=s=>s.charAt(0).toUpperCase()+s.slice(1), lc=s=>s.charAt(0).toLowerCase()+s.slice(1);
  const T=proseName;
  const de=deE;
  const plur=plurE;
  const nbL=["aucune","une","deux","trois","quatre","cinq","six","sept","huit","neuf","dix"], nbf=n=>n<=10?nbL[n]:String(n);
  const ville=c=>{const k=norm(c), v=VILLES.find(([x])=>k.includes(x)); return v?v[1]:null;};
  const chez=c=>{const v=ville(c); return v?"à "+v:"sur le terrain "+de(T(c));};
  const sc=m=>`${m.res.h}-${m.res.a}`;
  const ordJ=j===1?"1re":j+"e";
  // ---- classement figé à la journée
  const RH=D.evo?D.evo.rankHist:{}, games=D.evo?D.evo.games:[];
  const rk=(c,jj)=>RH[c]&&jj>=1?RH[c][jj-1]:null;
  const atRank=(r,jj)=>Object.keys(RH).find(c=>RH[c][jj-1]===r)||null;
  const nC=D.evo?D.evo.nClubs:0;
  const pts=(c,jj)=>games.filter(g=>g.club===c&&g.j<=jj).reduce((s,g)=>s+(g.bp>g.bc?3:g.bp===g.bc?2:1),0);
  const leader=atRank(1,j), prevLeader=j>1?atRank(1,j-1):null, second=atRank(2,j);
  const newLeader=!!(leader&&prevLeader&&leader!==prevLeader);
  // ---- résultats
  const R=done.map(m=>{ const w=m.res.h>m.res.a?"h":m.res.h<m.res.a?"a":null, o=oddsOf(m);
    const W=w?(w==="h"?m.home:m.away):null, L=w?(w==="h"?m.away:m.home):null;
    const up=!!(o&&w&&o.fav!==w), cote=o&&w?(w==="h"?o.c1:o.c2):null;
    return {m,w,W,L,marge:Math.abs(m.res.h-m.res.a),tot:m.res.h+m.res.a,up,cote}; });
  const nDom=R.filter(x=>x.w==="h").length, nExt=R.filter(x=>x.w==="a").length, nNul=R.filter(x=>!x.w).length;
  const buts=R.reduce((s,x)=>s+x.tot,0), moy=buts/R.length;
  const upset=R.filter(x=>x.up&&x.cote>=2.2).sort((a,b)=>b.cote-a.cote)[0]||null;
  const big=R.filter(x=>x.w).sort((a,b)=>b.marge-a.marge)[0]||null;
  const prolific=[...R].sort((a,b)=>b.tot-a.tot)[0];
  const leaderRes=prevLeader?R.find(x=>x.m.home===prevLeader||x.m.away===prevLeader):null;
  const leaderLost=!!(leaderRes&&leaderRes.L===prevLeader);
  const gapAt=jj=>{const a=atRank(1,jj), b=atRank(2,jj); return a&&b?pts(a,jj)-pts(b,jj):0;};
  const gap=gapAt(j), gapPrev=j>1?gapAt(j-1):0;
  // ---- titre
  let title; const pickJ=sp;
  if(newLeader) title=pickJ([`${T(leader)} prend la tête`,`${T(leader)} s'empare de la première place`,`Changement de leader : ${T(leader)} passe devant`,`${T(leader)} grimpe sur le trône`]);
  else if(upset&&upset.cote>=3) title=pickJ([`${T(upset.W)} crée l'exploit`,`Coup de tonnerre ${chez(upset.m.home)}`,`${T(upset.W)} fait tomber ${T(upset.L)}`,`La surprise ${de(T(upset.W))}`]);
  else if(leaderLost) title=pickJ([`${T(prevLeader)} trébuche mais reste en tête`,`Le leader chute, la course est relancée`,`${T(prevLeader)} tombe, sans perdre sa place`]);
  else if(leader&&j>1&&gap>gapPrev&&gap>=3) title=pickJ([`${T(leader)} creuse l'écart`,`${T(leader)} accentue son avance`,`${T(leader)} prend le large`]);
  else if(leader&&j>1&&leaderRes&&leaderRes.W===leader) title=pickJ([`${T(leader)} conforte sa place de leader`,`${T(leader)} tient son rang`,`Rien n'arrête ${T(leader)}`]);
  else if(big&&big.marge>=12) title=pickJ([`${T(big.W)} frappe fort`,`Le carton ${de(T(big.W))}`,`${T(big.W)} sort le grand jeu`]);
  else if(upset) title=pickJ([`${T(upset.W)} déjoue les pronostics`,`La surprise ${de(T(upset.W))}`]);
  else if(R.length>=4&&R.filter(x=>x.marge<=2).length>=3) title=pickJ([`Une journée au finish`,`Suspense à tous les étages`,`Des matchs serrés partout`]);
  else if(R.length>=4&&nDom===R.length) title=pickJ([`Les équipes qui recevaient font la loi`,`Carton plein pour les locaux`,`Journée à domicile`]);
  else if(R.length>=4&&nExt>R.length/2) title=pickJ([`Les visiteurs en force`,`Une journée pour les équipes en déplacement`]);
  else title=pickJ([`${cap(ordJ)} journée : ce qu'il faut retenir`,`Les enseignements de la ${ordJ} journée`,`${cap(ordJ)} journée, le résumé`]);
  // ---- chapeau : ce qui a marqué la journée, puis le bilan (formulé de plusieurs façons)
  const bilan=[nDom?`${plur(nDom,"victoire")} à domicile`:"", nExt?`${nExt} à l'extérieur`:"", nNul?plur(nNul,"nul"):""].filter(Boolean);
  const bil=bilan.length>1?bilan.slice(0,-1).join(", ")+" et "+bilan[bilan.length-1]:bilan[0];
  const moyS=String(Math.round(moy*10)/10).replace(".",","), serres=R.filter(x=>x.marge<=2);
  const leaderM=leader?R.find(x=>x.m.home===leader||x.m.away===leader):null;
  const angles=[];      // [force, phrase] : les plus fortes passent en premier, sinon on alterne d'une journée à l'autre
  if(newLeader&&leaderM&&leaderM.W===leader) angles.push([3,pick([`C'est un changement de taille : ${T(leader)} prend les commandes du championnat après sa victoire contre ${T(leaderM.L)} (${sc(leaderM.m)}).`,`${T(leader)} a choisi cette ${ordJ} journée pour passer devant tout le monde, en battant ${T(leaderM.L)} (${sc(leaderM.m)}).`])]);
  if(upset&&upset.cote>=3) angles.push([3,pick([`La journée restera celle ${de(T(upset.W))}, vainqueur inattendu ${de(T(upset.L))} (${sc(upset.m)}).`,`Personne ne l'avait vu venir : ${T(upset.W)} a battu ${T(upset.L)} (${sc(upset.m)}).`])]);
  if(leaderLost) angles.push([3,`Le leader est tombé : ${T(prevLeader)} s'est incliné face à ${T(leaderRes.W)} (${sc(leaderRes.m)})${prevLeader===leader?", sans perdre sa place pour autant":leader===leaderRes.W?`, qui lui prend la première place`:`, et ${T(leader)} en profite pour passer en tête`}.`]);
  if(big&&big.marge>=12) angles.push([2,pick([`${T(big.W)} a marqué les esprits en écrasant ${T(big.L)} (${sc(big.m)}).`,`Avec ${plur(big.marge,"but")} d'écart face à ${T(big.L)} (${sc(big.m)}), ${T(big.W)} a signé le coup de force de la journée.`])]);
  if(R.length>=4&&serres.length>=3) angles.push([2,`Une journée sous haute tension : ${nbf(serres.length)} rencontres se sont jouées à deux buts ou moins.`]);
  if(R.length>=4&&nDom===R.length) angles.push([2,`Les équipes qui recevaient ont fait la loi : ${plur(nDom,"victoire")} à domicile sur ${R.length} matchs.`]);
  if(R.length>=4&&nExt>R.length/2) angles.push([2,`Les équipes en déplacement ont pris le pouvoir : ${nExt} victoires à l'extérieur sur ${R.length} matchs.`]);
  if(R.length>=4&&moy>=62) angles.push([1,`Les attaques se sont lâchées : ${buts} buts, soit ${moyS} par match.`]);
  if(R.length>=4&&moy<=48) angles.push([1,`Les défenses ont pris le dessus : ${moyS} buts par match seulement.`]);
  angles.sort((a,b)=>b[0]-a[0]);
  const fortes=angles.filter(a=>a[0]===angles[0]?.[0]), ouverture=fortes.length?fortes[j%fortes.length][1]:"";
  const bilanP=ouverture&&!/domicile|déplacement|par match/.test(ouverture)
    ?pick([`Au total : ${bil}, pour ${buts} buts (${moyS} par match).`,`Le bilan : ${bil}, et ${moyS} buts par match.`,`On compte ${bil}, pour ${buts} buts inscrits.`,`${cap(bil)} : voilà pour les chiffres, avec ${moyS} buts par match en moyenne.`])
    :ouverture?"":pick([`La ${ordJ} journée a livré son verdict : `,`Au terme de la ${ordJ} journée, on compte `,`Bilan de la ${ordJ} journée : `])+`${bil}, pour ${buts} buts inscrits (${moyS} par match).`;
  let chapo=[ouverture,bilanP].filter(Boolean).join(" ");
  if(!complete){ const r=ms.length-done.length; chapo+=` ${cap(nbf(r))} rencontre${r>1?"s restent":" reste"} à jouer.`; }
  if(complete&&leader&&j>1&&!/commandes|passer devant|leader est tombé/.test(chapo)) chapo+=" "+(newLeader?pick([`${T(leader)} en profite pour prendre les commandes.`,`${T(leader)} est le nouveau leader.`])
    :pick([`${T(leader)} reste en tête.`,`${T(leader)} garde la première place.`,`En haut du classement, ${T(leader)} ne bouge pas.`]));
  // ---- récit des résultats
  const P1=[], my=R.find(x=>x.m.home===MY_TEAM||x.m.away===MY_TEAM);
  const order=[upset,big,...R].filter((x,i,a)=>x&&x!==my&&a.indexOf(x)===i);
  let nPor=0; const porL=[n=>`, porté par ${n}`,n=>`, emmené par ${n}`,n=>`, grâce notamment à ${n}`,n=>` avec un grand ${n}`];
  const conn=["Ailleurs, ","Dans le même temps, ","De son côté, ","Plus loin, "];
  order.forEach((x,i)=>{ const m=x.m; let s, gen=false;
    const top=x.w?scorers(x.W,j)[0]:null, por=top&&top.b>=6&&nPor<3&&rnd()<0.7?porL[nPor++](`${nmFull(top.name)} (${plur(top.b,"but")})`):"";
    const ext=x.w==="a", vs=!x.w?"":ext?chez(x.L):`face à ${T(x.L)}`;   // match nul : ni vainqueur ni perdant     // vainqueur à l'extérieur : « à Quingey (30-43) »
    if(x===upset){ s=pick([`La surprise du jour est signée ${T(x.W)}, vainqueur ${ext?chez(x.L):de(T(x.L))} (${sc(m)}) alors qu'il n'avait que ${fmtP(1/x.cote)} de chances de gagner.`,
      `${T(x.W)} a déjoué les pronostics en ${ext?`s'imposant ${chez(x.L)}`:`battant ${T(x.L)}`} (${sc(m)})${por}. Une victoire qui n'avait que ${fmtP(1/x.cote)} de chances avant le coup d'envoi.`]); gen=s.startsWith("La"); }
    else if(!x.w){ s=pick([`${T(m.home)} et ${T(m.away)} se sont quittés dos à dos (${sc(m)}).`,`Pas de vainqueur entre ${T(m.home)} et ${T(m.away)} (${sc(m)}).`,`${T(m.home)} et ${T(m.away)} se sont neutralisés (${sc(m)}).`]); gen=s.startsWith("Pas"); }
    else if(x.marge>=10){ s=pick([ext?`${T(x.W)} s'est largement imposé ${chez(x.L)} (${sc(m)})${por}.`:`${T(x.W)} a largement dominé ${T(x.L)} (${sc(m)})${por}.`,
      `${T(x.W)} n'a pas fait de détail ${vs} (${sc(m)})${por}.`,`Large succès ${de(T(x.W))} ${ext?chez(x.L):`contre ${T(x.L)}`} (${sc(m)})${por}.`]); gen=s.startsWith("Large"); }
    else if(x.marge<=2){ s=pick([`${T(x.W)} s'est imposé de justesse ${vs} (${sc(m)})${por}.`,
      ext?`${T(x.W)} a dû batailler jusqu'au bout ${chez(x.L)} (${sc(m)}).`:`${T(x.W)} a dû batailler jusqu'au bout pour venir à bout ${de(T(x.L))} (${sc(m)}).`,
      `C'est sur le fil que ${T(x.W)} ${ext?`s'est imposé ${chez(x.L)}`:`a battu ${T(x.L)}`} (${sc(m)}).`]); gen=s.startsWith("C'est"); }
    else if(x.w==="a"){ s=pick([`${T(x.W)} est allé s'imposer ${chez(x.L)} (${sc(m)})${por}.`,`${T(x.W)} a ramené la victoire de son déplacement ${chez(x.L)} (${sc(m)})${por}.`,`Succès à l'extérieur pour ${T(x.W)}, ${chez(x.L).replace(/^à /,"à ")} (${sc(m)})${por}.`,`${T(x.W)} est reparti ${chez(x.L)} avec les trois points (${sc(m)})${por}.`]); }
    else { s=pick([`${T(x.W)} a battu ${T(x.L)} (${sc(m)})${por}.`,`${T(x.W)} a pris le meilleur sur ${T(x.L)} (${sc(m)})${por}.`,`Devant son public, ${T(x.W)} a dominé ${T(x.L)} (${sc(m)})${por}.`,
      `${T(x.W)} s'est défait ${de(T(x.L))} (${sc(m)})${por}.`,`Victoire ${de(T(x.W))} face à ${T(x.L)} (${sc(m)})${por}.`]); gen=/^(Devant|Victoire)/.test(s); }
    if(/^(Victoire|Large succès|La surprise)/.test(s)) s=s.replace(/, (porté|emmené) par /,", grâce notamment à ");
    if(i>0&&conn.length&&rnd()<0.6&&!/^(La surprise|Devant)/.test(s)){ const c=pick(conn); conn.splice(conn.indexOf(c),1); s=c+(gen?lc(s):s); }
    P1.push(s); });
  // ---- classement
  const P2=[];
  if(leader&&complete){
    const lp=pts(leader,j);
    const ec=second&&j===1?(gap?`${plur(gap,"longueur")} devant ${T(second)}`:`à égalité de points avec ${T(second)}`):"";   // ensuite, l'écart est détaillé par enjeuxTexte
    P2.push(pick([`Au classement, ${T(leader)} ${newLeader?"occupe désormais":j===1?"occupe":pick(["conserve","garde"])} la première place avec ${lp} points${ec?", "+ec:""}.`,
      `${T(leader)} ${newLeader?"pointe désormais":j===1?"pointe":"pointe toujours"} en tête avec ${lp} points${ec?", "+ec:""}.`,
      `En tête, ${T(leader)} compte ${lp} points${ec?", "+ec:""}.`]));
    if(j>1){ const mv=Object.keys(RH).map(c=>({c,p:rk(c,j-1),n:rk(c,j)})).filter(x=>x.p&&x.n);
      const up=mv.sort((a,b)=>(b.p-b.n)-(a.p-a.n))[0];
      if(up&&up.p-up.n>=2&&up.c!==leader) P2.push(pick([`${T(up.c)} réalise la bonne opération de la journée : ${ordD(up.p)} au coup d'envoi, ${ordD(up.n)} désormais.`,`${T(up.c)} gagne ${up.p-up.n} places et pointe au ${ordD(up.n)} rang.`]));
      const dn=mv.sort((a,b)=>(b.n-b.p)-(a.n-a.p))[0];
      if(dn&&dn.n-dn.p>=2) P2.push(`À l'inverse, ${T(dn.c)} recule du ${ordD(dn.p)} au ${ordD(dn.n)} rang.`); }
    const en=enjeuxTexte(j,T,F), mvs=P2.splice(1);       // écart en tête, projection, bas de tableau ; puis les mouvements de la journée
    P2.push(...en.slice(0,-1),...mvs,...en.slice(-1));
  }
  // ---- la suite : affiche de la prochaine journée et prochain match de notre équipe (tant qu'elle n'est pas jouée)
  const P5=D.cal.some(m=>m.j===j+1&&!m.res)?suiteTexte(j,T,F):[];
  // ---- performances individuelles (déroulé et onglet joueurs par journée)
  const P3=[], pj=D.evo?D.evo.pj:{}, inJ=c=>done.some(m=>m.home===c||m.away===c);
  const ind=Object.entries(pj).map(([k,d])=>{const i=k.indexOf("|");return {club:k.slice(0,i),name:k.slice(i+1),b:d.b[j-1]||0,t:d.t[j-1]||0,tot:d.b.slice(0,j).reduce((s,v)=>s+(v||0),0),totP:d.b.slice(0,j-1).reduce((s,v)=>s+(v||0),0)};})
    .filter(x=>norm(x.name)!==PLACEHOLDER);
  const bj=ind.filter(x=>x.b>0&&inJ(x.club)).sort((a,b)=>b.b-a.b||(a.t||99)-(b.t||99));
  if(bj.length){ const b=bj[0], eg=bj.filter(x=>x!==b&&x.b===b.b);
    P3.push(pick([`Sur le plan individuel, ${nmFull(b.name)} (${T(b.club)}) a été ${F?"la meilleure buteuse":"le meilleur buteur"} de la journée avec ${plur(b.b,"but")}${b.t>b.b?` en ${b.t} tirs`:""}.`,
      `${F?"Meilleure buteuse":"Meilleur buteur"} de la journée, ${nmFull(b.name)} (${T(b.club)}) a trouvé le chemin des filets à ${b.b} reprises${b.t>b.b?` sur ${b.t} tirs`:""}.`,
      `Personne n'a fait mieux ${queE(nmFull(b.name))} (${T(b.club)}) ce week-end : ${plur(b.b,"but")}${b.t>b.b?` en ${b.t} tirs`:""}.`,
      `${nmFull(b.name)} (${T(b.club)}) signe la plus grosse performance offensive de la journée, avec ${plur(b.b,"but")}${b.t>b.b?` pour ${b.t} tirs`:""}.`])+(eg.sort((a,b)=>(b.club===MY_TEAM)-(a.club===MY_TEAM)),eg.length?` ${eg.length>3?`Ils sont ${eg.length+1} à avoir atteint ce total, dont`:eg.length>1?`${cap(nbL[eg.length])} autres ${F?"joueuses":"joueurs"} ont fait aussi bien :`:"Même total pour"} ${eg.slice(0,eg.length>3?2:3).map(x=>`${nmFull(x.name)} (${T(x.club)})`).join(", ").replace(/, ([^,]*)$/," et $1")}.`:""));
    const ef=bj.filter(x=>x!==b&&x.t>=6&&x.b/x.t>=0.75).sort((a,b)=>b.b/b.t-a.b/a.t)[0];
    if(ef) P3.push(pick([`Mention aussi pour ${nmFull(ef.name)} (${T(ef.club)}), ${plur(ef.b,"but")} en ${ef.t} tirs.`,`Belle efficacité également pour ${nmFull(ef.name)} (${T(ef.club)}) : ${ef.b} sur ${ef.t}.`])); }
  const sv={}; done.forEach(m=>((m.info&&m.info.ev)||[]).forEach(e=>{ if(e.c==="A"&&e.n){ const c=e.s==="h"?m.home:m.away, k=c+"|"+e.n; sv[k]=(sv[k]||0)+1; } }));
  const gk=Object.entries(sv).sort((a,b)=>b[1]-a[1])[0];
  if(gk&&gk[1]>=8){ const i=gk[0].indexOf("|");
    P3.push(pick([`Dans les buts, ${nmFull(gk[0].slice(i+1))} (${T(gk[0].slice(0,i))}) a signé ${gk[1]} arrêts, le meilleur total de la journée.`,`Côté ${F?"gardiennes":"gardiens"}, ${nmFull(gk[0].slice(i+1))} (${T(gk[0].slice(0,i))}) s'est distingué${F?"e":""} avec ${gk[1]} arrêts.`,
      `${gk[1]} arrêts : c'est le total ${de(nmFull(gk[0].slice(i+1)))} (${T(gk[0].slice(0,i))}), ${F?"la gardienne":"le gardien"} la plus en vue du week-end.`.replace("la plus en vue",F?"la plus en vue":"le plus en vue"),`Mention spéciale pour ${nmFull(gk[0].slice(i+1))} (${T(gk[0].slice(0,i))}) et ses ${gk[1]} arrêts.`])); }
  else { const ga=games.filter(g=>g.j===j&&g.arrets).sort((a,b)=>b.arrets-a.arrets)[0];
    if(ga&&ga.arrets>=10) P3.push(`Côté ${F?"gardiennes":"gardiens"}, ${T(ga.club)} a signé ${ga.arrets} arrêts, le meilleur total de la journée.`); }
  const season=[...ind].sort((a,b)=>b.tot-a.tot)[0];
  if(season&&season.tot&&j>1){ const prev=[...ind].sort((a,b)=>b.totP-a.totP)[0], kept=prev&&prev.name===season.name&&prev.club===season.club;
    const sec=[...ind].sort((a,b)=>b.tot-a.tot)[1], av=sec?season.tot-sec.tot:0;
    P3.push(pick([`Au classement des ${F?"buteuses":"buteurs"}, ${nmFull(season.name)} (${T(season.club)}) ${kept?pick(["reste en tête","conserve la première place"]):"prend la tête"} avec ${plur(season.tot,"but")}${av>0?`, ${av} de plus que ${nmFull(sec.name)}`:""}.`,
      `${nmFull(season.name)} (${T(season.club)}) ${kept?"est toujours":"devient"} ${F?"la meilleure buteuse":"le meilleur buteur"} de la poule (${plur(season.tot,"but")}${av>0?`, ${av} d'avance sur ${nmFull(sec.name)}`:""}).`])); }
  const shotsOf=n=>{const d=pj[MY_TEAM+"|"+n];return d?d.t[j-1]:null;};
  // ---- notre équipe : récit dans l'article + encadré chiffré (débrief du match, buteurs, gardien, tirs, classement)
  let focus=null;
  if(my){ let d=null; try{ d=debrief(my.m); }catch(e){}
    const ms_=my.m, side=ms_.home===MY_TEAM?"h":"a", adv=side==="h"?ms_.away:ms_.home, g0=games.find(g=>g.club===MY_TEAM&&g.j===j)||null;
    const k=norm(MY_TEAM), gx=GENTILES.find(([c])=>k.includes(c)), Gn=gx?(F?gx[2]:gx[1]):null;
    const res=my.w?(my.W===MY_TEAM?"V":"D"):"N", rP=rk(MY_TEAM,j-1), rN=rk(MY_TEAM,j);
    const bs=scorers(MY_TEAM,j), ts=bs.slice(0,3);
    // phrase dans le récit des résultats, en tête
    const lieu=side==="h"?"à domicile":chez(adv), por=ts[0]&&ts[0].b>=5?` ${nmFull(ts[0].name)} (${plur(ts[0].b,"but")})${ts[1]&&ts[1].b>=5?` et ${nmFull(ts[1].name)} (${ts[1].b})`:""} ${ts[1]&&ts[1].b>=5?"ont":"a"} mené l'attaque.`:"";
    const mg=my.marge, large=mg>=10, serre=mg<=2;     // la tournure dépend de l'écart
    const lead=res==="V"?(side==="a"
        ?pick(large?[`${T(MY_TEAM)} s'est largement imposé ${lieu} (${sc(ms_)}).`,`${T(MY_TEAM)} n'a laissé aucune chance à son hôte ${lieu} (${sc(ms_)}).`]
             :serre?[`${T(MY_TEAM)} l'a emporté sur le fil ${lieu} (${sc(ms_)}).`,`${T(MY_TEAM)} est allé chercher une victoire arrachée ${lieu} (${sc(ms_)}).`]
             :[`${T(MY_TEAM)} s'est imposé ${lieu} (${sc(ms_)}).`,`${T(MY_TEAM)} a ramené la victoire de son déplacement ${lieu} (${sc(ms_)}).`])
        :pick(large?[`Démonstration ${de(T(MY_TEAM))} face à ${T(adv)} (${sc(ms_)}).`,`Devant son public, ${T(MY_TEAM)} a largement dominé ${T(adv)} (${sc(ms_)}).`]
             :serre?[`${T(MY_TEAM)} s'est imposé de justesse face à ${T(adv)} (${sc(ms_)}).`,`Devant son public, ${T(MY_TEAM)} a dû s'employer jusqu'au bout pour battre ${T(adv)} (${sc(ms_)}).`]
             :[`${T(MY_TEAM)} s'est imposé à domicile face à ${T(adv)} (${sc(ms_)}).`,`Devant son public, ${T(MY_TEAM)} a pris le meilleur sur ${T(adv)} (${sc(ms_)}).`]))
      :res==="D"?(serre?`${T(MY_TEAM)} s'est incliné de peu ${side==="a"?lieu:`à domicile face à ${T(adv)}`} (${sc(ms_)}).`
        :large?`Soirée difficile pour ${T(MY_TEAM)}, nettement battu ${side==="a"?lieu:`à domicile par ${T(adv)}`} (${sc(ms_)}).`
        :(side==="a"?pick([`${T(MY_TEAM)} s'est incliné ${lieu} (${sc(ms_)}).`,`Journée plus difficile pour ${T(MY_TEAM)}, battu ${lieu} (${sc(ms_)}).`]):pick([`${T(MY_TEAM)} s'est incliné à domicile face à ${T(adv)} (${sc(ms_)}).`,`Journée plus difficile pour ${T(MY_TEAM)}, battu à domicile par ${T(adv)} (${sc(ms_)}).`])))
      :`${T(MY_TEAM)} a partagé les points avec ${T(adv)} ${side==="a"?lieu:"à domicile"} (${sc(ms_)}).`;
    P1.unshift(lead+por);
    // stats de l'encadré
    const st=[], pN=n=>{const f=nmFull(n).split(" ");return f.length>1?f[0][0]+".\u00a0"+f.slice(1).join("\u00a0"):f[0];};
    if(bs.length) st.push([F?"Buteuses":"Buteurs",bs.slice(0,4).map(x=>`${pN(x.name)} ${x.b}`).join(", ")]);
    const sv={}; ((ms_.info&&ms_.info.ev)||[]).forEach(e=>{ if(e.c==="A"&&e.s===side&&e.n) sv[e.n]=(sv[e.n]||0)+1; });
    const gks=Object.entries(sv).sort((a,b)=>b[1]-a[1]);
    if(gks.length) st.push([F?"Gardiennes":"Gardiens",gks.map(([n,v])=>`${pN(n)} ${v} arrêt${v>1?"s":""}`).join(", ")]);
    else if(g0&&g0.arrets) st.push([F?"Gardiennes":"Gardiens",`${g0.arrets} arrêts`]);
    if(g0&&g0.tirs) st.push(["Réussite au tir",`${fmtPct(g0.bp/g0.tirs)} (${g0.bp}/${g0.tirs})`]);
    if(g0&&g0.excl!=null) st.push(["Exclusions",String(g0.excl)]);
    if(rN&&complete) st.push(["Classement",rP&&rP!==rN?`${ordD(rP)} → ${ordD(rN)}, ${pts(MY_TEAM,j)} pts`:`${ordD(rN)}, ${pts(MY_TEAM,j)} pts`]);
    // phrase dans le paragraphe individuel si un(e) Riolais(e) n'y figure pas déjà
    const txt=(d?d.chapo:"")+(rN&&complete?(Gn?` Les ${Gn} ${rP&&rN<rP?"remontent":rP&&rN>rP?"reculent":"pointent"} au ${ordD(rN)} rang.`:` ${T(MY_TEAM)} pointe au ${ordD(rN)} rang.`):"");
    focus={team:T(MY_TEAM),res,score:sc(ms_),title:d?d.title:`${T(ms_.home)} - ${T(ms_.away)} (${sc(ms_)})`,text:txt,st,go:`duel/${ms_.j}/${slug(ms_.home)}`,
      card:`${T(MY_TEAM)} : ${res==="V"?"victoire":res==="D"?"défaite":"nul"} ${side==="h"?sc(ms_):`${ms_.res.a}-${ms_.res.h}`} ${side==="h"?"contre":"à"} ${side==="h"?T(adv):(ville(adv)||T(adv))}`};
    if(ts[0]&&!P3.some(x=>x.includes(nmFull(ts[0].name)))){ const tt=(()=>{const t=shotsOf(ts[0].name);return t&&t>ts[0].b?` en ${t} tirs`:"";})();
      P3.push(pick([`Côté ${T(MY_TEAM)}, ${nmFull(ts[0].name)} a été ${F?"la meilleure réalisatrice":"le meilleur réalisateur"} avec ${plur(ts[0].b,"but")}${tt}.`,`Chez ${F?"les Riolaises":"les Riolais"}, c'est ${nmFull(ts[0].name)} qui a le plus marqué (${plur(ts[0].b,"but")}${tt}).`.replace(F?"les Riolaises":"les Riolais",Gn?"les "+Gn:T(MY_TEAM)),`${nmFull(ts[0].name)} a mené l'attaque ${de(T(MY_TEAM))} avec ${plur(ts[0].b,"but")}${tt}.`])); }
  }
  // ---- le chiffre
  const figs=[];      // candidats [force, type, texte] : on évite de reprendre le même type que la journée précédente
  if(prolific&&prolific.tot>=60) figs.push([prolific.tot/70,"tot",`${prolific.tot} buts, c'est le total du match le plus prolifique de la journée, ${T(prolific.m.home)} - ${T(prolific.m.away)} (${sc(prolific.m)}).`]);
  if(big&&big.marge>=8){ const recJ=D.cal.filter(m=>m.res&&m.j<j).reduce((a,m)=>Math.max(a,Math.abs(m.res.h-m.res.a)),0);
    figs.push([big.marge/14+(big.marge>recJ&&j>2?0.6:0),"marge",big.marge>recJ&&j>2?`+${big.marge} : jamais un match n'avait été aussi déséquilibré cette saison (${T(big.W)} face à ${T(big.L)}, ${sc(big.m)}).`:`+${big.marge}, c'est le plus large écart de la journée, signé ${T(big.W)} face à ${T(big.L)}.`]); }
  if(nDom>=R.length-1&&R.length>=3) figs.push([0.8,"dom",`${nDom} sur ${R.length}, les équipes qui recevaient ont presque toutes gagné.`]);
  if(nExt>=Math.ceil(R.length/2)&&R.length>=3) figs.push([0.8,"ext",`${nExt} sur ${R.length}, une journée faste pour les équipes en déplacement.`]);
  if(bj.length&&bj[0].b>=12) figs.push([bj[0].b/14,"but",`${bj[0].b}, c'est le nombre de buts ${de(nmFull(bj[0].name))} (${T(bj[0].club)}), le meilleur total individuel de la journée.`]);
  { const E=enjeux(j), L=E.rows[0]; if(L&&L.t1A!=null&&L.t1B!=null&&Math.abs(L.t1A-L.t1B)>=0.1) figs.push([0.9+Math.abs(L.t1A-L.t1B),"proj",`${pctE(L.t1A)}, les chances de titre ${de(T(L.club))} selon la projection (${pctE(L.t1B)} avant la journée).`]); }
  figs.push([0.1,"moy",`${String(Math.round(moy*10)/10).replace(".",",")}, c'est le nombre moyen de buts par match.`]);
  figs.sort((a,b)=>b[0]-a[0]);
  const fig=(figs.find((x,i)=>i<3&&x[1]!==["tot","marge","proj","but"][j%4])||figs[0])[2];
  // ---- tendances de la saison, figées à la journée : séries, forme récente, bilans à domicile et à l'extérieur
  const P4=[];
  if(j>=3&&complete){ const fa=[], teams=Object.keys(RH);
    const gs=c=>games.filter(g=>g.club===c&&g.j<=j).sort((a,b)=>a.j-b.j), res=g=>g.bp>g.bc?"V":g.bp===g.bc?"N":"D";
    const run=(c,f)=>{const a=gs(c);let n=0;for(let i=a.length-1;i>=0&&f(res(a[i]));i--)n++;return n;};
    const liste=a=>a.length>1?a.slice(0,-1).join(", ")+" et "+a[a.length-1]:a[0];
    const serie=(f,min)=>teams.map(c=>({c,n:run(c,f)})).filter(x=>x.n>=min).sort((a,b)=>b.n-a.n);
    const sv=serie(r=>r==="V",3), snd=serie(r=>r!=="D",4).filter(x=>!sv.some(y=>y.c===x.c)), snv=serie(r=>r!=="V",3);
    if(sv.length===1) fa.push([sv[0].n,`${T(sv[0].c)} reste sur ${nbf(sv[0].n)} victoires de suite.`]);
    else if(sv.length>1) fa.push([sv[0].n+0.5,`${cap(nbf(sv.length))} équipes restent sur au moins trois victoires de suite : ${liste(sv.map(x=>`${T(x.c)} (${x.n})`))}.`]);
    if(snd.length) fa.push([snd[0].n-1,snd.length===1?`${T(snd[0].c)} n'a plus perdu depuis ${nbf(snd[0].n)} journées.`:`${liste(snd.map(x=>T(x.c)))} restent invaincus depuis au moins quatre journées.`]);
    if(snv.length===1) fa.push([snv[0].n-1,`${T(snv[0].c)} n'a plus gagné depuis ${nbf(snv[0].n)} journées.`]);
    else if(snv.length>1) fa.push([snv[0].n-0.5,`${liste(snv.map(x=>`${T(x.c)} (${x.n})`))} attendent toujours une victoire depuis au moins trois journées.`]);
    const last3=c=>games.filter(g=>g.club===c&&g.j>j-3&&g.j<=j);
    const att=teams.map(c=>{const a=last3(c);return {c,n:a.length,bp:a.reduce((s,g)=>s+g.bp,0)/Math.max(1,a.length),bc:a.reduce((s,g)=>s+g.bc,0)/Math.max(1,a.length)};}).filter(x=>x.n>=2);
    const ba=[...att].sort((a,b)=>b.bp-a.bp)[0], bd=[...att].sort((a,b)=>a.bc-b.bc)[0];
    if(ba) fa.push([2.5,`Sur les trois dernières journées, ${T(ba.c)} possède la meilleure attaque (${String(Math.round(ba.bp*10)/10).replace(".",",")} buts par match).`]);
    if(bd) fa.push([2.4,`Depuis trois journées, ${T(bd.c)} est l'équipe qui encaisse le moins (${String(Math.round(bd.bc*10)/10).replace(".",",")} buts par match).`]);
    teams.forEach(c=>{ const dom=D.cal.filter(m=>m.j<=j&&m.res&&m.home===c), ext=D.cal.filter(m=>m.j<=j&&m.res&&m.away===c);
      if(dom.length>=3&&dom.every(m=>m.res.h>m.res.a)) fa.push([2.2,`À domicile, ${T(c)} a gagné ses ${nbf(dom.length)} matchs.`]);
      if(ext.length>=3&&ext.every(m=>m.res.a<m.res.h)) fa.push([2.1,`À l'extérieur, ${T(c)} cherche toujours sa première victoire (${nbf(ext.length)} défaites).`]); });
    // deux tendances, en alternant d'une journée à l'autre pour ne pas répéter les mêmes
    fa.sort((a,b)=>b[0]-a[0]); const pool=fa.slice(0,6);
    if(pool.length){ const a=pool[j%pool.length], b=pool.length>1?pool[(j+1+Math.floor(pool.length/2))%pool.length]:null;
      { const pre=pick(["À noter, ","Sur la durée, ",""]); P4.push(pre?pre+lc0(a[1]):a[1]); } if(b&&b!==a) P4.push(b[1]); } }
  const d=ms.find(m=>m.date)?.date;
  // l'ordre des paragraphes change d'une journée à l'autre : classement puis joueurs, ou l'inverse
  const lab=new Map([[P1,"Les résultats"],[P2,"Au classement"],[P3,"Les individualités"],[P4,"Les tendances"],[P5,"La suite"]]);
  const corps=(j%2?[P1,P2,P4,P3,P5]:[P1,P3,P2,P4,P5]).filter(x=>x.length);      // petit intertitre par paragraphe : plus facile à parcourir
  return {j,title,chapo,paras:corps.map(x=>x.join(" ")),heads:corps.map(x=>lab.get(x)),focus,fig,complete,n:done.length,of:ms.length,date:d};
}

function pUne(arg){
  const Js=uneJs();
  if(!Js.length) return pageHead("À la une",false)+`<main><div class="empty">Les articles apparaîtront après la première journée jouée.</div></main>`;
  if(arg){ const j=+arg, a=journeeArticle(j);
    if(!a) return pageHead("À la une")+`<main><div class="empty">Pas encore d'article pour cette journée.</div></main>`;
    uneMark(j);
    const txt=[a.title,"",a.chapo,"",...a.paras,...(a.focus?["","Focus "+a.focus.team+" : "+a.focus.title,a.focus.text,...a.focus.st.map(([l,v])=>l+" : "+v)]:[]),...(a.fig?["","Le chiffre : "+a.fig]:[]),...(septTxt(j)?["",septTxt(j)]:[])].join("\n");
    DEB_TXT["une|"+j]=txt;
    const i=Js.indexOf(j), nw=Js[i-1], od=Js[i+1];
    return pageHead("À la une")+`<main>
      <div class="deb une-a"><div class="une-m">Journée ${j}${a.date?", "+wkLabel(a.date):""}${a.complete?"":` <span class="une-p">${a.n}/${a.of} matchs</span>`}</div>
      <h3>${esc(a.title)}</h3><p class="deb-ch">${esc(a.chapo)}</p>${a.paras.map((p,i)=>`${a.heads&&a.heads[i]?`<h4 class="art-h">${a.heads[i]}</h4>`:""}<p>${esc(p)}</p>`).join("")}
      ${a.focus?`<button class="une-fo" data-go="${a.focus.go}"><small>Focus ${esc(a.focus.team)}</small><b>${esc(a.focus.title)}</b><span>${esc(a.focus.text)}</span>${a.focus.st.length?`<dl class="une-st">${a.focus.st.map(([l,v])=>`<dt>${l}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`:""}<em>Lire le débrief du match ›</em></button>`:""}
      ${a.fig?`<p class="deb-f"><b>Le chiffre :</b> ${esc(a.fig)}</p>`:""}
      <button class="deb-c" data-deb="${esc("une|"+j)}">Copier l'article</button></div>
      ${septHTML(j)?`<h2>Les 7 de la journée${tipI(`${cap1(G_("le meilleur gardien","la meilleure gardienne"))} et les six meilleures notes de la journée. ${NOTE_AVERT}`)}</h2>${septHTML(j)}`:""}
      <h2>Les matchs de la journée</h2><div class="list">${D.cal.filter(m=>m.j===j).map(m=>matchRow(m,{deb:true})).join("")}</div>
      <div class="une-nav">${od?`<button class="more" data-go="une/${od}" data-rep>‹ Journée ${od}</button>`:"<span></span>"}${nw?`<button class="more" data-go="une/${nw}" data-rep>Journée ${nw} ›</button>`:"<span></span>"}</div>
      ${stamp()}</main>`; }
  return pageHead("À la une",false)+`<main>
    ${Js.map((j,i)=>{ const a=journeeArticle(j); if(!a) return "";
      return (i===4?`<details class="une-old"><summary>Journées précédentes (${Js.length-4})</summary>`:"")+`<button class="une" data-go="une/${j}"><span class="une-m">Journée ${j}${a.date?", "+wkLabel(a.date):""}${a.complete?"":` <span class="une-p">${a.n}/${a.of} matchs</span>`}${uneNew(j)?` <span class="nv2">Nouveau</span>`:""}</span>
        <b>${esc(a.title)}</b><span>${esc(a.chapo)}</span>${a.focus?`<span class="une-r ${a.focus.res}">${esc(a.focus.card)}</span>`:""}<small>Lire l'article</small></button>`+(i===Js.length-1&&i>=4?`</details>`:""); }).join("")}
    ${noteTip(`Une journée incomplète est signalée par le nombre de matchs joués : son article se complète à chaque nouvelle feuille de match. Un article par journée, écrit à partir des feuilles de match et mis à jour à chaque nouveau résultat. Le débrief détaillé de chaque match reste sur sa page.`)}<button class="more ntfy-b" data-notif>${IC.bell}Être prévenu des nouveaux articles</button>${stamp()}</main>`;
}

/* ============ NOTIFICATIONS (service gratuit ntfy, envoyées par le robot) ============ */
function notifSheet(){
  DEB_TXT.ntfy=NTFY_TOPIC; DEB_TXT.ntfyT=NTFY_TOPIC_TOUS;
  const box=(t,k,titre,txt)=>`<div class="ntfy-o"><b>${titre}</b><span class="c">${txt}</span><span class="ntfy-t">${esc(t)}</span><button class="deb-c" data-copy="${k}">Copier le nom</button></div>`;
  openSheet(`<h3>Être prévenu des résultats</h3>
    <ol class="ntfy">
      <li>Installe l'appli gratuite <b>ntfy</b> (Play Store ou App Store).</li>
      <li>Dans ntfy, touche <b>+</b> puis saisis le nom d'<b>un</b> des deux abonnements :</li>
    </ol>
    ${box(NTFY_TOPIC_TOUS,"ntfyT","Tous les résultats","Chaque match du championnat dès que sa feuille est lue, avec les meilleurs buteurs, et les journées complètes.")}
    ${box(NTFY_TOPIC,"ntfy",esc(shortClub(MY_TEAM))+" seulement","Le match de "+esc(shortClub(MY_TEAM))+" avec ses buteurs, et les journées complètes.")}
    <p class="note">Le match de ${esc(shortClub(MY_TEAM))} et les journées complètes sont dans les deux : inutile de t'abonner aux deux. Touche une notification pour ouvrir le débrief ou l'article. Le samedi soir et le dimanche, le robot passe toutes les 10 minutes : compte 10 à 25 minutes après la fin du match. Sans appli, abonnement possible depuis le navigateur sur <a href="https://ntfy.sh/${encodeURIComponent(NTFY_TOPIC_TOUS)}" target="_blank" rel="noopener">ntfy.sh</a>.</p>`);
}

