"use strict";
// ================= boot =================
loadLocal();
window.addEventListener("storage",e=>{
  if(e.key!==LS||e.newValue==null)return;
  let raw=null;try{raw=localStorage.getItem(LS)}catch(err){}
  if(raw!=null&&absorb(raw)){registerCustomCats();renderAll()}
});
registerCustomCats();
state.curiosities.forEach(c=>{TOPIC_NAMES["curio:"+c.id]=c.text});
applyWx(); // cached weather, so the first card already knows about rain
function restoreTodayCard(){
  const newTime=applyProfile(); // the usual time for today, if one is set
  const active=state.current,cur=active&&findIdea(active.id);
  if(!cur){draw();return}
  if(active.started||state.pending?.verdict)return;
  if(!active.chosen&&turnedDown(cur)){draw();return}
  const passed=state.todayHistory.some(row=>row.id===cur.id&&row.date===today()&&row.passed);
  if(active.date!==today()||passed||(newTime&&!active.chosen&&cur.mins>state.time)||!daylightOK(cur,planWindow(cur.evening))||
    (active.window==="day"&&todayWindow()==="evening"))draw();
}
restoreTodayCard();
save(); // writes the upgraded data back; every field, known or not, is kept
route();renderAll();topo();dealCard();
openFromShortcut();
wxRefresh();
let resizeFrame=0;
function resizeScene(){
  if(resizeFrame)return;
  resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;topo()});
}
window.addEventListener("resize",resizeScene);
matchMedia("(max-width:640px)").addEventListener("change",applyCompact);
if(typeof ResizeObserver==="function")new ResizeObserver(resizeScene).observe($("scene"));
// For troubleshooting only: ?debug=1 exposes read-only helpers in the console. Nothing changes without it.
if(/[?&]debug=1(&|$)/.test(location.search))window.wayfinderDebug={sunTimes:day=>sunTimes(new Date(day+"T12:00")),state:()=>JSON.parse(JSON.stringify(state)),eligible:o=>eligible(o).map(i=>i.id),moodsOf:id=>moodsOf(findIdea(id)),catInfo,migrateCopy:s=>adopt(JSON.parse(JSON.stringify(s)))};
// Offline support and "Add to Home Screen". A new version downloads in the background; you choose when to switch.
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1")){
  const sw=navigator.serviceWorker,had=!!sw.controller;
  sw.register("sw.js",{updateViaCache:"none"}).then(reg=>document.addEventListener("visibilitychange",()=>{if(!document.hidden)reg.update().catch(()=>{})})).catch(()=>{});
  sw.addEventListener("controllerchange",()=>{if(had)$("newversion").hidden=false});
  $("newversion-go").addEventListener("click",()=>{save();location.reload()});
}

(async()=>{
  if(!window.claude||!window.claude.use){dataReady=true;setSync("Saved in this browser. Use Settings → Backup to keep a copy.");return}
  claude.use("sample").then(s=>{sampleFn=s||null}).catch(()=>{});
  claude.use("downloads").then(d=>{downloadsCap=d||null}).catch(()=>{});
  try{
    const [db,user]=await Promise.all([claude.use("db"),claude.use("user")]);
    if(!db||!user){setSync("Saved in this browser.");return}
    const id=await user.id();if(!id){setSync("Saved in this browser.");return}
    dbRef=db.doc("data/users/"+id+"/trailhead");
    const snap=await dbRef.get();
    if(snap.exists){const d=snap.data()||{};
      if(isObj(d)){keepBeforeUpgrade(d,null);state=adopt(d)}
      registerCustomCats();state.curiosities.forEach(c=>{TOPIC_NAMES["curio:"+c.id]=c.text});
      restoreTodayCard();
      try{baseRaw=JSON.stringify(state);localStorage.setItem(LS,baseRaw)}catch(e){}renderAll();topo();
    }else{save()}
    setSync("Saved to your claude.ai account.");
  }catch(e){setSync("Saved in this browser.")}
  finally{dataReady=true}
})();
