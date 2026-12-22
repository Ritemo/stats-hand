/* Stats Hand : Projection, fiches joueur et gardien, débriefs, onglet _Matchs, discipline.
   Code commun aux deux applis (garçons et filles) : modifier dans stats-hand seulement. */
/* ============ PROJECTION DE FIN DE SAISON ============
   Les matchs restants sont simulés 5 000 fois avec le modèle des cotes (force des équipes + avantage du terrain,
   écart tiré au hasard autour de la prévision). On compte la place finale de chaque équipe dans chaque simulation.
   Le tirage est fixé par les données : la page affiche toujours les mêmes chiffres tant qu'aucun résultat n'arrive. */
let PROJ={};
/* Projection de fin de saison (tirages aléatoires des matchs restants). jMax : « telle qu'on la voyait à l'issue de la journée jMax »
   (résultats des journées suivantes ignorés), pour mesurer dans les articles ce qu'une journée a changé. Sans jMax : aujourd'hui. */
function projection(jMax,N=5000){
  const J=jMax||999, key=D.at+"|"+D.cal.filter(m=>m.res).length+"|"+J+"|"+N; if(PROJ[key]) return PROJ[key];
  const games=(D.evo?D.evo.games:[]).filter(g=>g.j<=J), teams=[...new Set((D.evo?D.evo.games:[]).map(g=>g.club))]; if(!teams.length) return null;
  const rest=D.cal.filter(m=>!(m.res&&m.j<=J)&&teams.includes(m.home)&&teams.includes(m.away));
  const M=modelBefore(J+1); if(!M) return null;
  const base={}; teams.forEach(t=>{ const gs=games.filter(g=>g.club===t);
    base[t]={pts:gs.reduce((s,g)=>s+(g.bp>g.bc?3:g.bp===g.bc?2:1),0),diff:gs.reduce((s,g)=>s+g.bp-g.bc,0),bp:gs.reduce((s,g)=>s+g.bp,0),j:gs.length}; });
  const avg=games.reduce((s,g)=>s+g.bp,0)/Math.max(1,games.length);
  let seed=7; for(const ch of D.cal.filter(m=>m.res).map(m=>m.j+m.home+m.res.h+"-"+m.res.a).join("|")) seed=(seed*31+ch.charCodeAt(0))>>>0;   // même tirage tant que les résultats ne changent pas
  const rnd=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
  const gauss=()=>{let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
  const n=teams.length, pos={}, ptsS={}; teams.forEach(t=>{pos[t]=new Array(n).fill(0); ptsS[t]=[];});
  const exp=rest.map(m=>({h:m.home,a:m.away,d:(M.r[m.home]||0)-(M.r[m.away]||0)+ODDS.home}));
  // la force de chaque équipe n'est connue qu'à peu près (quelques matchs, forme qui varie) : à chaque saison simulée,
  // on la décale un peu au hasard, sinon la projection est trop sûre d'elle (ex. 99 % de titre avec 1 point d'avance)
  const incert=t=>M.sigma*Math.sqrt(1/Math.max(1,base[t].j)+0.03);
  for(let s=0;s<N;s++){
    const st={}, u={}; teams.forEach(t=>{ st[t]={pts:base[t].pts,diff:base[t].diff,bp:base[t].bp}; u[t]=incert(t)*gauss(); });
    for(const e of exp){ const k=Math.round(e.d+u[e.h]-u[e.a]+M.sigma*gauss()), H=st[e.h], A=st[e.a];
      H.pts+=k>0?3:k===0?2:1; A.pts+=k<0?3:k===0?2:1; H.diff+=k; A.diff-=k; H.bp+=avg+k/2; A.bp+=avg-k/2; }
    teams.slice().sort((a,b)=>st[b].pts-st[a].pts||st[b].diff-st[a].diff||st[b].bp-st[a].bp||rnd()-0.5).forEach((t,i)=>{pos[t][i]++;});
    teams.forEach(t=>ptsS[t].push(st[t].pts));
  }
  const q=(arr,p)=>{const a=arr.slice().sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(p*a.length))];};
  const rows=teams.map(t=>{ const P=pos[t].map(c=>c/N), mean=ptsS[t].reduce((s,v)=>s+v,0)/N;
    let lo=0,acc=0; while(acc+P[lo]<0.1&&lo<n-1){acc+=P[lo];lo++;} let hi=n-1; acc=0; while(acc+P[hi]<0.1&&hi>0){acc+=P[hi];hi--;}
    return {club:t,now:base[t].pts,j:base[t].j,mean,p10:q(ptsS[t],0.1),p90:q(ptsS[t],0.9),P,p1:P[0],top3:P[0]+P[1]+(P[2]||0),last:P[n-1],lo:lo+1,hi:hi+1,
      exp:P.reduce((s,p,i)=>s+p*(i+1),0)}; }).sort((a,b)=>a.exp-b.exp||b.mean-a.mean);
  return PROJ[key]={key,rows,rest:rest.length,n,played:D.cal.filter(m=>m.res&&m.j<=J).length};
}
const pctP=p=>p>=0.995?"> 99 %":p<=0?"-":p<0.005?"< 1 %":Math.round(p*100)+" %";
function pProjection(){
  const P=projection();
  if(!P) return pageHead("Projection")+`<main><div class="empty">Il faut quelques résultats pour lancer la projection.</div></main>`;
  if(!P.rest) return pageHead("Projection")+`<main><div class="empty">Tous les matchs sont joués : le classement est définitif.</div></main>`;
  const me=P.rows.find(r=>r.club===MY_TEAM);
  const strip=r=>`<span class="pj-strip" aria-hidden="true">${r.P.map((p,i)=>`<i style="opacity:${p<0.005?0.08:0.18+0.82*Math.min(1,p/Math.max(...r.P))}" title="${i+1}e : ${pctP(p)}"></i>`).join("")}</span>`;
  return pageHead("Projection")+`<main>
    ${me?`<div class="deb"><div class="une-m">${esc(shortClub(MY_TEAM))}</div>
      <p style="margin:0 0 6px"><b>${pctP(me.p1)}</b> de chances de finir premier, <b>${pctP(me.top3)}</b> sur le podium.</p>
      <p class="c" style="margin:0">Place la plus probable : entre le ${ordD(me.lo)} et le ${ordD(me.hi)} rang (8 cas sur 10). Points en fin de saison : entre ${me.p10} et ${me.p90} (${me.now} aujourd'hui).</p></div>`:""}
    <h2>Toutes les équipes <span class="h2s">${P.rest} matchs restants</span></h2>
    <div class="list">${P.rows.map((r,i)=>`<button class="row pj${r.club===MY_TEAM?" mine":""}" data-go="club/${slug(r.club)}">
      <span class="rank">${i+1}</span>${logoHTML(r.club,32)}<span class="who"><span class="n">${esc(shortClub(r.club))}</span>
      <span class="c">${[r.p1>=0.005?"1er "+pctP(r.p1):"",r.top3>=0.005?"podium "+pctP(r.top3):"",r.last>=0.005?"dernier "+pctP(r.last):""].filter(Boolean).join(", ")||"milieu de tableau"}</span>${strip(r)}</span>
      <span class="val"><span class="num">${Math.round(r.mean)}</span><span class="s">pts prévus</span></span></button>`).join("")}</div>
    ${noteTip(`Chaque saison restante est simulée 5 000 fois à partir des pronostics (force de chaque équipe d'après ses résultats, adversaires et avantage du terrain). La bande sous chaque nom montre les places possibles, de la 1re à la ${P.n}e : plus la case est foncée, plus la place est probable. Une estimation, pas une prédiction : blessures, effectifs et forme du moment n'y sont pas. ${P.played<40?"Peu de matchs joués : à prendre avec beaucoup de recul.":""}`)}${stamp()}</main>`;
}

/* ============ FICHE JOUEUR : MATCH PAR MATCH ============ */
const nnP=s=>norm(s).replace(/\([^)]*\)/g,"").replace(/[^a-z]/g,"");
function playerMatches(p){
  const E=D.evo, d=E&&E.pj[p.club+"|"+p.name]; if(!d) return [];
  const me=nnP(p.name), out=[];
  for(let j=1;j<=E.maxJ;j++){
    const b=d.b[j-1], t=d.t[j-1]; if(b==null&&t==null) continue;
    const m=D.cal.find(x=>x.j===j&&(x.home===p.club||x.away===p.club)); if(!m||!m.res) continue;
    const s=m.home===p.club?"h":"a", I=m.info||{};
    const ev=(I.ev||[]).filter(e=>e.s===s&&e.n&&nnP(e.n)===me);
    const m7=(I.m7||[]).filter(x=>x.club===p.club&&nnP(x.nom)===me).reduce((a,x)=>a+x.n,0);
    out.push({j,m,s,b:b||0,t:t||0,m7,ex:ev.filter(e=>e.c==="X").length,goals:ev.filter(e=>e.c==="B"||e.c==="P").map(e=>e.t),named:!!(I.ev||[]).some(e=>e.n)});
  }
  return out;
}
function playerMatchesHTML(p){
  const L=playerMatches(p); if(!L.length) return "";
  const rows=L.map(x=>{ const r=x.m.res, my=x.s==="h"?r.h:r.a, op=x.s==="h"?r.a:r.h, res=my>op?"V":my<op?"D":"N", adv=x.s==="h"?x.m.away:x.m.home;
    return `<button class="pm-row" data-go="duel/${x.j}/${slug(x.m.home)}"><span class="res ${res}">${res}</span><span class="pm-a">J${x.j} ${x.s==="h"?"contre":"à"} ${esc(shortClub(adv))}<small>${my}-${op}</small></span>
      <span class="pm-v"><b>${x.b}</b>${x.t>x.b?`/${x.t}`:""}</span><span class="pm-x">${(()=>{const q=noteDe(p.club,p.name,x.j);return q&&q.note!=null?`Note ${ntB(q.note)} `:"";})()}${x.m7?`${x.m7} sur 7 m`:""}${x.m7&&x.ex?", ":""}${x.ex?`${x.ex} × 2 min`:""}</span></button>`; }).join("");
  // séries et moments des buts (déroulé nominatif)
  const sc=L.map(x=>x.b>0); let cur=0; for(let i=sc.length-1;i>=0&&sc[i];i--) cur++;
  let best=0,run=0; sc.forEach(v=>{run=v?run+1:0;best=Math.max(best,run);});
  const G=L.filter(x=>x.named).flatMap(x=>x.goals), h1=G.filter(t=>t<=1800).length, late=G.filter(t=>t>3000).length;
  const facts=[];
  if(cur>=2) facts.push(`a marqué lors de ${cur===L.length?"tous ses":`ses ${cur} derniers`} matchs`);
  else if(best>=3) facts.push(`meilleure série : ${best} matchs de suite avec au moins un but`);
  if(G.length>=6) facts.push(`${Math.round(100*h1/G.length)} % de ses buts en 1re mi-temps, ${Math.round(100*(G.length-h1)/G.length)} % en 2e`);
  if(late>=3) facts.push(`${late} buts dans les 10 dernières minutes`);
  return `<div class="chart" style="margin-top:14px"><h3>Match par match</h3>
    ${facts.length?`<p class="pm-f">${esc(cap1(facts.join(" ; ")))}.</p>`:""}
    <div class="pm">${rows}</div><div class="legend"><span>Buts / tirs, 7 m et exclusions d'après les feuilles de match. Note sur 10 : seulement buts, tirs, exclusions et déroulé, sans la défense ni les passes.</span></div></div>`;
}
const cap1=s=>s.charAt(0).toUpperCase()+s.slice(1);

/* ============ FICHE GARDIEN ============ */
function keeperMatches(k){
  const me=nnP(k.name), out=[];
  D.cal.filter(m=>m.res&&(m.home===k.club||m.away===k.club)).sort((a,b)=>a.j-b.j).forEach(m=>{
    const I=m.info||{}, ev=I.ev||[]; if(!ev.some(e=>e.n)) return;
    const s=m.home===k.club?"h":"a", sv=ev.filter(e=>e.c==="A"&&e.s===s&&e.n);
    const mine=sv.filter(e=>nnP(e.n)===me).length; if(!mine) return;
    const others=sv.length-mine, rl=(APP.relaisGardiens||[]).some(r=>r.j===m.j&&(r.club||MY_TEAM)===k.club);
    if(rl){ const q=noteDe(k.club,k.name,m.j);   // relais sans arrêt (config.js) : buts encaissés partagés comme pour la note
      if(q&&q.gk){ out.push({j:m.j,m,s,sv:mine,solo:false,rel:true,conc:q.conc,pct:q.pct}); return; } }
    const conc=s==="h"?m.res.a:m.res.h;
    out.push({j:m.j,m,s,sv:mine,solo:!others,conc,pct:!others?mine/(mine+conc):null});
  });
  return out;
}
// page d'un match joué : arrêts de chaque gardien, % d'arrêts de l'équipe (le % individuel n'est connu que pour un gardien seul dans le match)
function gardiensMatchHTML(m){
  const ev=(m.info&&m.info.ev)||[]; if(!m.res||!ev.some(e=>e.n)) return "";
  const col=s=>{ const club=s==="h"?m.home:m.away, conc=s==="h"?m.res.a:m.res.h, by=new Map();
    ev.filter(e=>e.c==="A"&&e.s===s&&e.n).forEach(e=>{ const k=nnP(e.n); if(!by.has(k)) by.set(k,{name:e.n,sv:0}); by.get(k).sv++; });
    (APP.relaisGardiens||[]).filter(r=>r.j===m.j&&(r.club||MY_TEAM)===club).forEach(r=>{ if(!by.has(nnP(r.nom))) by.set(nnP(r.nom),{name:r.nom,sv:0}); });
    const L=[...by.values()].sort((a,b)=>b.sv-a.sv), tot=L.reduce((a,x)=>a+x.sv,0);
    const nom=n=>{ const k=D.keepers.find(x=>x.club===club&&nnP(x.name)===nnP(n)); return k?k.name:n; };
    return `<div class="list mini">${L.length?L.map(x=>`<div class="mini-row"><span>${esc(pName(nom(x.name)))}</span><b>${x.sv}</b></div>`).join(""):`<div class="mini-row"><span>Aucun arrêt noté</span></div>`}
      <div class="mini-row"><span>${tot}/${tot+conc} tirs</span><b>${fmtPct(tot/(tot+conc||1))}</b></div></div>`; };
  return `<h2>${G_("Gardiens","Gardiennes")} du match${tipI(`Arrêts de chaque ${G_("gardien","gardienne")} d'après la feuille de match. Le pourcentage est celui de l'équipe : arrêts divisés par les tirs cadrés (arrêts + buts encaissés). Quand deux ${G_("gardiens","gardiennes")} se relaient, la feuille ne dit pas qui était dans le but sur chaque but encaissé.`)}</h2><div class="two">${col("h")}${col("a")}</div>`;
}
function keeperSheet(k){
  const rk=[...D.keepers].filter(x=>x.matchs>0).sort((a,b)=>b.arrets-a.arrets||a.matchs-b.matchs).findIndex(x=>x.club===k.club&&x.name===k.name)+1;
  const L=keeperMatches(k), best=L.reduce((a,x)=>!a||x.sv>a.sv?x:a,null), solo=L.filter(x=>x.solo||x.rel);
  const pctAll=solo.length?solo.reduce((s,x)=>s+x.sv,0)/solo.reduce((s,x)=>s+x.sv+x.conc,0):null;
  const rows=L.map(x=>{ const r=x.m.res, my=x.s==="h"?r.h:r.a, op=x.s==="h"?r.a:r.h, res=my>op?"V":my<op?"D":"N", adv=x.s==="h"?x.m.away:x.m.home;
    return `<button class="pm-row" data-go="duel/${x.j}/${slug(x.m.home)}"><span class="res ${res}">${res}</span><span class="pm-a">J${x.j} ${x.s==="h"?"contre":"à"} ${esc(shortClub(adv))}<small>${my}-${op}</small></span>
      <span class="pm-v"><b>${x.sv}</b></span><span class="pm-x">${(()=>{const q=noteDe(k.club,k.name,x.j);return q&&q.note!=null?`Note ${ntB(q.note)} `:"";})()}${x.pct!=null?fmtPct(x.pct)+" d'arrêts":DEB_F?"gardiennes en alternance":"gardiens en alternance"}</span></button>`; }).join("");
  const g=DEB_F?"gardienne":"gardien";
  openSheet(`<h3>${nameHTML(k.name)}</h3><p class="c">${esc(k.club)}, ${g}</p><div class="stats">
    <div class="stat"><div class="num">${k.arrets}</div><div class="l">Arrêts</div></div>
    <div class="stat"><div class="num">${k.matchs?fmt1(k.arrets/k.matchs):"-"}</div><div class="l">Arrêts par match</div></div>
    <div class="stat"><div class="num">${rk?ordM(rk):"-"}</div><div class="l">${cap1(g)} du championnat</div></div>
    <div class="stat"><div class="num">${k.matchs}</div><div class="l">Matchs</div></div>
    ${best?`<div class="stat"><div class="num">${best.sv}</div><div class="l">Meilleur match (J${best.j})</div></div>`:""}
    ${(()=>{ const o=noteMoy(k.club,k.name); return o?`<div class="stat"><div class="num">${fmt1(o.sai)}</div><div class="l">Note de saison (${o.n} match${o.n>1?"s":""})${tipI((o.cum?`Moitié notes des matchs (moyenne ${fmt1(o.avg)}, médiane ${fmt1(o.med)}), moitié pourcentage d'arrêts cumulé sur la saison (${fmtPct(o.cum.sv/o.cum.ti)}, ${o.cum.sv} arrêts sur ${o.cum.ti} tirs) : ${fmt1(o.brut)}. `:`Moitié moyenne (${fmt1(o.avg)}), moitié médiane (${fmt1(o.med)}) des notes : ${fmt1(o.brut)}. `)+`Ajustée selon les matchs manqués : rien si tu as joué autant de matchs que le plus assidu ; sinon la note est un peu ramenée vers 5,5 pour chaque match manqué, car elle est moins significative.`)}</div></div>`:""; })()}
    ${pctAll!=null?`<div class="stat"><div class="num">${fmtPct(pctAll)}</div><div class="l">Arrêts sur tirs cadrés${solo.length<L.length?` (${solo.length} match${solo.length>1?"s":""} où les buts encaissés ${DEB_F?"par elle":"par lui"} sont connus)`:""}</div></div>`:""}
  </div>${L.length?`<div class="chart" style="margin-top:14px"><h3>Match par match</h3><div class="pm">${rows}</div>
    <div class="legend"><span>Arrêts d'après le déroulé des feuilles de match. % d'arrêts : arrêts / (arrêts + buts encaissés), seulement quand ${DEB_F?"elle était seule":"il était seul"} dans le but.</span></div></div>`
    :`<p class="note">Le détail match par match apparaît dès que le déroulé nominatif des feuilles de match est disponible.</p>`}`);
}

/* ============ DÉBRIEF DU MATCH (style article) ============
   Écrit à partir des données du match : déroulé nominatif lu par le robot sur la feuille de match, stats de la journée,
   parcours et classement des deux équipes. Titre, chapeau, récit en deux temps, chute, joueurs clés et chiffre du match.
   Les tournures sont tirées au sort, mais le tirage dépend du match : un match donné garde toujours le même texte. */
const DEB_F = !!APP.feminin;                        // true pour une équipe féminine (accords : buteuse, gardienne, elles...)
const GENTILES = [                          // mot du nom du club (minuscules, sans accent), gentilé masculin, féminin
  ["palente","Bisontins","Bisontines"],["lure","Lurons","Luronnes"],["doubs central","Baumois","Baumoises"],["riolais","Riolais","Riolaises"],
  ["maiche","Maîchois","Maîchoises"],["monts de gy","Gylois","Gyloises"],["franois","Franoisiens","Franoisiennes"],["danjoutin","Danjoutinois","Danjoutinoises"],
  ["vesulien","Vésuliens","Vésuliennes"],["gilley","Gillois","Gilloises"],["pontarlier","Pontissaliens","Pontissaliennes"],
  ["montbeliard","Montbéliardais","Montbéliardaises"],["beex","Montbéliardais","Montbéliardaises"],["auxois","Montbardois","Montbardoises"],["arbois","Arboisiens","Arboisiennes"],
  ["longvic","Longviciens","Longviciennes"],["chevigny","Chevignois","Chevignoises"],["mamirolle","Mamirollais","Mamirollaises"],
  ["quingey","Quingeois","Quingeoises"],["ledonienne","Lédoniens","Lédoniennes"]];
const VILLES = [                            // mot du nom du club, ville utilisée dans les textes (« Rioz s'impose »)
  ["riolais","Rioz"],["doubs central","Baume-les-Dames"],["lure","Lure"],["maiche","Maîche"],["monts de gy","Gy"],["franois","Franois"],
  ["danjoutin","Danjoutin"],["vesulien","Vesoul"],["gilley","Gilley"],["pontarlier","Pontarlier"],["beex","Montbéliard"],["montbeliard","Montbéliard"],
  ["auxois","Montbard"],["arbois","Arbois"],["longvic","Longvic"],["chevigny","Chevigny"],["mamirolle","Mamirolle"],["quingey","Quingey"],["ledonienne","Lons-le-Saunier"]];
function evParse(s){
  return (s||"").split("|").filter(Boolean).map(x=>{const p=x.split(":");return {t:+p[0],c:p[1],s:p[2]==="D"?"h":"a",n:p.slice(3).join(":").trim()};})
    .filter(e=>!isNaN(e.t)&&e.c).sort((a,b)=>a.t-b.t);
}
function nmFull(n){ const s=splitName(n), cw=x=>x.toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu,(y,p,c)=>p+c.toUpperCase());
  return (s.first?cw(s.first)+" ":"")+cw(s.last||n); }
function debrief(m){
  if(!m.res) return null;
  if(m.home!==MY_TEAM&&m.away!==MY_TEAM) return debrief_(m);
  const S=seqOf("deb"), k=m.j+"|"+m.home; if(S.cache[k]) return S.cache[k];
  D.cal.filter(x=>x.res&&(x.home===MY_TEAM||x.away===MY_TEAM)&&x.j<=m.j&&!S.cache[x.j+"|"+x.home]).sort((a,b)=>a.j-b.j)
    .forEach(x=>{ S.cache[x.j+"|"+x.home]=debrief_(Object.assign(Object.create(x),{__seq:S})); });
  return S.cache[k]||debrief_(m);
}
function debrief_(m){
  const r=m.res; if(!r) return null;
  const I=m.info||{}, ev=I.ev||[], F=DEB_F;
  let seed=0; for(const ch of m.j+"|"+m.home+"|"+m.away) seed=(seed*31+ch.charCodeAt(0))>>>0;
  const rnd=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
  // variante tournante : pour une même équipe, deux journées de suite ne reprennent pas la même tournure au même endroit
  const pick=m.__seq?seqPick(m.__seq):(a=>a[(m.j+seed%7+slotOf())%a.length]);
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const g={e:F?"e":"",il:F?"elle":"il",Il:F?"Elle":"Il",gk:F?"gardienne":"gardien",but:F?"buteuse":"buteur",j:F?"joueuse":"joueur",
    att:F?"attaquantes":"attaquants",aut:F?"autrice":"auteur",un:F?"une":"un"};
  const tN=proseName;
  const O={h:"a",a:"h"}, club={h:m.home,a:m.away}, T={h:tN(m.home),a:tN(m.away)};
  const de=deE;
  const mn=t=>{const v=Math.min(60,Math.max(1,Math.ceil(t/60)));return v===1?"1re":v+"e";};
  const sc=(h,a)=>`${h}-${a}`, nm=n=>n?nmFull(n):"";
  const plur=plurE;
  const nbL=["zéro","un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix"], nb=n=>n<=10?nbL[n]:String(n);
  // ---- chronologie des buts
  let G=[]; const goalsEv=ev.filter(e=>e.c==="B"||e.c==="P");
  if(goalsEv.length&&goalsEv.filter(e=>e.s==="h").length===r.h&&goalsEv.filter(e=>e.s==="a").length===r.a){
    let h=0,a=0; G=goalsEv.map(e=>{e.s==="h"?h++:a++;return {t:e.t,s:e.s,n:e.n,p:e.c==="P",h,a};});
  } else if(I.der&&I.der.length){
    let h0=0,a0=0; I.der.forEach(([t,h,a])=>{ while(h0<h){h0++;G.push({t,s:"h",n:"",h:h0,a:a0});} while(a0<a){a0++;G.push({t,s:"a",n:"",h:h0,a:a0});} });
    if(h0!==r.h||a0!==r.a) G=[];
  }
  const N=G.length, at=t=>{let x={h:0,a:0};for(const q of G){if(q.t<=t)x=q;else break;}return x;};
  const w=r.h>r.a?"h":r.h<r.a?"a":null, l=w&&O[w], marge=Math.abs(r.h-r.a), score=sc(r.h,r.a);
  const lead=(q,s)=>s==="h"?q.h-q.a:q.a-q.h;
  // ---- statistiques individuelles
  const goals={h:{},a:{}}, pens={h:{},a:{}}, saves={h:{},a:{}}, savesT={h:[],a:[]}, excl={h:[],a:[]}, reds=[], tms={h:[],a:[]};
  ev.forEach(e=>{ if(e.c==="B"||e.c==="P"){ if(e.n){goals[e.s][e.n]=(goals[e.s][e.n]||0)+1; if(e.c==="P") pens[e.s][e.n]=(pens[e.s][e.n]||0)+1;} }
    else if(e.c==="A"){ savesT[e.s].push(e); if(e.n) saves[e.s][e.n]=(saves[e.s][e.n]||0)+1; }
    else if(e.c==="X") excl[e.s].push(e); else if(e.c==="R") reds.push(e); else if(e.c==="M") tms[e.s].push(e); });
  const pj=D.evo?D.evo.pj:{}, fnd=(s,n)=>{const k=Object.keys(pj).find(k=>k.startsWith(club[s]+"|")&&norm(k.slice(club[s].length+1))===norm(n));return k?pj[k]:null;};
  if(!Object.keys(goals.h).length&&!Object.keys(goals.a).length) ["h","a"].forEach(s=>scorers(club[s],m.j).forEach(x=>goals[s][x.name]=x.b));
  const shots=(s,n)=>{const d=fnd(s,n);return d&&d.t[m.j-1]>0?d.t[m.j-1]:null;};
  const game=s=>(D.evo?D.evo.games:[]).find(x=>x.club===club[s]&&x.j===m.j)||null;
  const top=s=>Object.entries(goals[s]).filter(([n])=>norm(n)!==PLACEHOLDER).sort((a,b)=>b[1]-a[1]||(shots(s,a[0])||99)-(shots(s,b[0])||99));
  // ---- parcours et classement
  const gamesOf=s=>(D.evo?D.evo.games:[]).filter(x=>x.club===club[s]).sort((a,b)=>a.j-b.j);
  const before=s=>gamesOf(s).filter(x=>x.j<m.j).map(resOf);
  const runOf=(arr,k)=>{let n=0;for(let i=arr.length-1;i>=0&&arr[i]===k;i--)n++;return n;};
  const ctx={}; ["h","a"].forEach(s=>{const b=before(s);ctx[s]={n:b.length,v:b.filter(x=>x==="V").length,nul:b.filter(x=>x==="N").length,d:b.filter(x=>x==="D").length,sv:runOf(b,"V"),sd:runOf(b,"D")};});
  const RH=D.evo?D.evo.rankHist:{}, nC=D.evo?D.evo.nClubs:12;
  const rk=(s,j)=>RH[club[s]]&&j>=1?RH[club[s]][j-1]:null;
  const rb={h:rk("h",m.j-1),a:rk("a",m.j-1)}, latest=D.evo&&D.evo.maxJ===m.j, ra={h:rk("h",m.j),a:rk("a",m.j)};     // classement à l'issue de la journée du match
  // ---- désignations des équipes, avec les accords
  const gent={}, ville={}; ["h","a"].forEach(s=>{const k=norm(club[s]);const x=GENTILES.find(([c])=>k.includes(c));gent[s]=x?(F?x[2]:x[1]):null;
    const v=VILLES.find(([c])=>k.includes(c)); ville[s]=v&&norm(v[1])!==norm(T[s])?v[1]:null;});
  const used={h:0,a:0}, lastF={h:null,a:null};
  const mk=(s,f)=>{ let o;
    if(f==="gent") o={t:"les "+gent[s],pl:true,fe:F,de:"des "+gent[s],a:"aux "+gent[s]};
    else if(f==="role"){ const x=s==="h"?(F?"locales":"locaux"):(F?"visiteuses":"visiteurs"); o={t:"les "+x,pl:true,fe:F,de:"des "+x,a:"aux "+x}; }
    else if(f==="leader") o={t:"le leader",pl:false,fe:false,de:"du leader",a:"au leader"};
    else if(f==="lanterne") o={t:"la lanterne rouge",pl:false,fe:true,de:"de la lanterne rouge",a:"à la lanterne rouge"};
    else if(f==="ville") o={t:ville[s],pl:false,fe:false,de:de(ville[s]),a:"à "+ville[s]};
    else o={t:T[s],pl:false,fe:false,de:de(T[s]),a:"à "+T[s]};
    o.N=cap(o.t); o.v=(a,b)=>o.pl?b:a; o.ag=b=>b+(o.fe?"e":"")+(o.pl?"s":""); return o; };
  const X=(s,first)=>{ const fs=["nom","nom"]; if(gent[s]) fs.push("gent","gent","gent"); if(ville[s]) fs.push("ville","ville"); fs.push("role");
    if(rb[s]===1&&m.j>2) fs.push("leader"); if(rb[s]===nC&&m.j>3) fs.push("lanterne");
    const f=used[s]===0||first?"nom":pick(fs.filter(x=>x!==lastF[s])); used[s]++; lastF[s]=f; return mk(s,f); };
  // ---- moments du match
  const F10=at(600), HT=at(1800);
  let maxL={h:{d:0},a:{d:0}}, ties=0, changes=0, prevSign=0;
  G.forEach(q=>{ ["h","a"].forEach(s=>{const d=lead(q,s); if(d>maxL[s].d) maxL[s]={d,t:q.t,q};});
    const sg=Math.sign(q.h-q.a); if(sg===0) ties++; else { if(prevSign&&sg!==prevSign) changes++; prevSign=sg; } });
  const neverBehind=w&&N&&G.every(q=>lead(q,w)>=0), alwaysAhead=w&&N&&G.every(q=>lead(q,w)>0);
  let decisive=null; if(w&&N){ for(let i=N-1;i>=0;i--){ const q=G[i], p=i?G[i-1]:{h:0,a:0}; if(q.s===w&&lead(q,w)>=1&&lead(p,w)<=0){decisive=q;break;} } }
  let equal=null; if(!w&&N){ for(let i=N-1;i>=0;i--){ if(G[i].h===G[i].a){equal=G[i];break;} } }
  const runs=[]; for(let i=0;i<N;){ let k=i; while(k+1<N&&G[k+1].s===G[i].s) k++;
    const cnt={}; G.slice(i,k+1).forEach(q=>{if(q.n)cnt[q.n]=(cnt[q.n]||0)+1;}); const best=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];
    runs.push({s:G[i].s,k:k-i+1,t0:G[i].t,t1:G[k].t,from:i?G[i-1]:{h:0,a:0},to:G[k],star:best&&best[1]>=2?best:null}); i=k+1; }
  const worstQ=w&&N?G.reduce((x,q)=>lead(q,w)<lead(x,w)?q:x,G[0]):null, deficit=worstQ?Math.max(0,-lead(worstQ,w)):0;
  const comeback=deficit>=5||(deficit>=3&&worstQ.t>=1500)?deficit:0;
  const lateDecided=w&&marge<=2&&decisive&&decisive.t>=3000;
  const firstGoal=s=>G.find(q=>q.s===s), last=N?G[N-1]:null;
  const saveRun=s=>{ let best=null, cur=[]; const opp=G.filter(q=>q.s===O[s]).map(q=>q.t);
    savesT[s].forEach(e=>{ if(cur.length&&(cur[cur.length-1].n!==e.n||opp.some(t=>t>cur[cur.length-1].t&&t<e.t)||e.t-cur[0].t>480)) cur=[]; cur.push(e);
      if(cur.length>=3&&(!best||cur.length>best.length)) best=[...cur]; }); return best; };
  const lateSaves=s=>savesT[s].filter(e=>e.t>=3300&&Math.abs(at(e.t).h-at(e.t).a)<=2);
  const goalsIn=(s,t0,t1)=>G.filter(q=>q.s===s&&q.t>t0&&q.t<=t1).length;
  // ---- journal de l'article : phrases datées, réparties ensuite entre les deux mi-temps
  const A=[]; const put=(t,x,k)=>{ if(x) A.push([t,x,k||""]); };
  const angle=!w?"nul":(ctx[l].n>=3&&ctx[l].d===0)?"invaincu":(ra[w]===1&&rb[w]!==1&&m.j>1)?"tete":comeback&&marge<10?"remontada"
    :lateDecided?"suspense":marge>=10?"demo":(ctx[w].n>=2&&ctx[w].v===0)?"premiere":ctx[w].sv>=2?"serie":(neverBehind&&marge>=5)?"maitrise":"std";
  // titre
  const Wn=w&&T[w], Ln=w&&T[l], Wg=w&&(gent[w]?"les "+gent[w]:T[w]);
  const TT={
    nul:[`${T.h} et ${T.a} dos à dos`,`Partage des points entre ${T.h} et ${T.a}`,`${T.h} et ${T.a} se neutralisent`,`Ni vainqueur ni vaincu entre ${T.h} et ${T.a}`,`Un nul qui ne fait les affaires de personne`],
    invaincu:[`${Wn} fait tomber l'invaincu`,`${Ln} chute pour la première fois`,`${Wn} met fin à la série ${de(Ln)}`,`L'invincibilité ${de(Ln)} s'arrête à ${Wn}`,`${Wn} brise l'élan ${de(Ln)}`],
    tete:[`${Wn} prend le pouvoir`,`${Wn} s'empare de la première place`,`${Wn} grimpe sur le trône`,`${Wn} passe en tête`,`Nouveau leader : ${Wn}`],
    remontada:[`${Wn} renverse ${Ln}`,`${Wn} revient de loin`,`Remontée gagnante pour ${Wn}`,`${Wn} ne lâche rien et s'impose`,`Le retour gagnant ${de(Wn)}`],
    suspense:[`${Wn} s'impose sur le fil`,`${Wn} arrache la victoire`,`Final à suspense, ${Wn} l'emporte`,`${Wn} gagne au bout du suspense`,`${Wn} fait la différence dans le money time`,`Victoire à l'arraché pour ${Wn}`],
    demo:[`${Wn} déroule face à ${Ln}`,`Démonstration ${de(Wn)}`,`${Wn} écrase ${Ln}`,`Récital ${de(Wn)} contre ${Ln}`,`${Wn} sans pitié pour ${Ln}`],
    premiere:[`${Wn} débloque son compteur`,`Enfin la victoire pour ${Wn}`,`${Wn} lance sa saison`,`Premier succès pour ${Wn}`],
    serie:[`${Wn} enchaîne`,`${Wn} poursuit sa série`,`${Wn} ne s'arrête plus`,`Et de ${ctx[w]?ctx[w].sv+1:0} pour ${Wn}`],
    maitrise:[`${Wn} maîtrise ${Ln}`,`${Wn} n'a jamais tremblé`,`Victoire nette ${de(Wn)}`,`${Wn} sans trembler face à ${Ln}`,`${Wn} contrôle son sujet`],
    std:[`${Wn} s'impose face à ${Ln}`,`Victoire ${de(Wn)} contre ${Ln}`,`${Wn} prend le dessus sur ${Ln}`,`${Wn} fait le travail`,`${Wn} repart avec la victoire`,`Les points pour ${Wn}`]};
  const title=pick(TT[angle])+` (${score})`;
  // chapeau
  let chapo;
  { const Wx=w?X(w,true):null, Lx=w?X(l,true):null;
    const rangs=rb.h&&rb.a&&m.j>2?` (${ordD(rb[w||"h"])} contre ${ordD(rb[l||"a"])} au coup d'envoi)`:"";
    const after="", afterS=w&&ra[w]===1&&rb[w]!==1&&angle!=="tete"?pick([` ${Wn} s'installe en tête du classement.`,` Au passage, ${Wn} prend la tête du classement.`,` ${Wn} est le nouveau leader.`]):"";
    const C={
      nul:[`${T.h} et ${T.a} se sont quittés sur un match nul (${score})${equal&&equal.t>=3300?", arraché dans les dernières minutes":""}.`,`Pas de vainqueur entre ${T.h} et ${T.a} : ${score} au coup de sifflet final.`],
      invaincu:[`Invaincu jusque-là, ${Ln} a cédé face à ${Wn} (${score})${after}.`,`${Ln} restait sur ${plur((ctx[l]||ctx.h).v,"victoire")}${(ctx[l]||ctx.h).nul?" et "+plur((ctx[l]||ctx.h).nul,"nul"):""} en ${plur((ctx[l]||ctx.h).n,"match")}. ${Wn} a mis fin à la série (${score})${after}.`],
      tete:[`En s'imposant ${score} face à ${Ln}, ${Wn} prend la tête du classement.`,`${Wn} a battu ${Ln} (${score}) et s'empare de la première place.`],
      remontada:[`Mené de ${plur(comeback,"but")}, ${Wn} a fini par renverser ${Ln} (${score}).`,`${Wn} est revenu de loin pour s'imposer face à ${Ln} (${score})${after}.`],
      suspense:[`Il a fallu attendre les dernières minutes pour départager ${T.h} et ${T.a} : ${Wn} l'emporte ${score}${after}.`,`${Wn} s'est imposé d'un souffle face à ${Ln} (${score}) au terme d'un final irrespirable${after}.`],
      demo:[`${Wn} n'a laissé aucune chance à ${Ln} (${score})${after}.`,`Large succès ${de(Wn)}, qui a surclassé ${Ln} (${score})${after}.`,`Match à sens unique entre ${T.h} et ${T.a} : ${score}, et ${Wn} n'a jamais été inquiété${after}.`.replace("inquiété",F?"inquiétée":"inquiété"),
        `${marge} buts d'écart au coup de sifflet final : ${Wn} a déroulé face à ${Ln} (${score})${after}.`,`${Ln} n'a pas existé face à ${Wn}, vainqueur ${score}${after}.`],
      premiere:[`${Wn} attendait ce moment depuis le début de saison : ${pick(["premier succès","première victoire"])} face à ${Ln} (${score}).`],
      serie:[`${Wn} enchaîne une ${ctx[w]?ctx[w].sv+1:0}e victoire de rang, cette fois face à ${Ln} (${score})${after}.`],
      maitrise:[`${Wn} a dominé ${Ln} de bout en bout (${score})${after}.`,`Jamais mené, ${Wn} a pris le meilleur sur ${Ln} (${score})${after}.`],
      std:[`${Wn} a pris le meilleur sur ${Ln} (${score})${rangs}${after}.`,`Victoire ${de(Wn)} face à ${Ln}, ${score}${after}.`]};
    if(w&&N&&(angle==="std"||angle==="serie"||angle==="maitrise")){ const hd=lead(HT,w);
      if(hd<=0) C[angle].push(`${hd<0?"Mené":"Accroché"} à la pause (${sc(HT.h,HT.a)}), ${Wn} a fait la différence en seconde période face à ${Ln} (${score})${after}.`,
        `Tout s'est joué après la pause : ${Wn} a pris le meilleur sur ${Ln} (${score}) après avoir été ${hd<0?"mené":"tenu en échec"} à la mi-temps (${sc(HT.h,HT.a)})${after}.`);
      else if(hd>=5) C[angle].push(`${Wn} a fait la différence dès la première période face à ${Ln} (${sc(HT.h,HT.a)} à la pause, ${score} au final)${after}.`);
      else C[angle].push(`En tête dès la pause (${sc(HT.h,HT.a)}), ${Wn} a confirmé en seconde période face à ${Ln} (${score})${after}.`); }
    chapo=pick(C[angle])+afterS; used.h=used.a=0; lastF.h=lastF.a=null; }
  // ---- première période
  if(N){
    const d10=F10.h-F10.a, fast=d10>=3?"h":d10<=-3?"a":null;
    if(fast){ const S=X(fast), fg=firstGoal(O[fast]); runs.forEach(x=>{if(x.s===fast&&x.t1<=720) x.used=true;});
      put(600,pick([`${S.N} ${S.v("démarre","démarrent")} pied au plancher : ${sc(F10.h,F10.a)} après dix minutes.`,
        `Entame canon ${S.de}, ${S.pl?"qui mènent":"qui mène"} ${sc(F10.h,F10.a)} à la 10e.`,
        `${S.N} ${S.v("frappe","frappent")} d'entrée et ${S.v("compte","comptent")} déjà ${nb(Math.abs(d10))} buts d'avance à la 10e (${sc(F10.h,F10.a)}).`,
        `D'entrée, ${S.t} ${S.v("prend","prennent")} les commandes : ${sc(F10.h,F10.a)} à la 10e.`,
        `${S.N} ${S.v("impose","imposent")} d'emblée son rythme et ${S.v("fait","font")} rapidement le break (${sc(F10.h,F10.a)}, 10e).`.replace("son rythme",S.pl?"leur rythme":"son rythme"),
        `Le match démarre sur un tempo imposé par ${S.t} (${sc(F10.h,F10.a)} à la 10e).`])
        +(fg&&fg.t>=540?pick([` Il faut attendre la ${mn(fg.t)} pour voir ${T[O[fast]]} trouver la faille.`,` ${T[O[fast]]} n'ouvre son compteur qu'à la ${mn(fg.t)}.`]):""));
      const back=G.filter(q=>q.t<=1800&&q.t>600).find(q=>lead(q,fast)<=1&&lead(q,fast)>=0);
      if(back){ const B=X(O[fast]); put(back.t,pick([`${B.N} ${B.v("recolle","recollent")} à ${sc(back.h,back.a)} à la ${mn(back.t)}.`,`Mais ${B.t} ${B.v("revient","reviennent")} à ${sc(back.h,back.a)} (${mn(back.t)}).`,`${B.N} ${B.v("réagit","réagissent")} et ${B.v("revient","reviennent")} à une longueur (${sc(back.h,back.a)}, ${mn(back.t)}).`])); }
    } else if(Math.abs(d10)<=1) put(600,pick([`Début de match équilibré (${sc(F10.h,F10.a)} à la 10e).`,`Les deux équipes se tiennent de près en début de rencontre (${sc(F10.h,F10.a)} à la 10e).`,
      `Entame serrée : ${sc(F10.h,F10.a)} après dix minutes.`,`Personne ne prend vraiment l'ascendant dans le premier quart d'heure${F10.h===F10.a?" ("+sc(F10.h,F10.a)+" à la 10e)":""}.`,`Les débats sont équilibrés en début de partie (${sc(F10.h,F10.a)}, 10e).`]));
    const r1=runs.filter(x=>x.t1<=1800&&x.k>=4&&!x.used).sort((a,b)=>b.k-a.k)[0];
    if(r1){ r1.used=true; put(r1.t1,runTxt(r1)); }
    const dh=HT.h-HT.a;
    if(dh===0) put(1800.5,pick([`À la pause, rien n'est fait : ${sc(HT.h,HT.a)}.`,`Les deux équipes rentrent au vestiaire à égalité (${sc(HT.h,HT.a)}).`,`Tout reste à faire à la mi-temps (${sc(HT.h,HT.a)}).`]));
    else { const s=dh>0?"h":"a", n=Math.abs(dh), S=X(s);
      put(1800.5,n>=5?pick([`${S.N} ${S.v("rentre","rentrent")} au vestiaire avec ${nb(n)} buts d'avance (${sc(HT.h,HT.a)}).`,`À la mi-temps, ${S.t} ${S.v("a","ont")} déjà fait le trou : ${sc(HT.h,HT.a)}.`,`${sc(HT.h,HT.a)} à la pause : ${S.t} ${S.v("tient","tiennent")} déjà le bon bout.`])
        :n<=2?pick([`${S.N} ${S.v("vire","virent")} en tête d'une courte longueur à la pause (${sc(HT.h,HT.a)}).`,`À la mi-temps, ${S.t} ${S.v("mène","mènent")} ${sc(HT.h,HT.a)}, rien n'est joué.`,`Courte avance ${S.de} à la pause (${sc(HT.h,HT.a)}).`])
        :pick([`${S.N} ${S.v("mène","mènent")} ${sc(HT.h,HT.a)} à la pause.`,`À la mi-temps, l'avantage est pour ${S.t} (${sc(HT.h,HT.a)}).`,`${S.N} ${S.v("vire","virent")} en tête à la pause (${sc(HT.h,HT.a)}).`])); }
  }
  function runTxt(x){ const S=X(x.s), d=lead(x.to,x.s), d0=lead(x.from,x.s), Sc=sc(x.to.h,x.to.a);
    let s=pick([`${S.N} ${S.v("place","placent")} un ${x.k}-0 entre la ${mn(x.t0)} et la ${mn(x.t1)}`,`Un ${x.k}-0 ${S.de} entre la ${mn(x.t0)} et la ${mn(x.t1)} change la donne`,
      `${S.N} ${S.v("enchaîne","enchaînent")} ${nb(x.k)} buts sans réponse (${mn(x.t0)}-${mn(x.t1)})`,`Entre la ${mn(x.t0)} et la ${mn(x.t1)}, ${S.t} ${S.v("passe","passent")} un ${x.k}-0`,
      `${S.N} ${S.v("signe","signent")} une série de ${x.k}-0 (${mn(x.t0)}-${mn(x.t1)})`]);
    if(x.star) s+=pick([`, avec ${nb(x.star[1])} buts ${de(nm(x.star[0]))}`,`, dont ${nb(x.star[1])} réalisations ${de(nm(x.star[0]))}`,`, avec ${nm(x.star[0])} en fer de lance (${x.star[1]} buts)`]);
    if(d===0) s+=pick([` : retour à égalité (${Sc})`,`, et le score revient à égalité (${Sc})`,` : tout est à refaire (${Sc})`]);
    else if(d>0&&d0<0) s+=pick([` : ${S.t} ${S.v("passe","passent")} devant (${Sc})`,`, et le match bascule (${Sc})`,` : le score a changé de camp (${Sc})`]);
    else if(d>0&&d0===0) s+=pick([` : l'écart est fait (${Sc})`,`, et l'écart se creuse (${Sc})`]);
    else if(d<0) s+=pick([` : l'écart retombe à ${plur(-d,"but")} (${Sc})`,`, et il n'y a plus que ${plur(-d,"but")} d'écart (${Sc})`]);
    else s+=pick([` (${Sc})`,`, ${Sc} au bout`,` : ${Sc}`]);
    return s+"."; }
  // ---- seconde période
  if(N){
    const h2={h:r.h-HT.h,a:r.a-HT.a};
    if(w&&comeback){ const S=X(w);
      put(worstQ.t,pick([`${S.ag("Mené").replace(/^./,c=>c)} de ${plur(comeback,"but")} à la ${mn(worstQ.t)} (${sc(worstQ.h,worstQ.a)}), ${S.t} ${S.v("ne lâche","ne lâchent")} rien.`,
        `À la ${mn(worstQ.t)}, ${S.t} ${S.v("est","sont")} ${S.ag("mené")} de ${plur(comeback,"but")} (${sc(worstQ.h,worstQ.a)}). Le plus dur reste à faire.`,
        `${S.N} ${S.v("compte","comptent")} jusqu'à ${plur(comeback,"but")} de retard (${sc(worstQ.h,worstQ.a)}, ${mn(worstQ.t)}), mais ${S.v("garde","gardent")} la tête froide.`])); }
    const mx=w&&maxL[w].d>=6&&maxL[w].t>1800?maxL[w]:null;
    if(mx&&!comeback){ const S=X(w); put(mx.t,pick([`L'écart grimpe jusqu'à ${nb(mx.d)} buts à la ${mn(mx.t)} (${sc(mx.q.h,mx.q.a)}).`,`${S.N} ${S.v("compte","comptent")} jusqu'à ${nb(mx.d)} longueurs d'avance à la ${mn(mx.t)} (${sc(mx.q.h,mx.q.a)}).`,
      `À la ${mn(mx.t)}, l'avance ${S.de} culmine à ${nb(mx.d)} buts (${sc(mx.q.h,mx.q.a)}).`,`${S.N} ${S.v("creuse","creusent")} l'écart jusqu'à +${mx.d} (${sc(mx.q.h,mx.q.a)}, ${mn(mx.t)}) et ${S.v("tue","tuent")} le suspense.`])); }
    const r2=runs.filter(x=>x.t0>1800&&x.k>=4&&!x.used&&!(mx&&x.s===w&&x.to.t===mx.t)).sort((a,b)=>b.k-a.k)[0];
    if(r2){ r2.used=true; put(r2.t1,runTxt(r2).replace(/\.$/,"")+(w&&r2.s===l&&marge>=3?pick([", sans suffire.",", mais trop tard.",", un sursaut sans lendemain."]):".")); }
    if(w&&h2[l]>h2[w]&&marge>=3&&!(r2&&r2.s===l)){ const S=X(l); put(3599,pick([`${S.N} ${S.v("remporte","remportent")} la seconde période (${h2.h}-${h2.a}), sans jamais vraiment revenir.`,`${S.N} ${S.v("gagne","gagnent")} la deuxième mi-temps ${h2[l]}-${h2[w]}, mais le mal était fait.`])); }
    const inRun=x=>[r2].some(y=>y&&x.t>=y.t0&&x.t<=y.t1);
    if(decisive&&!decisive.n&&lateDecided){ const S=X(w); put(decisive.t,pick([`${S.N} ${S.v("repasse","repassent")} devant à la ${mn(decisive.t)} (${sc(decisive.h,decisive.a)}), cette fois pour de bon.`,`${S.N} ${S.v("reprend","reprennent")} l'avantage à la ${mn(decisive.t)} (${sc(decisive.h,decisive.a)}) et ne le ${S.v("lâche","lâchent")} plus.`])); }
    if(decisive&&decisive.n&&decisive.t>=1800&&(lateDecided||comeback||marge<=3)&&!(decisive.t<3000&&inRun(decisive))){
      const fin=decisive.t>=3540?pick([" dans la dernière minute"," à moins d'une minute de la fin"," à quelques secondes de la sirène"]):"";
      put(decisive.t,decisive.t>=3000?pick([`C'est ${nm(decisive.n)} qui offre la victoire à ${T[w]}${fin||" à la "+mn(decisive.t)} (${sc(decisive.h,decisive.a)}).`,`Le but de la victoire porte la signature de ${nm(decisive.n)}${fin||", à la "+mn(decisive.t)} (${sc(decisive.h,decisive.a)}).`,
          `${nm(decisive.n)} fait basculer le match${fin||" à la "+mn(decisive.t)} (${sc(decisive.h,decisive.a)}).`,`${fin?cap(fin.trim()):"À la "+mn(decisive.t)}, ${nm(decisive.n)} trouve la faille et donne l'avantage décisif à ${T[w]} (${sc(decisive.h,decisive.a)}).`])
        :pick([`À la ${mn(decisive.t)}, ${nm(decisive.n)} fait passer ${T[w]} devant pour de bon (${sc(decisive.h,decisive.a)}).`,`${nm(decisive.n)} redonne l'avantage à ${T[w]} à la ${mn(decisive.t)} (${sc(decisive.h,decisive.a)}), et cette fois pour de bon.`])); }
    if(!w&&equal&&equal.t>=3000) put(equal.t,`${equal.n?nm(equal.n):T[equal.s]} égalise à la ${mn(equal.t)} (${sc(equal.h,equal.a)})`+(equal.t>=3570?pick([", sur la sirène."," dans les toutes dernières secondes."]):"."));
    if(last&&last.t>=3575&&last.n&&marge<=1&&!(decisive&&decisive===last)&&!(equal&&equal===last))
      put(last.t,pick([`${nm(last.n)} trouve le chemin des filets sur la sirène.`,`Le dernier but, sur la sirène, est l'œuvre de ${nm(last.n)}.`]));
    if(w&&marge<=3&&!(decisive&&decisive.t>=3000)){ const ten=G.filter(q=>q.t>=3240&&q.s===l&&lead(q,w)<=1).pop();
      if(ten){ const L=X(l), W2=X(w); put(ten.t,pick([`${L.N} ${L.v("revient","reviennent")} à ${sc(ten.h,ten.a)} à la ${mn(ten.t)}, mais ${W2.t} ${W2.v("tient","tiennent")} bon.`,`Le suspense dure jusqu'au bout : ${L.t} ${L.v("recolle","recollent")} à ${sc(ten.h,ten.a)} à la ${mn(ten.t)}, sans parvenir à égaliser.`])); } }
    if(w&&neverBehind&&marge>=3&&!comeback&&deficit===0){ const S=X(w); put(3600,alwaysAhead?pick([`${S.N} n'${S.v("a","ont")} pas été ${S.ag("mené")} une seule seconde.`,`De la première à la dernière minute, ${S.t} ${S.v("a","ont")} toujours eu l'avantage au score.`,`${S.N} ${S.v("a","ont")} mené de bout en bout.`]):pick([`${S.N} n'${S.v("a","ont")} jamais été ${S.ag("mené")}.`])); }
    if(changes>=4) put(3600,pick([`Un match à rebondissements : ${changes} changements de leader et ${plur(ties,"égalité")}.`,`Pas moins de ${changes} changements de leader dans cette rencontre.`]));
  }
  // temps morts qui ont pesé
  ["h","a"].forEach(s=>tms[s].forEach(e=>{ if(e.t<300||e.t>3540) return; const f=goalsIn(s,e.t,e.t+300), c=goalsIn(O[s],e.t,e.t+300);
    if(f-c>=3&&f>=3){ const S=X(s); put(e.t+1,pick([`Le temps mort demandé par ${S.t} à la ${mn(e.t)} porte ses fruits : ${f}-${c} dans les cinq minutes qui suivent.`,`Après un temps mort à la ${mn(e.t)}, ${S.t} ${S.v("repart","repartent")} de plus belle (${f}-${c} en cinq minutes).`])); } }));
  // supériorité numérique bien exploitée (servira pour « le chiffre »)
  const supNum=[];
  ["h","a"].forEach(s=>{ let bon=0; excl[O[s]].forEach(x=>{const f=goalsIn(s,x.t,x.t+120), c=goalsIn(O[s],x.t,x.t+120); bon+=f-c;});
    if(excl[O[s]].length>=3&&bon>=4) supNum.push({s,bon,n:excl[O[s]].length}); });
  // gardiens
  const kp=[];
  ["h","a"].forEach(s=>{ const sr=saveRun(s), ls=lateSaves(s);
    if(ls.length>=2&&ls[0].n) kp.push({w:3+(s===w),t:ls[ls.length-1].t,txt:pick([`Dans le money time, ${nm(ls[0].n)} sort ${nb(ls.length)} arrêts qui pèsent lourd.`,`${cap(g.gk)} ${de(T[s])}, ${nm(ls[0].n)} réalise ${nb(ls.length)} arrêts décisifs dans les cinq dernières minutes.`,`${nm(ls[0].n)} ferme la porte dans les dernières minutes (${ls.length} arrêts).`])});
    else if(sr&&sr[0].n) kp.push({w:2+(s===w),t:sr[sr.length-1].t,txt:pick([`${nm(sr[0].n)} (${T[s]}) enchaîne ${nb(sr.length)} arrêts de suite entre la ${mn(sr[0].t)} et la ${mn(sr[sr.length-1].t)}.`,
      `Entre la ${mn(sr[0].t)} et la ${mn(sr[sr.length-1].t)}, ${nm(sr[0].n)} écœure les ${g.att} adverses avec ${nb(sr.length)} arrêts consécutifs.`,`${nm(sr[0].n)} sort le grand jeu entre la ${mn(sr[0].t)} et la ${mn(sr[sr.length-1].t)} : ${nb(sr.length)} arrêts d'affilée.`,
      `Dans les buts ${de(T[s])}, ${nm(sr[0].n)} multiplie les parades (${sr.length} de suite entre la ${mn(sr[0].t)} et la ${mn(sr[sr.length-1].t)}).`])});
  });
  kp.sort((a,b)=>b.w-a.w).slice(0,1).forEach(x=>put(Math.max(x.t,600.2),x.txt));
  reds.forEach(e=>{ if(e.n) put(e.t,pick([`${nm(e.n)} ${de(T[e.s])} est exclu${g.e} définitivement à la ${mn(e.t)}.`,`Carton rouge pour ${nm(e.n)} (${T[e.s]}) à la ${mn(e.t)}.`])); });
  if(w&&N&&!A.some(x=>x[0]>2700&&x[0]<3600)){ const L=X(l), W2=X(w); put(3599,pick([`${L.N} ne ${L.v("reviendra","reviendront")} plus.`,`La fin de match ne change plus rien : ${T[w]} l'emporte ${score}.`,`${W2.N} ${W2.v("gère","gèrent")} son avance jusqu'à la sirène.`.replace("son avance",W2.pl?"leur avance":"son avance"),`${W2.N} ${W2.v("déroule","déroulent")} jusqu'au bout.`])); }
  A.sort((a,b)=>a[0]-b[0]);
  const P1=A.filter(x=>x[0]<=1800.5).map(x=>x[1]), P2=A.filter(x=>x[0]>1800.5).map(x=>x[1]);
  // ---- chute : classement, prochain rendez-vous
  let chute="";
  if(w&&latest){ const S=X(w), nx=D.cal.filter(x=>x.j>m.j&&(x.home===club[w]||x.away===club[w])).sort((a,b)=>a.j-b.j)[0];
    const opts=[];
    if(ra[w]===1) opts.push(`${S.N} ${S.v("pointe","pointent")} désormais en tête du classement.`,`Au classement, ${S.t} ${S.v("occupe","occupent")} la première place.`);
    else if(ra[w]&&rb[w]&&ra[w]<rb[w]) opts.push(`${S.N} ${S.v("gagne","gagnent")} ${plur(rb[w]-ra[w],"place")} au classement (${ordD(ra[w])}).`);
    if(nx){ const adv=nx.home===club[w]?nx.away:nx.home, dom=nx.home===club[w];
      opts.push(dom?pick([`Prochain rendez-vous : la réception ${de(tN(adv))}.`,`${S.N} ${S.v("recevra","recevront")} ${tN(adv)} lors de la prochaine journée.`]):pick([`Prochaine étape : un déplacement à ${tN(adv)}.`,`${S.N} ${S.v("se déplacera","se déplaceront")} à ${tN(adv)} lors de la prochaine journée.`])); }
    if(opts.length&&rnd()<0.8) chute=pick(opts);
  }
  const impact=impactTexte(m,w,T,F,pick);
  if(impact) chute=impact+(chute&&/^Prochain|recevra|déplacera/.test(chute)?" "+chute:"");
  const aller=D.cal.find(x=>x.home===m.away&&x.away===m.home&&x.j<m.j&&x.res);
  if(aller&&w&&!chute){ const won=(aller.home===club[w]?aller.res.h>aller.res.a:aller.res.a>aller.res.h); chute=won?`${T[w]} avait déjà gagné à l'aller (${sc(aller.res.h,aller.res.a)}).`:`${T[w]} prend sa revanche du match aller (${sc(aller.res.h,aller.res.a)}).`; }
  // ---- joueurs clés : cités dans le texte, à la manière d'un article
  const P3=[];
  // (calculés plus bas, puis insérés avant la chute)
  // ---- joueurs clés
  const key=[], seen=new Set();
  const totJ=Object.entries(pj).filter(([k])=>norm(k.split("|").slice(1).join("|"))!==PLACEHOLDER)
    .map(([k,d])=>({n:k.split("|").slice(1).join("|"),b:d.b.slice(0,m.j).reduce((a,v)=>a+(v||0),0)})).sort((a,b)=>b.b-a.b);
  const lead1=n=>totJ.length&&norm(totJ[0].n)===norm(n)&&totJ[0].b>(totJ[1]?totJ[1].b:0)?totJ[0].b:null;   // meilleur buteur à l'issue de la journée
  const record=(s,n,b)=>{const d=fnd(s,n); if(!d) return null; const prev=d.b.slice(0,m.j-1).filter(v=>v!=null);
    if(prev.length>=2&&b>=5&&b>Math.max(...prev)) return "rec"; if(prev.length>=2&&b>=1&&prev.every(v=>v===0)) return "first"; return null;};
  const scorerLine=(s,n,b)=>{ const t=shots(s,n), p=pens[s][n]||0;
    let x=t?(b===t&&b>=4?pick([`${b} buts sans le moindre échec`,`${b} sur ${t}, 100 % de réussite`,`un sans-faute à ${b} sur ${t}`]):pick([`${b} buts sur ${t} tirs`,`${b} buts (${Math.round(b/t*100)} % de réussite)`,`${b} sur ${t} au tir`,`${b} réalisations en ${t} tentatives`]))
      :pick([`${b} buts`,`${b} réalisations`]);
    if(p) x+=x.includes("(")?`, dont ${p} sur penalty`:pick([`, dont ${p} sur penalty`,` (${p} sur jet de 7 m)`]);
    const rc=record(s,n,b); if(rc==="rec") x+=pick([`, son meilleur total de la saison`,`, record personnel de la saison`]); else if(rc==="first") x+=pick([`, ${g.il} débloque son compteur de la saison`]);
    const lg=lead1(n); if(lg&&(s===w||!w)) x+=pick([`. ${g.Il} reste en tête des ${g.but}s de la poule (${lg} buts)`,`. Meilleur${g.e} ${g.but} de la poule avec ${lg} buts`,`, et toujours le titre de meilleur${g.e} ${g.but} de la poule en ligne de mire (${lg} buts)`]);
    return x; };
  const add=(s,n,txt)=>{ if(!n||seen.has(n)||norm(n)===PLACEHOLDER) return; seen.add(n); key.push({s,n,txt}); };
  if(w){ top(w).slice(0,3).filter((x,i)=>i===0||x[1]>=4).forEach(([n,b])=>add(w,n,scorerLine(w,n,b)));
    if(decisive&&decisive.n&&(lateDecided||marge<=2)) add(w,decisive.n,`${g.aut} du but de la victoire à la ${mn(decisive.t)}`); }
  else ["h","a"].forEach(s=>top(s).slice(0,2).filter((x,i)=>i===0||x[1]>=4).forEach(([n,b])=>add(s,n,scorerLine(s,n,b))));
  const gks=[]; ["h","a"].forEach(s=>Object.entries(saves[s]).forEach(([n,v])=>{ const multi=Object.keys(saves[s]).length>1; gks.push({s,n,v,pct:!multi?v/(v+(s==="h"?r.a:r.h)):null}); }));
  gks.sort((a,b)=>(b.s===w)-(a.s===w)||b.v-a.v).filter(x=>(x.v>=10&&(x.pct===null||x.pct>=0.3))||(x.pct!==null&&x.pct>=0.35&&x.v>=6)).slice(0,1).forEach(x=>{
    const opp=gks.filter(y=>y.s!==x.s).reduce((s,y)=>s+y.v,0);
    add(x.s,x.n,pick([`${x.v} arrêts`,`${x.v} parades`,`un mur avec ${x.v} arrêts`])+(x.pct!==null?` (${Math.round(x.pct*100)} %)`:"")+(opp&&x.v-opp>=3?pick([`, contre ${opp} en face`,`, ${x.v-opp} de plus que le camp d'en face`]):"")); });
  if(w){ const tl=top(l); if(tl.length&&tl[0][1]>=5) add(l,tl[0][0],pick([`côté ${T[l]}, `,`chez ${T[l]}, `,`dans le camp d'en face, `])+scorerLine(l,tl[0][0],tl[0][1])); }
  // ---- le chiffre
  const figs=[]; const gH=game("h"), gA=game("a");
  const pt=x=>x&&x.tirs?x.bp/x.tirs:null, pa=x=>x&&x.arrets!=null?x.arrets/(x.arrets+x.bc):null;
  if(pt(gH)!==null&&pt(gA)!==null&&Math.abs(pt(gH)-pt(gA))>=0.10){ const s=pt(gH)>pt(gA)?"h":"a", P=s==="h"?gH:gA, Q=s==="h"?gA:gH;
    figs.push({w:Math.abs(pt(gH)-pt(gA)),txt:pick([`${Math.round(pt(P)*100)} % de réussite au tir pour ${T[s]} (${P.bp} sur ${P.tirs}), contre ${Math.round(pt(Q)*100)} % pour ${T[O[s]]}.`,`${P.bp} buts en ${P.tirs} tirs pour ${T[s]} : ${Math.round(pt(P)*100)} % de réussite, contre ${Math.round(pt(Q)*100)} % en face.`])}); }
  const br=runs.filter(x=>!x.used).sort((a,b)=>b.k-a.k)[0];
  if(br&&br.k>=5) figs.push({w:br.k/30,txt:`${br.k}-0 : la plus longue série du match, signée ${T[br.s]} entre la ${mn(br.t0)} et la ${mn(br.t1)}.`});
  ["h","a"].forEach(s=>{const n=Object.keys(goals[s]).filter(x=>norm(x)!==PLACEHOLDER).length; if(n>=7) figs.push({w:n/70,txt:pick([`${n} ${g.but}s différent${F?"e":""}s pour ${T[s]}.`,`${T[s]} a trouvé le chemin des filets par ${n} ${g.j}s différent${F?"e":""}s.`])});});
  ["h","a"].forEach(s=>{const x=pa(s==="h"?gH:gA); if(x!==null&&x>=0.4) figs.push({w:x-0.25,txt:`${Math.round(x*100)} % d'arrêts pour ${T[s]} sur l'ensemble du match.`});});
  supNum.forEach(x=>figs.push({w:x.bon/40+(x.s===w?0.05:0),txt:pick([`+${x.bon} : le bilan ${de(T[x.s])} pendant les ${x.n} exclusions adverses.`,`À six contre cinq, ${T[x.s]} a fait mal : +${x.bon} sur les ${x.n} exclusions adverses.`])}));
  if(excl.h.length+excl.a.length>=8) figs.push({w:0.05,txt:`${excl.h.length+excl.a.length} exclusions de deux minutes dans ce match (${excl.h.length} pour ${T.h}, ${excl.a.length} pour ${T.a}).`});
  const fig=figs.sort((a,b)=>b.w-a.w)[0]||null;
  // phrases d'article sur les joueurs
  { const done=new Set(), stat=(s,n,b)=>{const t=shots(s,n);return t?`${b} sur ${t}`:plur(b,"but");};
    const extra=(s,n,b)=>{ const rc=record(s,n,b), lg=lead1(n), a=nm(n); let x="";
      if(rc==="rec") x+=pick([` ${a} signe au passage son meilleur total de la saison.`,` Un record personnel cette saison pour ${a}.`]);
      else if(rc==="first") x+=` ${a} inscrit au passage ${b>1?"ses premiers buts":"son premier but"} de la saison.`;
      if(lg&&(s===w||!w)) x+=pick([` ${a} conforte sa place de meilleur${g.e} ${g.but} de la poule (${lg} buts).`,` De quoi rester en tête des ${g.but}s de la poule pour ${a} (${lg} buts).`]);
      return x; };
    if(w){ const tw=top(w).filter(([n])=>!(decisive&&decisive.n===n&&lateDecided)), S=X(w);
      const A1=tw[0], B1=tw[1]&&tw[1][1]>=4?tw[1]:null;
      if(A1&&A1[1]>=4){ const a=nm(A1[0]), b=B1&&nm(B1[0]);
        P3.push(B1?pick([`En attaque, ${a} (${stat(w,A1[0],A1[1])}) et ${b} (${stat(w,B1[0],B1[1])}) ont fait la différence`+"."+extra(w,A1[0],A1[1])+``,
            `${S.N} ${S.v("a pu","ont pu")} compter sur ${g.un} ${a} en grande forme (${stat(w,A1[0],A1[1])}), bien ${F?"épaulée":"épaulé"} par ${b} (${stat(w,B1[0],B1[1])})`+"."+extra(w,A1[0],A1[1])+``,
            `${a} a fait souffrir la défense adverse avec ${plur(A1[1],"but")}, et ${b} en a ajouté ${B1[1]}.`+extra(w,A1[0],A1[1]),
            `Portée par ${a} (${stat(w,A1[0],A1[1])}) et ${b} (${stat(w,B1[0],B1[1])}), l'attaque ${S.de} a fait mal`+"."+extra(w,A1[0],A1[1])+``])
          :pick([`${a} a porté l'attaque ${S.de} avec ${plur(A1[1],"but")}`+"."+extra(w,A1[0],A1[1])+``,`${cap(g.aut)} de ${plur(A1[1],"but")} (${stat(w,A1[0],A1[1])}), ${a} a été le fer de lance ${S.de}`+"."+extra(w,A1[0],A1[1])+``]));
        if(B1){ const eA=extra(w,A1[0],A1[1]), eB=extra(w,B1[0],B1[1]);
          if(record(w,A1[0],A1[1])==="rec"&&record(w,B1[0],B1[1])==="rec"&&!lead1(A1[0])&&!lead1(B1[0])) P3[P3.length-1]=P3[P3.length-1].replace(eA,"")+` ${a} et ${b} signent au passage leur meilleur total de la saison.`;
          else P3[P3.length-1]+=eB; }
        done.add(A1[0]); if(B1) done.add(B1[0]); } }
    const gk=["h","a"].flatMap(s=>Object.entries(saves[s]).map(([n,v])=>({s,n,v,pct:Object.keys(saves[s]).length===1?v/(v+(s==="h"?r.a:r.h)):null})))
      .sort((a,b)=>(b.s===w)-(a.s===w)||b.v-a.v).find(x=>(x.v>=10&&(x.pct===null||x.pct>=0.3))||(x.pct!==null&&x.pct>=0.35&&x.v>=6));
    if(gk&&!P2.join(" ").includes(nm(gk.n))){ const opp=["h","a"].filter(s=>s!==gk.s).flatMap(s=>Object.values(saves[s])).reduce((a,b)=>a+b,0);
      P3.push(gk.s===w?pick([`Derrière, ${nm(gk.n)} a signé ${gk.v} arrêts${gk.pct!==null?" ("+Math.round(gk.pct*100)+" %)":""}.`,`Dans les buts, ${nm(gk.n)} (${gk.v} arrêts) a fait le reste.`,`${cap(g.un)} ${nm(gk.n)} ${F?"impériale":"impérial"} dans ses buts (${gk.v} arrêts) a complété le travail.`])
        :pick([`Côté ${T[gk.s]}, ${nm(gk.n)} a pourtant multiplié les parades (${gk.v} arrêts${opp&&gk.v>opp?", contre "+opp+" en face":""}).`,`Malgré la défaite, ${nm(gk.n)} s'est mis${g.e} en évidence dans les buts ${de(T[gk.s])} (${gk.v} arrêts).`])); }
    if(w){ const tl=top(l); if(tl.length&&tl[0][1]>=5&&!P2.join(" ").includes(nm(tl[0][0]))){ const n=nm(tl[0][0]);
      const pk=a=>{const b=a.filter(x=>!P3.some(p=>p.toLowerCase().includes("côté "+T[l].toLowerCase()))||!x.toLowerCase().includes("côté "));return pick(b.length?b:a);};
      P3.push(marge>=5?pk([`En face, ${n} (${plur(tl[0][1],"but")}) a été ${F?"la seule":"le seul"} à surnager.`,`Côté ${T[l]}, ${n} (${stat(l,tl[0][0],tl[0][1])}) a longtemps tenu les siens à flot.`,`Seul${g.e} ${n} (${plur(tl[0][1],"but")}) a vraiment surnagé côté ${T[l]}.`+extra(l,tl[0][0],tl[0][1])])
        :pk([`En face, ${n} a tout tenté (${stat(l,tl[0][0],tl[0][1])}).`+extra(l,tl[0][0],tl[0][1]),`${n} (${plur(tl[0][1],"but")}) a porté ${T[l]} jusqu'au bout.`+extra(l,tl[0][0],tl[0][1])])); } }
    if(!w){ ["h","a"].forEach(s=>{const t=top(s); if(t.length&&t[0][1]>=5) P3.push(pick([`Côté ${T[s]}, ${nm(t[0][0])} a inscrit ${plur(t[0][1],"but")}.`+extra(s,t[0][0],t[0][1]),`${nm(t[0][0])} (${stat(s,t[0][0],t[0][1])}) a été ${F?"la meilleure":"le meilleur"} ${g.but} ${de(T[s])}.`]));}); }
  }
  if(P3.length) P2.push(...P3);
  if(chute) P2.push(chute);
  return {title,chapo,paras:[P1.join(" "),P2.join(" ")].filter(Boolean),key:key.slice(0,5),fig:fig&&fig.txt,F};
}
function ordD(n){ return n===1?"1er":n+"e"; }
/* Résumé de match : ce que le résultat change pour l'équipe suivie (la nôtre si elle joue, sinon le vainqueur).
   Classement à l'issue de la journée, évolution des chances (projection), records de la saison. */
function impactTexte(m,w,T,F,pick){
  const E=enjeux(m.j); if(!E.complete) return "";
  const side=m.home===MY_TEAM?"h":m.away===MY_TEAM?"a":(w||"h"), c=side==="h"?m.home:m.away, r=E.by(c); if(!r||!r.rA) return "";
  const N=T[side], res=r.res, R=E.rows, L=R[0], out=[];
  const quoi=res==="V"?pick(["Avec ce succès","Grâce à cette victoire","Avec ces deux points de plus"]).replace("deux points de plus","trois points"):res==="N"?"Avec ce nul":pick(["Malgré cette défaite","Après ce revers"]);
  let pos;
  if(r.rA===1){ const g=r.pA-R[1].pA; pos=r.rB===1?`${N} garde la tête avec ${ptsE(r.pA)}`:`${N} prend la tête avec ${ptsE(r.pA)}`; pos+=g?`, ${ptsE(g)} devant ${proseName(R[1].club)}`:`, à égalité avec ${proseName(R[1].club)}`; }
  else { const g=L.pA-r.pA, mv=r.rB&&r.rB!==r.rA?(r.rA<r.rB?`remonte au ${ordD(r.rA)} rang`:`recule au ${ordD(r.rA)} rang`):`reste ${ordD(r.rA)}`;
    pos=`${N} ${mv} (${ptsE(r.pA)})${g?`, à ${ptsE(g)} du leader ${proseName(L.club)}`:`, à égalité de points avec le leader ${proseName(L.club)}`}`; }
  out.push(`${quoi}, ${pos.charAt(0).toLowerCase()+pos.slice(1)}.`.replace(/^(.)/,x=>x.toUpperCase()).replace(", "+N.charAt(0).toLowerCase(),", "+N.charAt(0)));
  // projection : le titre pour le haut du tableau, le podium sinon
  if(r.t1A!=null&&r.t1B!=null){ const top=r.rA<=3||r.t1A>=0.05, a=top?r.t1A:r.t3A, b=top?r.t1B:r.t3B, quoi2=top?"de titre":"de podium";
    if(a!=null&&b!=null&&Math.abs(a-b)>=0.04) out.push(pick([`Ses chances ${quoi2} passent de ${pctE(b)} à ${pctE(a)} selon la projection.`,`Selon la projection, ses chances ${quoi2} ${a>b?"montent":"tombent"} à ${pctE(a)} (${pctE(b)} avant le match).`]));
    else if(a!=null&&top&&a>=0.5) out.push(`La projection lui donne ${pctE(a)} de chances de finir ${F?"première":"premier"}.`); }
  // records de la saison pour cette équipe (au moins trois matchs avant)
  const prev=(D.evo?D.evo.games:[]).filter(g=>g.club===c&&g.j<m.j), g0=(D.evo?D.evo.games:[]).find(g=>g.club===c&&g.j===m.j);
  if(g0&&prev.length>=3){
    if(g0.bp>Math.max(...prev.map(g=>g.bp))) out.push(pick([`Avec ${g0.bp} buts, ${N} signe son total le plus élevé de la saison.`,`Jamais ${N} n'avait autant marqué cette saison (${g0.bp} buts).`]));
    else if(res==="V"&&g0.bp-g0.bc>Math.max(0,...prev.map(g=>g.bp-g.bc))) out.push(`C'est la plus large victoire ${deE(N)} cette saison (+${g0.bp-g0.bc}).`);
    else if(g0.bc<Math.min(...prev.map(g=>g.bc))) out.push(`${N} n'avait jamais encaissé aussi peu de buts cette saison (${g0.bc}).`);
    else { const moy=prev.reduce((s,g)=>s+g.bp,0)/prev.length; if(g0.bp-moy>=8) out.push(`${N} a marqué ${Math.round(g0.bp-moy)} buts de plus que sa moyenne de la saison.`); } }
  return out.join(" ");
}
function debriefHTML(m){
  const d=debrief(m); if(!d||(!d.paras.length&&!d.key.length)) return "";
  const kl="";
  const txt=[d.title,"",d.chapo,"",...d.paras,...(d.fig?["","Le chiffre : "+d.fig]:[])].join("\n");
  DEB_TXT[m.j+"|"+m.home]=txt;
  return `<h2>Le débrief</h2><div class="deb"><h3>${esc(d.title)}</h3><p class="deb-ch">${esc(d.chapo)}</p>
    <button class="deb-open" data-debmore>Lire la suite</button><div class="deb-more" hidden>${d.paras.map(p=>`<p>${esc(p)}</p>`).join("")}
    ${kl?`<div class="deb-k">${d.F?"Joueuses":"Joueurs"} clés</div><ul>${kl}</ul>`:""}${d.fig?`<p class="deb-f"><b>Le chiffre :</b> ${esc(d.fig)}</p>`:""}
    <button class="deb-c" data-deb="${esc(m.j+"|"+m.home)}">Copier le débrief</button></div></div>`;
}
const DEB_TXT={};

/* ============ ONGLET _Matchs : horaire, salle, momentum, 7 m, cartons rouges ============ */
function buildMatchs(raw,names,cal,evo){
  if(!raw.matchs) return false;
  const find=n=>names.find(x=>slug(x)===slug(n));
  let ok=false;
  rowsWithHeader(raw.matchs,"j").forEach(o=>{
    const j=toNum(o["j"]), h=find(o["domicile"]), a=find(o["exterieur"]); if(!h||!a) return;
    let m=cal.find(x=>x.j===j&&x.home===h&&x.away===a);
    if(!m){ m=cal.find(x=>x.j===j&&x.home===a&&x.away===h);       // calendrier de début de saison inversé (match joué chez l'autre) : la fédération fait foi
      if(!m) return;
      m.home=h; m.away=a; if(m.res) m.res={h:m.res.a,a:m.res.h};
      (evo?evo.games:[]).forEach(g=>{ if(g.j===j&&(g.club===h||g.club===a)) g.home=g.club===h; }); }
    const I={}; ok=true;
    const mm=(o["date"]||"").match(/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)/);
    if(mm){ I.dt=new Date(+mm[1],mm[2]-1,+mm[3],+mm[4],+mm[5]);
      const sat=new Date(I.dt); sat.setHours(0,0,0,0); sat.setDate(sat.getDate()-((sat.getDay()+1)%7));
      if(!m.date||Math.abs(sat-m.date)>2*DAY) m.date=sat; }          // match déplacé : on suit la vraie date
    I.salle=o["salle"]||""; I.adresse=o["adresse"]||""; I.lat=o["lat"]||""; I.lng=o["lng"]||"";
    if((o["mt dom"]||"")!=="") I.mt=[toNum(o["mt dom"]),toNum(o["mt ext"])];
    const der=o["deroule"]||"";
    if(der&&der!=="ND") I.der=der.split(" ").map(x=>{const [t,sc]=x.split(":");const [p,q]=(sc||"").split("-");return [+t,+p,+q];}).filter(x=>!isNaN(x[1]));
    const side=c=>c==="D"?h:a;
    I.m7=(o["buts 7m"]||"").split("|").filter(Boolean).map(x=>{const r=x.slice(2),i=r.lastIndexOf("=");return {club:side(x[0]),nom:r.slice(0,i),n:+r.slice(i+1)};});
    I.red=(o["rouges"]||"").split("|").filter(Boolean).map(x=>({club:side(x[0]),nom:x.slice(2)}));
    I.ex=(o["exclusions"]||"").split(" ").filter(Boolean).map(x=>[+x.slice(2),x[0]==="D"?"h":"a"]).filter(x=>!isNaN(x[0]));
    I.sh=(o["tirs"]||"").split("|").filter(Boolean).map(x=>{const r=x.slice(2),i=r.lastIndexOf("="),v=r.slice(i+1).split("/");return {club:side(x[0]),nom:r.slice(0,i),a:+v[0]||0,h:+v[1]||0};});
    I.v2=(o["v"]||"")!=="";
    I.ev=evParse(o["evts"]); I.fdm=(o["fdm"]||"").trim(); I.arb=(o["arbitres"]||"").split("/").map(x=>x.trim()).filter(Boolean);
    m.info=I;
  });
  return ok;
}
const fmtDT=d=>{const s=d.toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"});return s.charAt(0).toUpperCase()+s.slice(1)+", "+d.getHours()+"h"+String(d.getMinutes()).padStart(2,"0");};
const fmtDay=d=>d.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".","")+" "+d.getHours()+"h"+String(d.getMinutes()).padStart(2,"0");
function routeHTML(m){
  const I=m.info; if(!I||!I.salle) return "";
  const dest=I.lat&&I.lng?`${I.lat},${I.lng}`:encodeURIComponent(I.salle+" "+I.adresse);
  const cap=s=>s.toLowerCase().replace(/(^|[\s'-])\S/g,c=>c.toUpperCase());
  return `<a class="route" href="https://www.google.com/maps/dir/?api=1&destination=${dest}" target="_blank" rel="noopener">${IC.pin}<span class="t"><b>${esc(cap(I.salle))}</b><small>${esc(cap(I.adresse))}</small></span><span class="go">Itinéraire ›</span></a>`;
}
function momentumHTML(m){
  const I=m.info; if(!m.res||!I||!I.der||!I.der.length) return "";
  const ev=I.der, T=Math.max(3600,ev[ev.length-1][0]);
  const W=340,H=170,PL=26,PR=8,PT=14,PB=20;
  const diffs=[0,...ev.map(e=>e[1]-e[2])], mx=Math.max(4,...diffs.map(Math.abs));
  const x=t=>PL+t/T*(W-PL-PR), y=v=>PT+(1-(v+mx)/(2*mx))*(H-PT-PB), y0=y(0);
  let d=`M${x(0)},${y0}`, prev=0;
  ev.forEach(([t,h,a])=>{ d+=` L${x(t).toFixed(1)},${y(prev).toFixed(1)} L${x(t).toFixed(1)},${y(h-a).toFixed(1)}`; prev=h-a; });
  d+=` L${x(T)},${y(prev).toFixed(1)}`;
  const area=d+` L${x(T)},${y0} Z`, id="c"+m.j+slug(m.home).slice(0,6);
  let g=`<defs><clipPath id="${id}u"><rect x="0" y="0" width="${W}" height="${y0}"/></clipPath><clipPath id="${id}d"><rect x="0" y="${y0}" width="${W}" height="${H}"/></clipPath></defs>`;
  g+=`<path class="home" d="${area}" clip-path="url(#${id}u)"/><path class="away" d="${area}" clip-path="url(#${id}d)"/>`;
  g+=`<line class="ax" x1="${PL}" x2="${W-PR}" y1="${y0}" y2="${y0}"/><line class="ax" x1="${x(1800)}" x2="${x(1800)}" y1="${PT}" y2="${H-PB}" stroke-dasharray="3 3"/>`;
  [0,15,30,45,60].forEach(mn=>g+=`<text x="${x(mn*60)}" y="${H-5}" text-anchor="middle">${mn}'</text>`);
  [mx,-mx].forEach(v=>g+=`<text x="${PL-5}" y="${y(v)+4}" text-anchor="end">+${Math.abs(v)}</text>`);
  g+=`<text class="lbl" x="${PL+4}" y="${PT+9}">${esc(shortClub(m.home))}</text><text class="lbl" x="${PL+4}" y="${H-PB-5}">${esc(shortClub(m.away))}</text><text x="${x(1800)+4}" y="${PT+9}">MT</text>`;
  // repères
  const mn=t=>Math.floor(t/60)+1+"e";
  const mt=I.mt||(()=>{let s=[0,0];ev.forEach(e=>{if(e[0]<=1800)s=[e[1],e[2]];});return s;})();
  let bestH={v:0},bestA={v:0},run={n:0},cur={n:0,side:null},leads=0,lastSign=0,ps=[0,0];
  ev.forEach(([t,h,a])=>{ const df=h-a, side=h>ps[0]?"h":"a";
    if(df>bestH.v) bestH={v:df,t}; if(-df>bestA.v) bestA={v:-df,t};
    if(side===cur.side){cur.n++;cur.t1=t;} else cur={n:1,side,t0:t,t1:t,from:ps.slice()};
    if(cur.n>run.n) run={...cur,to:[h,a]};
    const sg=Math.sign(df); if(sg&&lastSign&&sg!==lastSign) leads++; if(sg) lastSign=sg; ps=[h,a]; });
  const kv=[["Mi-temps",`${mt[0]}-${mt[1]}`]];
  if(bestH.v) kv.push([`Plus gros écart pour ${shortClub(m.home)}`,`+${bestH.v} (${mn(bestH.t)})`]);
  if(bestA.v) kv.push([`Plus gros écart pour ${shortClub(m.away)}`,`+${bestA.v} (${mn(bestA.t)})`]);
  if(run.n>=3){ const H0=run.to[0]-run.from[0], A0=run.to[1]-run.from[1];
    kv.push(["Meilleure série",`${H0}-${A0} pour ${shortClub(run.side==="h"?m.home:m.away)} (${mn(run.t0)} à ${mn(run.t1)})`]); }
  kv.push(["Changements de leader",String(leads)]);
  return `<h2>Momentum</h2><div class="chart mom"><h3>Écart au score, minute par minute</h3><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Écart au score minute par minute">${g}</svg>
    ${legend([["#FF6D00",shortClub(m.home)+" devant"],["var(--ink)",shortClub(m.away)+" devant"]])}</div>
    <div class="list" style="margin-bottom:22px">${kv.map(([k,v])=>`<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>`;
}


/* ---------- Supériorité / infériorité numérique (exclusions de 2 min + déroulé du score) ---------- */
function numStats(cal,club){
  const S={sup:{n:0,gf:0,ga:0},inf:{n:0,gf:0,ga:0},m:0};
  cal.forEach(m=>{ const I=m.info; if(!I||!I.der||!I.v2||(m.home!==club&&m.away!==club)) return;
    const me=m.home===club?"h":"a"; S.m++;
    I.ex.forEach(([t,sd])=>{ (sd===me?S.inf:S.sup).n++; });
    let ps=[0,0];
    I.der.forEach(([t,h,a])=>{ const scorer=h>ps[0]?"h":"a"; ps=[h,a];
      let nh=0,na=0; I.ex.forEach(([te,sd])=>{ if(te<t&&t<=te+120){ if(sd==="h") nh++; else na++; } });
      if(nh===na) return;                                   // égalité numérique
      const B=(nh>na?"a":"h")===me?S.sup:S.inf;            // l'équipe en supériorité est celle qui a le moins d'exclus
      if(scorer===me) B.gf++; else B.ga++; });
  });
  return S.m?S:null;
}
const perP=x=>x&&x.n?(x.gf-x.ga)/x.n:null;
/* Aides à la compréhension : petit bouton « i » qui affiche l'explication dans une bulle */
const tipI=t=>`<button class="tip-i" data-tip="${esc(String(t).replace(/\s+/g," ").trim())}" aria-label="Explication">i</button>`;
const noteTip=t=>`<div class="note-t">${tipI(t)}</div>`;
/* Bilan de discipline : combien de buts une équipe gagne ou perd sur les périodes à effectif inégal.
   Valeur d'une exclusion = écart moyen du championnat pendant 2 min de supériorité.
   Théorique : (exclusions provoquées - exclusions subies) x cette valeur, comme si l'équipe était dans la moyenne.
   L'écart entre réel et théorique mesure l'efficacité propre de l'équipe dans ces moments. */
let NUM_V=null;
function numValeur(){
  if(NUM_V&&NUM_V.at===D.at) return NUM_V.v;
  let d=0,n=0; D.clubs.forEach(c=>{ if(c.num){ d+=c.num.sup.gf-c.num.sup.ga; n+=c.num.sup.n; } });
  NUM_V={at:D.at,v:n?d/n:0.5}; return NUM_V.v;
}
function numBilan(c){
  const N=c&&c.num; if(!N||!N.m||(!N.sup.n&&!N.inf.n)) return null; const v=numValeur();
  const reel=(N.sup.gf-N.sup.ga+N.inf.gf-N.inf.ga)/N.m, theo=(N.sup.n-N.inf.n)*v/N.m;
  return {reel,theo,eff:reel-theo,prov:N.sup.n/N.m,subi:N.inf.n/N.m,v};
}
// avant un match : avantage attendu de A sur les périodes à effectif inégal (B a l'opposé)
function numAttendu(A,B){
  const a=A&&A.num, b=B&&B.num; if(!a||!b||!a.m||!b.m) return null; const v=numValeur();
  const sh=(x,avg)=>x&&x.n?((x.gf-x.ga)+avg*6)/(x.n+6):avg;      // peu de périodes : on se rapproche de la moyenne
  const nSup=(a.sup.n/a.m+b.inf.n/b.m)/2, nInf=(a.inf.n/a.m+b.sup.n/b.m)/2;
  const vSup=(sh(a.sup,v)-sh(b.inf,-v))/2, vInf=(sh(a.inf,-v)-sh(b.sup,v))/2;
  return {exp:nSup*vSup+nInf*vInf,nSup,nInf,vSup,vInf};
}
// avant un match : la confrontation en discipline, vue de Rioz (ou de l'équipe qui reçoit)
function discDuelHTML(m){
  const meH=m.away!==MY_TEAM, P=meH?m.home:m.away, Q=meH?m.away:m.home;
  const e=numAttendu(clubData(P).c,clubData(Q).c); if(!e) return "";
  const gain=e.nSup*e.vSup, perte=e.nInf*e.vInf, net=gain+perte, M=Math.max(1.5,Math.abs(gain),Math.abs(perte),Math.abs(net));
  const f=x=>sign1(Math.round(x*10)/10), sp=shortClub(P), sq=shortClub(Q);
  const bar=(l,sub,v)=>{ const w=Math.min(50,50*Math.abs(v)/M);
    return `<div class="dsc-r"><div class="dsc-l"><b>${l}</b><small>${sub}</small></div><div class="dsc-b"><span class="dsc-0"></span><i class="${v>=0?"pos":"neg"}" style="${v>=0?`left:50%`:`right:50%`};width:${w}%"></i></div><div class="dsc-v ${v>0.05?"good":v<-0.05?"bad":""}">${f(v)}</div></div>`; };
  const x=Math.round(net*10)/10;
  const cout=-e.vInf, rap=e.vSup, v=numValeur(), cmp=(a,ref)=>a>ref*1.25?"plus que la moyenne":a<ref*0.75?"moins que la moyenne":"comme la moyenne";
  const tip=`Face à ${sq}, chaque exclusion de ${sp} coûte environ ${fmt1(cout)} but (${cmp(cout,v)} du championnat, ${fmt1(v)}) et chaque exclusion adverse rapporte environ ${fmt1(rap)} but (${cmp(rap,v)}). Calcul d'après les exclusions habituelles des deux équipes et leur efficacité à un de plus et à un de moins cette saison.`;
  return fold("Discipline",`<div class="card dsc">
    ${bar(`${esc(sp)} à un de plus`,`${fmt1(e.nSup)} exclusion${e.nSup>=1.95?"s":""} adverse${e.nSup>=1.95?"s":""} attendue${e.nSup>=1.95?"s":""}, ${f(rap)} but chacune`,gain)}
    ${bar(`${esc(sp)} à un de moins`,`${fmt1(e.nInf)} exclusion${e.nInf>=1.95?"s":""} attendue${e.nInf>=1.95?"s":""}, ${f(-cout)} but chacune`,perte)}
    <div class="dsc-sep"></div>
    ${bar("Avantage théorique",x?`pour ${esc(x>0?sp:sq)}`:"aucun",net)}</div>
    <p class="note">${x?`Sur les périodes à effectif inégal, ${esc(x>0?sp:sq)} part avec un avantage théorique de ${f(Math.abs(x)).replace("+","")} but.`:"Sur les périodes à effectif inégal, les deux équipes s'équilibrent."}</p>`,x?`${esc(x>0?sp:sq)} ${f(Math.abs(x))}`:"équilibre",tipI(tip));
}
const sign1=v=>(v>0?"+":"")+fmt1(v);
function numHTML(c){
  const N=c.num; if(!N||(!N.sup.n&&!N.inf.n)) return "";
  const card=(t,x,txt)=>`<div class="stat"><div class="num ${x.gf-x.ga>0?"good":x.gf-x.ga<0?"bad":""}">${sign(x.gf-x.ga)}</div><div class="l">${t}</div>
    <div class="d">${x.n?`${x.gf} marqué${x.gf>1?"s":""}, ${x.ga} encaissé${x.ga>1?"s":""} en ${x.n} période${x.n>1?"s":""} de 2 min ${txt}`:"Aucune période pour l'instant"}</div></div>`;
  const B=numBilan(c), f2=x=>sign1(Math.round(x*10)/10===0?0:x);
  const bil=B?`<div class="stats recs"><div class="stat"><div class="num ${B.reel>0.05?"good":B.reel<-0.05?"bad":""}">${f2(B.reel)}</div><div class="l">Bilan discipline par match</div>
    <div class="d">Buts gagnés ou perdus quand les effectifs sont inégaux, supériorités et infériorités cumulées.</div></div>
    <div class="stat"><div class="num ${B.theo>0.05?"good":B.theo<-0.05?"bad":""}">${f2(B.theo)}</div><div class="l">Bilan théorique par match</div>
    <div class="d">${fmt1(B.prov)} exclusions provoquées et ${fmt1(B.subi)} subies par match, avec une efficacité moyenne.</div></div></div>
    `:"";
  const tipS=B?`Dans le championnat, 2 minutes de supériorité rapportent en moyenne ${fmt1(B.v)} but à l'équipe à un de plus. Le bilan théorique ne compte que le nombre d'exclusions : ${B.theo>=0.05?"cette équipe en provoque plus qu'elle n'en subit":B.theo<=-0.05?"cette équipe en subit plus qu'elle n'en provoque":"cette équipe en provoque autant qu'elle en subit"}. L'écart avec le bilan réel (${f2(B.eff)} par match) vient de son efficacité dans ces moments-là : ${B.eff>=0.3?"meilleure que la moyenne":B.eff<=-0.3?"moins bonne que la moyenne":"proche de la moyenne"}.`:"";
  return `<h2>Supériorité et infériorité${B?tipI(tipS):""}</h2><div class="stats recs">${card("En supériorité numérique",N.sup,"à un de plus")}${card("En infériorité numérique",N.inf,"à un de moins")}</div>${bil}`;
}
function shotsHTML(p){
  if(!p.sh||!p.tirs) return "";
  const ar=Math.min(p.ta,Math.max(0,p.tirs-p.buts)), hc=Math.max(0,p.tirs-p.buts-ar), T=p.tirs||1;
  const O="#FF6D00",K="var(--ink)",G="#B5B0A8";
  return `<div class="chart" style="margin-top:14px"><h3>Détail des tirs</h3>
    <div class="pbar big"><i style="width:${100*p.buts/T}%;background:${O}"></i><i style="width:${100*ar/T}%;background:${K}"></i><i style="width:${100*hc/T}%;background:${G}"></i></div>
    <div class="shots"><span><i style="background:${O}"></i><b>${p.buts}</b>but${p.buts>1?"s":""}</span><span><i style="background:${K}"></i><b>${ar}</b>arrêté${ar>1?"s":""} par ${G_("le gardien","la gardienne")}</span><span><i style="background:${G}"></i><b>${hc}</b>hors cadre</span></div></div>`;
}

