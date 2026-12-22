/* Stats Hand : Concours de pronos et son tutoriel.
   Code commun aux deux applis (garçons et filles) : modifier dans stats-hand seulement. */
/* ============ CONCOURS DE PRONOS : plusieurs joueurs, tickets sauvegardés en ligne ============
   Les tickets sont stockés par un petit script Google gratuit (concours/Code.gs ; son adresse va dans config.js : concoursUrl).
   10 jetons par joueur et par journée, en autant de tickets qu'on veut (1 jeton minimum par ticket). Un ticket = un pari simple,
   ou un combiné de plusieurs matchs (toutes les sélections doivent passer ; les cotes se multiplient).
   Cotes = modèle de l'appli, sans marge. Points = mise × cote de chaque ticket gagné. Le classement est recalculé ici avec les résultats. */
const CC={data:null,at:0,busy:false,err:"",slip:null,msg:"",msgErr:false,envoi:false};
const ccUrl=()=>APP.concoursUrl||"", ccMe=()=>LS_.get("concours",null);
const fmtL=x=>String(x).replace(".",","), fmtC=x=>x.toFixed(2).replace(".",",");
async function ccLoad(force){
  if(!ccUrl()||CC.busy||(!force&&CC.data&&Date.now()-CC.at<60000)) return;
  CC.busy=true;
  try{ const d=await (await fetch(ccUrl()+"?app="+encodeURIComponent(APP.id)+"&t="+Date.now())).json(); if(d.ok){ CC.data=d; CC.at=Date.now(); CC.err=""; } else CC.err=d.erreur||"Erreur du concours."; }
  catch(e){ CC.err="Impossible de joindre le concours (pas de réseau ?)."; }
  CC.busy=false; if(route().page==="concours"||route().page==="home") render();
}
async function ccPost(q){ return (await fetch(ccUrl(),{method:"POST",body:JSON.stringify({app:APP.id,...(ccMe()||{}),...q})})).json(); }   // texte brut : pas de requête préalable
let SIGT={};
function sigmaTot(){       // incertitude sur le total de buts, mesurée sur les matchs joués
  if(SIGT.at===D.at) return SIGT.v;
  const r=D.cal.filter(m=>m.res&&m.j>=2).map(m=>{ const p=scorePrevu(m); return p?(m.res.h+m.res.a)-(p.h+p.a):null; }).filter(x=>x!=null);
  return (SIGT={at:D.at,v:Math.max(5,r.length>=8?Math.sqrt(r.reduce((a,x)=>a+x*x,0)/r.length):7)}).v;
}
/* Cotes du concours : on part de probabilités cohérentes (qui font 100 %), adoucies vers l'équilibre pour éviter les cotes extrêmes
   (une issue sur trois ne descend pas sous 8 %, soit une cote de 12 au plus), puis toutes les cotes d'un match en découlent. */
const ccAdoucir=(ps,l)=>{ const t=ps.reduce((a,x)=>a+Math.max(0,x),0)||1; return ps.map(x=>(1-l)*Math.max(0,x)/t+l/ps.length); };
const ccCote=p=>Math.min(12,Math.max(1.05,Math.round(100/p)/100));
const ccKey=m=>m.home+"|"+m.away, ccMatch=(j,k)=>D.cal.find(m=>m.j===j&&ccKey(m)===k);
const ccMien=m=>m.home===MY_TEAM||m.away===MY_TEAM;
const ccSort=j=>D.cal.filter(m=>m.j===j).sort((a,b)=>(ccMien(b)-ccMien(a))||((kickoff(a)||0)-(kickoff(b)||0)));   // notre match d'abord
/* Les marchés d'un match : résultat, double chance, total de buts, handicap (lignes en ,5 : jamais d'égalité), chacun avec son explication. */
function ccMarches(m){
  const o=oddsOf(m), M=modelBefore(m.j); if(!o||!M) return null;
  const d=o.d, s=M.sigma, H=shortClub(m.home), A=shortClub(m.away), sp=scorePrevu(m), [p1,pn,p2]=ccAdoucir([o.p1,o.pn,o.p2],0.25), out=[
    {k:"1N2",t:"Résultat",o:[["1",H,p1],["N","Nul",pn],["2",A,p2]]},
    {k:"DC",t:"Double chance",aide:"Deux résultats sur trois : moins risqué, cote plus basse.",o:[["1N",`${H} ou nul`,p1+pn],["12","Pas de nul",p1+p2],["N2",`Nul ou ${A}`,pn+p2]]}];
  if(sp){ const T=sp.h+sp.a, L=Math.floor(T)+0.5, pp=ccAdoucir([1-Phi((L-T)/sigmaTot()),Phi((L-T)/sigmaTot())],0.1)[0];
    out.push({k:"BUTS",t:"Total de buts",aide:`Buts des deux équipes additionnés : « plus de ${fmtL(L)} » = ${L+0.5} buts ou plus.`,o:[["+",`Plus de ${fmtL(L)}`,pp,L],["-",`Moins de ${fmtL(L)}`,1-pp,L]]}); }
  const L2=Math.max(1.5,Math.floor(Math.abs(d))+0.5), lg=d>=0?-L2:L2, pH=ccAdoucir([1-Phi((-lg-d)/s),Phi((-lg-d)/s)],0.1)[0], F=d>=0?H:A, O=d>=0?A:H, n=L2+0.5;     // lg : handicap de l'équipe qui reçoit
  out.push({k:"HAND",t:"Handicap",aide:`${F} −${fmtL(L2)} : ${F} gagne de ${n} buts ou plus. ${O} +${fmtL(L2)} : ${O} gagne, fait nul ou perd de ${n-1} buts maximum.`,
    o:[["1",`${H} ${lg>0?"+":"−"}${fmtL(L2)}`,pH,lg],["2",`${A} ${lg>0?"−":"+"}${fmtL(L2)}`,1-pH,lg]]});
  return out.map(x=>({...x,o:x.o.map(([c,l,p,ln])=>({c,l,p,ln:ln??null,cote:ccCote(p)}))}));
}
function ccIssue(b,m){       // une sélection : true gagnée, false perdue, null pas encore jouée
  if(!m||!m.res) return null; const df=m.res.h-m.res.a, t=m.res.h+m.res.a;
  if(b.marche==="1N2") return b.choix==="1"?df>0:b.choix==="2"?df<0:df===0;
  if(b.marche==="DC") return b.choix==="1N"?df>=0:b.choix==="N2"?df<=0:df!==0;
  if(b.marche==="BUTS") return b.choix==="+"?t>b.ligne:t<b.ligne;
  if(b.marche==="HAND") return b.choix==="1"?df+b.ligne>0:df+b.ligne<0;
  return null;
}
const ccOuvert=m=>{ const k=kickoff(m); return !m.res&&k&&k.getTime()>Date.now(); };
function ccCoteOk(x,m){      // cote enregistrée, plafonnée à 10 % au-dessus de celle du modèle (pas de cote bricolée)
  const mk=(ccMarches(m)||[]).find(q=>q.k===x.marche), o=mk&&mk.o.find(q=>q.c===x.choix&&(q.ln==null||q.ln===x.ligne));
  return o?Math.min(x.cote,+(o.cote*1.1).toFixed(2)):x.cote;
}
function ccEtat(t){          // ticket : {ok:true|false|null, gain, valide}
  const ms=t.sel.map(x=>ccMatch(t.j,x.match)), kos=ms.map(m=>m&&kickoff(m)).filter(Boolean);
  const valide=!kos.length||t.pose<Math.min(...kos.map(k=>k.getTime()))+60000;      // posé avant le premier coup d'envoi
  const r=t.sel.map((x,i)=>ccIssue(x,ms[i]));
  const ok=r.some(v=>v===false)?false:r.every(v=>v===true)?true:null;
  const cote=t.sel.reduce((p,x,i)=>p*(ms[i]?ccCoteOk(x,ms[i]):x.cote),1);
  return {ok,valide,r,ms,gain:ok?Math.round(t.mise*cote*100)/100:0,cote};
}
function ccLabel(x,m){
  if(!m) return x.choix; const H=shortClub(m.home), A=shortClub(m.away);
  if(x.marche==="BUTS") return `${x.choix==="+"?"Plus":"Moins"} de ${fmtL(x.ligne)} buts`;
  if(x.marche==="HAND"){ const L=fmtL(Math.abs(x.ligne)); return x.choix==="1"?`${H} ${x.ligne>0?"+":"−"}${L}`:`${A} ${x.ligne>0?"−":"+"}${L}`; }
  return {"1":`${H} gagne`,"N":"Match nul","2":`${A} gagne`,"1N":`${H} ou nul`,"12":"Pas de nul","N2":`Nul ou ${A}`}[x.choix]||x.choix;
}
const ccTickets=()=>(CC.data&&CC.data.tickets)||[];
const ccMoi=t=>{ const me=ccMe(); return me&&t.nom.toLowerCase()===me.nom.toLowerCase(); };
function ccScores(){
  const S={}, z=n=>S[n.toLowerCase()]||(S[n.toLowerCase()]={nom:n,pts:0,mise:0,g:0,n:0,best:0,parJ:{}});
  (CC.data.joueurs||[]).forEach(z);
  ccTickets().forEach(t=>{ const e=ccEtat(t), s=z(t.nom); if(!e.valide||e.ok==null) return;
    s.n++; s.mise+=t.mise; s.parJ[t.j]=(s.parJ[t.j]||0)+e.gain; if(e.ok){ s.pts+=e.gain; s.g++; s.best=Math.max(s.best,e.gain); } });
  return Object.values(S).sort((a,b)=>b.pts-a.pts||b.g-a.g||a.nom.localeCompare(b.nom));
}
const ccJours=()=>[...new Set(D.cal.filter(ccOuvert).map(m=>m.j))].sort((a,b)=>a-b).slice(0,2);
const ccMise=j=>ccTickets().filter(t=>t.j===j&&ccMoi(t)).reduce((s,t)=>s+t.mise,0);
const ccCredits=()=>(CC.data&&CC.data.credits)||10;
/* Accueil : accès au concours */
function concoursCard(){
  if(!ccUrl()) return ""; ccLoad(); const J=ccJours()[0], me=ccMe(), reste=J&&me&&CC.data?ccCredits()-ccMise(J):null;
  return `<button class="ss-une" data-go="concours"><span>Concours de pronos</span><b>${J?(reste!=null?(reste?`Journée ${J} : ${plurE(reste,"jeton")} à jouer`:`Journée ${J} : tous tes jetons sont joués`):`Journée ${J} : les paris sont ouverts`):"Voir le classement"}</b></button>`;
}
function pConcours(){
  let h=pageHead("Concours");
  if(!ccUrl()) return h+`<main><div class="empty">Le concours n'est pas encore branché : il manque l'adresse du script Google dans config.js (voir le README).</div></main>`;
  ccLoad(); const me=ccMe(); ui.cc=ui.cc||"parier"; if(me) setTimeout(ccGuide,60);
  h+=`<main>`;
  if(!me) return h+`<div class="card cc-in"><h3>Rejoindre le concours</h3><p>Choisis un nom (celui que verront les autres) et un code à 4 chiffres : il protège ton nom et sert à te reconnecter sur un autre téléphone.</p>
    <input id="cc-nom" maxlength="24" autocomplete="nickname" placeholder="Ton nom" value="${esc(ui.ccNom||"")}"><input id="cc-pin" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="Code à 4 chiffres" autocomplete="off">
    ${CC.msg?`<p class="cc-err">${esc(CC.msg)}</p>`:""}<button class="cc-btn" data-cc-join ${CC.envoi?"disabled":""}>${CC.envoi?"Un instant…":"C'est parti"}</button></div>${ccRegles(1)}</main>`;
  h+=`<div class="cc-me">Tu joues sous le nom <b>${esc(me.nom)}</b> <button class="cc-lien" data-cc-out>Changer</button></div>`;
  h+=seg("cc",[["parier","Parier"],["classement","Classement"],["aide","Aide"]]);
  if(CC.err) h+=`<div class="empty">${esc(CC.err)}</div>`;
  else if(!CC.data) h+=`<div class="empty">Chargement du concours…</div>`;
  else if(ui.cc==="classement") h+=ccClassement();
  else if(ui.cc==="aide") h+=ccTuto()+ccRegles(1);
  else h+=ccParier();
  return h+stamp()+(CC.slip?`<div style="height:230px"></div>`:"")+`</main>`+ccBarre();
}
const ccTicketHTML=(t,tous)=>{ const e=ccEtat(t), ouvert=e.ms.every(m=>m&&ccOuvert(m));
  return `<div class="cc-t ${e.ok?"ok":e.ok===false?"ko":""}"><div class="cc-th">${tous?`<b>${esc(t.nom)}</b>`:""}<span>${t.sel.length>1?`Combiné ${t.sel.length} matchs`:"Simple"} · ${t.mise} jeton${t.mise>1?"s":""} × ${fmtC(e.cote)}</span>
    <em>${!e.valide?"hors délai":e.ok==null?(ouvert&&!tous?`<button class="cc-lien" data-cc-ann="${esc(t.id)}">Annuler</button>`:`gain possible ${fmtC(t.mise*e.cote)}`):e.ok?"+"+fmtC(e.gain):"perdu"}</em></div>
    ${t.sel.map((x,i)=>`<div class="cc-ts ${e.r[i]===true?"ok":e.r[i]===false?"ko":""}"><span>${e.ms[i]?esc(shortClub(e.ms[i].home)+" - "+shortClub(e.ms[i].away)):""}</span><b>${esc(ccLabel(x,e.ms[i]))}</b><small>${fmtC(x.cote)}</small></div>`).join("")}</div>`; };
function ccParier(){
  const Js=ccJours(); let j=+ui.ccj||Js[0]; if(!Js.includes(j)) j=Js[0];
  const fini=[...new Set(ccTickets().map(t=>t.j))].filter(x=>!Js.includes(x)).sort((a,b)=>b-a)[0];
  let h="";
  if(!j) return `<div class="empty">Pas de journée ouverte aux paris pour l'instant.</div>`+(fini?ccRecap(fini):"");
  if(Js.length>1) h+=`<div class="chips">${Js.map(x=>`<button class="chip" data-seg="ccj" data-v="${x}" aria-pressed="${x===j}">Journée ${x}</button>`).join("")}</div>`;
  const mise=ccMise(j), C=ccCredits(), reste=C-mise;
  h+=`<div class="cc-cr"><span>${reste?`${plurE(reste,"jeton")} à jouer sur la journée ${j}`:`Tes ${C} jetons sont joués`}</span><i>${Array.from({length:C},(_,i)=>`<b class="${i<mise?"on":""}"></b>`).join("")}</i></div>`;
  if(CC.msg&&!CC.slip) h+=`<p class="${CC.msgErr?"cc-err":"cc-ok"}">${esc(CC.msg)}</p>`;
  const miens=ccTickets().filter(t=>t.j===j&&ccMoi(t));
  if(miens.length) h+=`<h2>Mes tickets</h2>`+miens.map(t=>ccTicketHTML(t)).join("");
  h+=`<h2>Les matchs</h2><p class="cc-aide">Touche une cote pour l'ajouter à ton ticket. Plusieurs matchs dans le même ticket = un combiné : les cotes se multiplient, mais tout doit passer.</p>`;
  h+=ccSort(j).map((m,i)=>{ const ouv=ccOuvert(m), ko=kickoff(m);
    let c=`<div class="cc-m${m.home===MY_TEAM||m.away===MY_TEAM?" mine":""}"><div class="cc-h"><b>${esc(shortClub(m.home))} - ${esc(shortClub(m.away))}</b><small>${m.res?`${m.res.h}-${m.res.a}`:ko?fmtDay(ko):""}</small></div>`;
    if(!ouv) return c+`<p class="cc-vide">Paris fermés.</p></div>`;
    const bloc=x=>`<div class="cc-k"><span>${x.t}${x.aide?tipI(x.aide):""}</span><div>${x.o.map(o=>{ const on=CC.slip&&CC.slip.j===j&&CC.slip.items.some(s=>s.match===ccKey(m)&&s.marche===x.k&&s.choix===o.c);
      return `<button data-cc-sel="${j}|${i}|${x.k}|${o.c}" aria-pressed="${!!on}"><span>${esc(o.l)}</span><b>${fmtC(o.cote)}</b></button>`; }).join("")}</div></div>`;
    const M=ccMarches(m)||[], autres=M.slice(1), choisi=CC.slip&&CC.slip.j===j&&CC.slip.items.some(s=>s.match===ccKey(m)&&s.marche!=="1N2");
    return c+(M[0]?bloc(M[0]):"")+(autres.length?`<details class="cc-plus"${choisi||ccMien(m)?" open":""}><summary>Autres paris : double chance, buts, handicap</summary>${autres.map(bloc).join("")}</details>`:"")+`</div>`; }).join("");
  if(fini) h+=ccRecap(fini);
  const vus=ccTickets().filter(t=>t.j===j&&!ccMoi(t)&&ccEtat(t).ms.some(m=>m&&!ccOuvert(m)));
  if(vus.length) h+=`<h2>Les tickets des autres</h2>`+vus.map(t=>ccTicketHTML(t,true)).join("");
  return h;
}
function ccRecap(j){
  const T=ccTickets().filter(t=>t.j===j); if(!T.length) return "";
  return `<h2>Journée ${j} : les tickets</h2>`+T.sort((a,b)=>ccEtat(b).gain-ccEtat(a).gain).map(t=>ccTicketHTML(t,true)).join("");
}
function ccBarre(){
  const s=CC.slip; if(!s||!s.items.length||route().page!=="concours"||ui.cc!=="parier") return "";
  const reste=ccCredits()-ccMise(s.j); s.mise=Math.max(1,Math.min(s.mise||1,Math.max(1,reste)));
  const cote=s.items.reduce((p,x)=>p*x.cote,1);
  return `<div class="cc-bar" role="dialog" aria-label="Ticket en cours"><div class="cc-bt"><span><b>${s.items.length>1?`Combiné ${s.items.length} matchs`:"Simple"}</b> · cote <b>${fmtC(cote)}</b></span><button class="cc-x" data-cc-x aria-label="Vider le ticket">×</button></div>
    <div class="cc-bl">${s.items.map(x=>`<div><span>${esc(x.label)}</span><small>${fmtC(x.cote)}</small></div>`).join("")}</div>
    ${reste<1?`<p class="cc-err">Plus de jeton sur cette journée : annule un ticket pour en libérer.</p>`:`<div class="cc-bm"><button data-cc-mise="-1" aria-label="Un jeton de moins">${PR_MOINS}</button><span><b>${s.mise}</b> jeton${s.mise>1?"s":""}</span><button data-cc-mise="1" aria-label="Un jeton de plus">${PR_PLUS}</button>
    <small>Gain possible : <b>${fmtC(s.mise*cote)}</b> pts</small></div>${CC.msg&&CC.msgErr?`<p class="cc-err">${esc(CC.msg)}</p>`:""}<button class="cc-btn" data-cc-ok ${CC.envoi?"disabled":""}>${CC.envoi?"Envoi…":"Valider le ticket"}</button>`}</div>`;
}
function ccClassement(){
  const S=ccScores(), last=[...new Set(ccTickets().filter(t=>ccEtat(t).ok!=null).map(t=>t.j))].sort((a,b)=>b-a)[0];
  if(!S.length) return `<div class="empty">Personne n'a encore joué : à toi de lancer le concours !</div>`;
  return `<div class="list cc-cl">${S.map((s,i)=>`<div class="cc-r${ccMoi(s)?" moi":""}"><span class="cc-rk">${i+1}</span><span class="cc-nm"><b>${esc(s.nom)}</b><small>${s.n?`${s.g} ticket${s.g>1?"s":""} gagné${s.g>1?"s":""} sur ${s.n}${s.best?`, meilleur coup ${fmtC(s.best)}`:""}${last&&s.parJ[last]!=null?`, J${last} : ${fmtC(s.parJ[last])}`:""}`:"Pas encore de ticket joué"}</small></span><b class="cc-pt">${fmtC(s.pts)}</b></div>`).join("")}</div>
    ${noteTip("Points = mise × cote de chaque ticket gagné. Un ticket perdu ne rapporte rien. Les jetons non joués sont perdus. Seuls les tickets terminés comptent.")}`;
}
/* Tutoriel interactif : chaque étape éclaire un endroit de l'écran Parier ; « touche ici » ne laisse passer que ce toucher-là.
   Rien n'est parié pendant le tutoriel : le ticket reste à valider (ou à vider) par le joueur. */
const CCT_KEY=()=>APP.id+"-cc-tuto2";
let CCT=null;   // étape en cours (numéro), null = tutoriel pas lancé
const ccTutoEtapes=()=>{ const mine=document.querySelector(".cc-m.mine"), m=mine&&ccSort(+(ui.ccj||ccJours()[0])).find(x=>x.home===MY_TEAM||x.away===MY_TEAM), c=m&&m.home===MY_TEAM?"1":"2", moi=shortClub(MY_TEAM);
  return [
  {t:`Bienvenue au concours de pronos ! En deux minutes, je te montre comment faire ton premier ticket. Rien ne sera parié sans ta validation.`},
  {q:".cc-cr",t:`Tes jetons : ${ccCredits()} par journée. Tu les répartis comme tu veux, en autant de tickets que tu veux (1 jeton minimum par ticket).`},
  {q:".cc-m.mine>.cc-k",t:`Chaque match a ses cotes. Plus un résultat est improbable, plus sa cote est haute, et plus il rapporte.`},
  {q:`.cc-m.mine>.cc-k [data-cc-sel$="|1N2|${c}"]`,tap:1,t:`Touche la cote de la victoire de ${moi} pour la mettre dans ton ticket.`},
  {q:".cc-bar",t:`Ton ticket apparaît en bas : le pari choisi, sa cote, et ce qu'il peut rapporter.`},
  {q:".cc-m.mine .cc-plus [data-cc-sel*='|HAND|']",up:".cc-k",t:`D'autres paris sont possibles. Le handicap, par exemple « ${moi} −4,5 » : ${moi} doit gagner de 5 buts ou plus. Le petit « i » explique chaque pari.`},
  {q:".cc-m:not(.mine)>.cc-k button",tap:1,t:`Ajoute un pari sur un autre match : ton ticket devient un combiné. Les cotes se multiplient, mais tout doit passer.`},
  {q:".cc-bar",t:`Regarde : la cote du combiné est le produit des deux cotes.`},
  {q:".cc-bm",t:`Règle ta mise avec − et +. Le gain possible = mise × cote.`},
  {q:"[data-cc-ok]",t:`Quand ton ticket te plaît, valide-le. Tu pourras l'annuler jusqu'au coup d'envoi. Sinon, vide-le avec la croix.`},
  {q:'[data-seg="cc"][data-v="classement"]',t:`Après les matchs, un ticket gagné rapporte mise × cote en points. Le classement additionne les points de tous les joueurs. À toi de jouer !`,fin:1}];
};
function ccGuide(){
  if(route().page!=="concours"||ui.cc!=="parier"||!CC.data||document.getElementById("cc-tuto")) return;
  if(CCT==null){ if(store.get(CCT_KEY())||!document.querySelector(".cc-m.mine>.cc-k")) return; CCT=0; }
  const E=ccTutoEtapes(); let e=E[CCT], el=null;
  while(e){ el=e.q?document.querySelector(e.q):null; if(!e.q||el) break; CCT++; e=E[CCT]; }   // rien à montrer ici : étape suivante
  if(!e){ CCT=null; store.set(CCT_KEY(),1); return; }
  const fin=()=>{ z.remove(); if(e.fin){ CCT=null; store.set(CCT_KEY(),1); return; } CCT++; setTimeout(ccGuide,60); };
  const zone=el&&e.up?el.closest(e.up)||el:el;
  if(zone) zone.scrollIntoView({block:"center",behavior:"instant"});
  const b=zone&&zone.getBoundingClientRect(), mg=6, r=b&&{l:Math.max(10,b.left),t:Math.max(10,b.top),r:Math.min(innerWidth-10,b.right),b:Math.min(innerHeight-10,b.bottom)};
  const z=document.createElement("div"); z.id="cc-tuto"; z.setAttribute("role","dialog"); z.setAttribute("aria-label","Tutoriel du concours");
  const bas=!r||(r.t+r.b)/2<innerHeight*.5;
  z.innerHTML=`<div class="ct-voile${r?"":" plein"}"></div>${r?`<div class="ct-trou" style="left:${r.l-mg}px;top:${r.t-mg}px;width:${r.r-r.l+2*mg}px;height:${r.b-r.t+2*mg}px"></div>`:""}
    <div class="ct-bulle ${bas?"bas":"haut"}"><div class="ct-pas">Tutoriel · ${CCT+1}/${E.length}</div><p>${esc(e.t)}</p><div class="ct-act">${e.tap?`<span class="ct-ind">Touche l'endroit éclairé</span>`:`<button type="button" class="ct-ok">${e.fin?"C'est parti":"Compris"}</button>`}<button type="button" class="ct-passer">Passer le tutoriel</button></div></div>`;
  document.body.appendChild(z);
  z.querySelector(".ct-passer").onclick=()=>{ z.remove(); CCT=null; store.set(CCT_KEY(),1); };
  const ok=z.querySelector(".ct-ok"); if(ok) ok.onclick=fin;
  if(e.tap) z.querySelector(".ct-voile").onclick=ev=>{ if(ev.clientX<r.l-mg||ev.clientX>r.r+mg||ev.clientY<r.t-mg||ev.clientY>r.b+mg) return; fin(); el.click(); };
}
function ccTuto(){
  const ex=(t,d)=>`<div class="cc-ex"><span class="cc-ext">${t}</span>${d}</div>`;
  return `<div class="card cc-tuto"><h3>Apprendre à jouer</h3><p class="cc-aide">Un tutoriel pas à pas, directement sur l'écran des paris (rien n'est parié sans ta validation).</p><button class="cc-btn" data-cc-tuto>Lancer le tutoriel</button>
    <details><summary><b>Exemples chiffrés</b></summary>
    ${ex("Simple","3 jetons sur une victoire à 1,40 : 3 × 1,40 = <b>4,20 points</b> si elle arrive, sinon 0.")}
    ${ex("Combiné","2 jetons sur une victoire (1,40) <i>et</i> un nul ailleurs (6,00) : cote 8,40, soit <b>16,80 points</b> si les deux passent.")}
    ${ex("Handicap","« Rioz −4,5 » : Rioz gagne de <b>5 buts ou plus</b>. « Adversaire +4,5 » : l'adversaire gagne, fait nul ou perd de 4 buts maximum.")}
    ${ex("Total de buts","« Plus de 59,5 » : <b>60 buts ou plus</b>, les deux équipes additionnées.")}</details></div>`;
}
function ccRegles(plie){
  const l=`<ul>
    <li><b>${ccCredits()} jetons par journée</b>, à jouer comme tu veux, en autant de tickets que tu veux (1 jeton minimum par ticket). Les jetons non joués sont perdus.</li>
    <li><b>Un ticket gagné rapporte mise × cote</b> en points. Un ticket perdu ne rapporte rien. Le classement additionne les points de toute la saison.</li>
    <li><b>Simple ou combiné</b> : un ticket peut contenir un seul pari, ou un pari sur plusieurs matchs. Dans un combiné, les cotes se multiplient, mais toutes les sélections doivent passer.</li>
    <li><b>Les paris</b> : résultat (victoire de l'un, nul, victoire de l'autre) ; double chance (deux résultats sur trois) ; total de buts (plus ou moins d'un nombre, les deux équipes additionnées) ; handicap (« Rioz −4,5 » : Rioz gagne de 5 buts ou plus ; « Maîche +4,5 » : Maîche gagne, fait nul ou perd de 4 buts maximum).</li>
    <li><b>Les cotes</b> viennent du modèle de l'appli, sans marge de bookmaker : plus un résultat est improbable, plus il rapporte. Tout miser sur une surprise est permis !</li>
    <li>Un ticket peut être annulé jusqu'au premier coup d'envoi de ses matchs. Les tickets des autres deviennent visibles une fois leurs matchs commencés.</li></ul>`;
  return plie?`<details class="card cc-rg"><summary><b>Toutes les règles</b></summary>${l}</details>`:`<div class="card cc-rg"><h3>Comment ça marche</h3>${l}</div>`;
}
async function ccClick(t){
  const sel=t.closest("[data-cc-sel]"), mi=t.closest("[data-cc-mise]");
  if(sel){ const [j,i,k,c]=sel.dataset.ccSel.split("|"), m=ccSort(+j)[+i];
    const x=(ccMarches(m)||[]).find(q=>q.k===k), o=x&&x.o.find(q=>q.c===c); if(!o) return;
    if(!CC.slip||CC.slip.j!==+j) CC.slip={j:+j,items:[],mise:1};
    const it=CC.slip.items, n=it.findIndex(s=>s.match===ccKey(m));
    const same=n>=0&&it[n].marche===k&&it[n].choix===c;
    if(n>=0) it.splice(n,1);                       // un seul pari par match dans un ticket
    if(!same&&it.length<8) it.push({match:ccKey(m),marche:k,choix:c,ligne:o.ln,cote:o.cote,ko:kickoff(m).getTime(),label:`${shortClub(m.home)} - ${shortClub(m.away)} : ${o.l}`});
    if(!it.length) CC.slip=null; CC.msg=""; render(); return; }
  if(mi&&CC.slip){ CC.slip.mise+= +mi.dataset.ccMise; render(); return; }
  if(t.closest("[data-cc-x]")){ CC.slip=null; CC.msg=""; render(); return; }
  if(t.closest("[data-cc-tuto]")){ store.set(CCT_KEY(),null); CCT=0; ui.cc="parier"; CC.slip=null; render(); window.scrollTo(0,0); return; }
  if(t.closest("[data-cc-out]")){ LS_.set("concours",null); CC.slip=null; CC.msg=""; render(); return; }
  if(t.closest("[data-cc-join]")){ const nom=(document.getElementById("cc-nom").value||"").trim(), pin=document.getElementById("cc-pin").value||"";
    ui.ccNom=nom; if(!nom||!/^\d{4}$/.test(pin)){ CC.msg="Il faut un nom et un code de 4 chiffres."; render(); return; }
    CC.envoi=true; CC.msg=""; render();
    try{ const r=await (await fetch(ccUrl(),{method:"POST",body:JSON.stringify({app:APP.id,action:"inscrire",nom,pin})})).json();
      if(r.ok){ LS_.set("concours",{nom:r.nom,pin}); await ccLoad(true); } else CC.msg=r.erreur; }catch(e){ CC.msg="Pas de connexion : réessaie dans un instant."; }
    CC.envoi=false; render(); return; }
  if(t.closest("[data-cc-ok]")&&CC.slip&&!CC.envoi){ const s=CC.slip; CC.envoi=true; render();
    try{ const r=await ccPost({action:"parier",j:s.j,mise:s.mise,sel:s.items.map(({label,...x})=>x)});
      if(r.ok){ CC.slip=null; CC.msg="Ticket enregistré."; CC.msgErr=false; await ccLoad(true); } else { CC.msg=r.erreur; CC.msgErr=true; } }
    catch(e){ CC.msg="Pas de connexion : le ticket n'est pas parti."; CC.msgErr=true; }
    CC.envoi=false; render(); return; }
  const an=t.closest("[data-cc-ann]"); if(an){ an.disabled=true;
    try{ const r=await ccPost({action:"annuler",id:an.dataset.ccAnn}); CC.msg=r.ok?"Ticket annulé, jetons libérés.":r.erreur; CC.msgErr=!r.ok; if(r.ok) await ccLoad(true); }
    catch(e){ CC.msg="Pas de connexion."; CC.msgErr=true; }
    render(); }
}
document.addEventListener("click",e=>{ const t=e.target; if(t.closest&&t.closest("[data-cc-sel],[data-cc-mise],[data-cc-x],[data-cc-out],[data-cc-tuto],[data-cc-join],[data-cc-ok],[data-cc-ann]")){ e.preventDefault(); ccClick(t); } });

