/* Stats Hand : Événements (clics, glissements) et démarrage de l'appli.
   Code commun aux deux applis (garçons et filles) : modifier dans stats-hand seulement. */
/* ============ ÉVÉNEMENTS ============ */
document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest(".tip-i"), old=document.getElementById("tipb");
  if(old){ old.remove(); if(b&&old.dataset.k===b.dataset.tip){ e.stopPropagation(); e.preventDefault(); return; } }
  if(!b) return; e.stopPropagation(); e.preventDefault();
  const d=document.createElement("div"); d.id="tipb"; d.className="tip-b"; d.textContent=b.dataset.tip; d.dataset.k=b.dataset.tip;
  const host=b.closest(".sheet")||document.body; host.appendChild(d);
  const r=b.getBoundingClientRect(), hr=host===document.body?{left:0,top:-scrollY}:host.getBoundingClientRect(), w=Math.min(320,innerWidth-24);
  d.style.width=w+"px"; d.style.left=(Math.min(Math.max(12,r.left+r.width/2-w/2),innerWidth-w-12)-hr.left)+"px";
  d.style.top=(r.bottom-hr.top+(host===document.body?0:host.scrollTop)+6)+"px";
},true);
document.addEventListener("click",e=>{
  const t=e.target;
  if(t.closest("[data-search]")){openSearch();return;}
  const dm=t.closest("[data-debmore]"); if(dm){ const box=dm.nextElementSibling; box.hidden=false; dm.remove(); return; }
  const db=t.closest("[data-deb]"); if(db){ const txt=DEB_TXT[db.dataset.deb]||"";
    const done=()=>{db.textContent="Débrief copié";setTimeout(()=>db.textContent="Copier le débrief",2000);};
    if(navigator.share&&/Android|iPhone|iPad/i.test(navigator.userAgent)) navigator.share({text:txt}).catch(()=>{});
    else if(navigator.clipboard) navigator.clipboard.writeText(txt).then(done,()=>{}); return; }
  if(t.closest("[data-close]")){closeSheet();return;}
  if(t.closest("[data-refresh]")){load(true);return;}
  if(t.closest("[data-back]")){ if(depth>0){depth--;history.back();} else location.hash="#/"; return; }
  const s=t.closest("[data-seg]"); if(s){ui[s.dataset.seg]=s.dataset.v;render();return;}
  const nx=t.closest("[data-ntx]"); if(nx){ const [j,home,s,i]=nx.dataset.ntx.split("|"), m=D.cal.find(x=>x.j===+j&&x.home===home)||(D.coupes||[]).find(x=>x.j===j&&x.home===home), n=m&&notesMatch(m), q=n&&n[s][+i]; if(q) noteSheet(m,q); return; }
  const p=t.closest("[data-player]"); if(p){const q=D.players.find(x=>x.club+"|"+x.name===p.dataset.player); if(q) playerSheet(q); return;}
  const kp=t.closest("[data-keeper]"); if(kp){const k=D.keepers.find(x=>x.club+"|"+x.name===kp.dataset.keeper); if(k) keeperSheet(k); return;}
  if(t.closest("[data-notif]")){notifSheet();return;}
  const cp=t.closest("[data-copy]"); if(cp){ const txt=DEB_TXT[cp.dataset.copy]||"", lab=cp.textContent;
    const ok=()=>{cp.textContent="Copié";setTimeout(()=>cp.textContent=lab,2000);};
    if(navigator.clipboard) navigator.clipboard.writeText(txt).then(ok,()=>{}); return; }
  const g=t.closest("[data-go]"); if(g){ closeSheet(); if(g.dataset.go.startsWith("club/")) ui.clubTab="resume"; if(g.dataset.go.startsWith("journees")) ui.jour="";
    if(g.hasAttribute("data-rep")||g.hasAttribute("data-tab")){ if(g.hasAttribute("data-tab")){depth=0;navStack.length=0;} location.replace("#/"+g.dataset.go); } else go(g.dataset.go); return;}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeSheet();});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&D&&Date.now()-D.at>5*60*1000)load(false);});

(function init(){
  const c=store.get(APP.cache);
  if(c){try{D={...build(c.raw),at:c.at,offline:true};render();}catch(e){}}
  else render();
  load(!c);
})();
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>{}));}
