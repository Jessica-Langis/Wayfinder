"use strict";
// ---------- reading: this year's shelf ----------
// A yearly goal shown as a shelf with a slot for each book. Kind about pace: never "behind".
const READ_GOALS=[6,12,24,36,52];
function booksThisYear(){const yr=String(new Date().getFullYear());return state.books.filter(b=>b.status==="done"&&(b.finished||"").slice(0,4)===yr).sort((a,b)=>(a.finished||"").localeCompare(b.finished||""))}
function renderChallenge(){
  const hl=$("heroLines");if(hl)hl.checked=state.heroLines!==false;
  const box=$("challenge");if(!box)return;const goal=state.readGoal|0,done=booksThisYear(),yr=new Date().getFullYear();
  const seg=el("div",{class:"seg",role:"group","aria-label":"Books this year"},[["0","Off"]].concat(READ_GOALS.map(g=>[String(g),String(g)])).map(([v,l])=>el("button",{type:"button","aria-pressed":String(String(goal)===v),onclick:()=>{state.readGoal=+v;save();renderChallenge()}},l)));
  if(!goal){box.replaceChildren(el("p",{class:"sub"},"Set a number of books for "+yr+" and this shelf fills a slot each time you finish one."),seg);return}
  const now=new Date(),start=new Date(yr,0,1),frac=(now-start)/(new Date(yr+1,0,1)-start),pace=goal*frac,n=done.length;
  // No pace, no "behind": just a shelf that fills when you finish something.
  const msg=n>=goal?(n===goal?"Shelf full. That's "+goal+" books this year.":n+" books this year. The shelf grew.")
    :"Each book you finish fills a slot. Any book counts, and there's no schedule.";
  const slots=[];const sw=goal>24?14:goal>12?20:26;
  for(let i=0;i<Math.max(goal,n);i++){const b=done[i];const s=el(b?"button":"div",{class:"cslot"+(b?" on":""),type:b?"button":null,title:b?b.title+" · finished "+new Date(b.finished+"T12:00").toLocaleDateString([], {month:"short",day:"numeric"}):"","aria-label":b?b.title:"Empty slot"});
    s.style.maxWidth=sw+"px";s.style.height=(b?Math.max(46,Math.min(72,40+(b.pages||250)/12)):52)+"px";if(b){s.style.setProperty("--spine",spineColor(b));s.addEventListener("click",()=>{const q=(b.lines||[])[0];showShelfNote(b,q)})}slots.push(s)}
  const bar=el("div",{class:"bar"},el("i"));bar.firstChild.style.width=Math.min(100,Math.round(100*n/goal))+"%";
  box.replaceChildren(el("div",{class:"rt"},n+" of "+goal+" books in "+yr),el("p",{class:"sub"},msg),el("div",{class:"cshelf"},slots),seg);
}
// Books finished this year stand on the cabin window sill, a spine for each (up to 14).
function paintSillBooks(g,c){
  const bs=booksThisYear().slice(-10);if(!bs.length)return;const {k,wx,wy,ww,wh}=c,y=wy+wh;let x=c.bookX!=null?c.bookX:wx+ww*0.6;
  bs.forEach((b,i)=>{const w=(3.6+hash(b.title)%3*0.8)*k,h=(14+hash(b.title+"h")%6)*k,col=spineColor(b),lean=i===bs.length-1&&bs.length<10;
    g.save();g.translate(x,y);if(lean){g.translate(w,0);g.rotate(0.22);g.translate(-w,0)}
    g.fillStyle=col;g.fillRect(0,-h,w,h);g.fillStyle="rgba(255,255,255,.28)";g.fillRect(0,-h*0.8,w,1*k);g.fillRect(0,-h*0.3,w,0.8*k);
    g.fillStyle="rgba(0,0,0,.18)";g.fillRect(w-0.7*k,-h,0.7*k,h);g.restore();x+=w+0.5*k+(lean?3*k:0)});
}
// A saved line from your books stands in for the greeting every other day (short ones only).
function heroLine(){
  if(state.heroLines===false)return null;const doy=Math.floor((new Date()-new Date(new Date().getFullYear(),0,0))/864e5);if(doy%2)return null;
  const all=[];for(const b of state.books)for(const l of (b.lines||[]))if(l.text&&l.text.length<=120)all.push({t:l.text,b:b.title});
  if(!all.length)return null;return all[hash(today())%all.length];
}

// ---------- personal: your places ----------
// ---------- personal: your own categories ----------
const CC_COLORS=["#2E7D6B","#B5527A","#C27C1A","#5A6FB5","#8A5A3C","#7A9A2E","#9B4DB0","#C0473A"];
const CC_ICONS={
  music:'<path d="M9 18V5l11-2v13"/><path d="M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0z"/><path d="M20 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0z"/>',
  garden:'<path d="M12 21v-8"/><path d="M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zM12 13c3 0 5-2 5-5-3 0-5 2-5 5z"/><path d="M14.5 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><path d="M15.5 13.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0z"/>',
  puzzle:'<path d="M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4z"/>',
  paw:'<path d="M12 13c-3 0-5 3-5 5s2 2 5 2 5 0 5-2-2-5-5-5z"/><path d="M8.6 8.6a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0zM18.6 8.6a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0zM13.6 5.6a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0z"/>',
  heart:'<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  paint:'<path d="M14 4l6 6-8 8H6v-6z"/><path d="M6 18l-2 2"/>',
  fitness:'<path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12"/>',
  leaf:'<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z"/><path d="M5 19l8-8"/>',
  star:'<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>'
};
const ICON_PATHS={};function iconPaths(name){if(!ICON_PATHS[name]){const src=CC_ICONS[name]||GLYPHS[name]||"";ICON_PATHS[name]=[...src.matchAll(/d="([^"]+)"/g)].map(m=>new Path2D(m[1]))}return ICON_PATHS[name]}
function registerCustomCats(){
  for(const c of (state.customCats||[])){
    CATS[c.id]={label:String(c.label||"Mine"),color:"--c-"+c.id,custom:true,hidden:!!c.hidden,mood:["cozy","curious","restless"]};
    document.documentElement.style.setProperty("--c-"+c.id,/^#[0-9a-fA-F]{6}$/.test(c.color)?c.color:CC_COLORS[0]);
    GLYPHS[c.id]=CC_ICONS[c.icon]||CC_ICONS.star;CAT_HEX[c.id]=c.color;
    MOOD_LINES[c.id]="Lately: plenty of "+String(c.label||"").toLowerCase();
  }
}
function visibleCats(){return Object.entries(CATS).filter(([k,v])=>!v.hidden)}
// A little garden sign with the category's icon on it.
function paintCatSign(g,x,y,u,cat,D,t){
  D=D||((c,a)=>rgb(c,a));const col=hex(CAT_HEX[cat]||"#888888"),sw=Math.sin((t||0)/1600+x)*0.04;
  g.save();g.translate(x,y);g.rotate(sw);
  g.fillStyle=D([120,86,58]);g.fillRect(-1.3*u,-22*u,2.6*u,22*u);
  g.fillStyle=D(col);g.beginPath();g.arc(0,-28*u,9*u,0,6.283);g.fill();
  g.strokeStyle=D([255,255,255],0.85);g.lineWidth=1.2*u;g.beginPath();g.arc(0,-28*u,9*u,0,6.283);g.stroke();
  g.save();g.translate(-6*u,-34*u);g.scale(u/2,u/2);g.strokeStyle="#FFFFFF";g.lineWidth=2;g.lineCap="round";g.lineJoin="round";for(const p of iconPaths(cat))g.stroke(p);g.restore();
  g.restore();
}
const CUSTOM_CABIN={solid(g,t,c,z,m){const cust=m.show.filter(x=>CATS[x]&&CATS[x].custom);cust.forEach((cat,i)=>{const x=c.wx+c.ww*(0.3+0.1*i),y=c.wy+c.wh;paintCatSign(g,x,y,c.k*0.7*z,cat,null,t)})}};
function renderCustomCats(){
  const list=$("cc-list");if(!list)return;const cs=(state.customCats||[]).filter(c=>!c.hidden);
  list.replaceChildren(...(cs.length?cs.map(c=>{const ch=el("span",{class:"chip",style:"--cat:"+c.color},glyph(c.id),c.label);
    return el("div",{class:"row-card"},ch,el("button",{class:"btn small",type:"button",onclick:()=>{c.hidden=true;registerCustomCats();save();renderAll();toast(c.label+" removed.",()=>{delete c.hidden;registerCustomCats();save();renderAll()})}},"Remove"))}):[el("p",{class:"sub"},"None yet.")]));
  const cr=$("cc-colors");if(!cr.childElementCount)CC_COLORS.forEach((h,i)=>cr.append(el("button",{type:"button",class:"ccsw","aria-pressed":String(i===0),"aria-label":"Color "+(i+1),style:"background:"+h,"data-v":h,onclick:e=>{[...cr.children].forEach(b=>b.setAttribute("aria-pressed",String(b===e.currentTarget)))}})));
  const ir=$("cc-icons");if(!ir.childElementCount)Object.keys(CC_ICONS).forEach((n,i)=>{const b=el("button",{type:"button",class:"ccic","aria-pressed":String(i===0),"aria-label":n,"data-v":n,onclick:e=>{[...ir.children].forEach(x=>x.setAttribute("aria-pressed",String(x===e.currentTarget)))}});
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+CC_ICONS[n]+'</svg>';ir.append(b)});
}

// ---------- personal: greeting tone ----------
const TONES={
  cozy:["Morning's for work. This one's waiting for this afternoon.","Curiosity looks good on you.","Evening's for the family. This one keeps till tomorrow afternoon."],
  playful:["Work first, fun later. This afternoon's adventure is already picked out.","Adventure time! One small thing, and you've got everything you need.","Clocking out? Save this one for tomorrow's fun."],
  calm:["The morning is for work. Something gentle is waiting for the afternoon.","A quiet afternoon. One small thing, no rush.","The day is winding down. This one can wait until tomorrow."],
  brief:["Today's adventure, for this afternoon.","One small adventure. You have what you need.","Tomorrow afternoon's adventure."]
};
function toneGreeting(h){const set=TONES[state.tone]||TONES.cozy;return h<12?set[0]:h<18?set[1]:set[2]}

// ---------- personal: compact view ----------
// Auto tucks filters away on phones and in the installed app.
function compactOn(){const m=state.compact||"auto";if(m==="on")return true;if(m==="off")return false;
  try{return matchMedia("(max-width:640px), (display-mode: standalone)").matches||navigator.standalone===true||/[?&]compact=1/.test(location.search)}catch(e){return false}}
function applyCompact(){const on=compactOn(),was=document.documentElement.classList.contains("compact");document.documentElement.classList.toggle("compact",on);
  if($("fsum")){const w=state.where!=="any"?(WHERES.find(x=>x[0]===state.where)||[0,""])[1]:"",md=state.mood!=="any"?(MOODS.find(x=>x[0]===state.mood)||[0,""])[1]:"",e=(ENERGY.find(x=>x[0]===energyNow())||[0,""])[1];
    $("fsum-t").textContent=[w,md,e?e+" energy":""].filter(Boolean).join(" · ")||"Where, mood, energy"}
  if(on!==was&&scene.ctx)setTimeout(topo,50)}
function renderYours(){
  const tb=$("tone-seg");if(!tb)return;
  tb.replaceChildren(...[["cozy","Cozy"],["playful","Playful"],["calm","Calm"],["brief","Brief"]].map(([v,l])=>el("button",{type:"button","aria-pressed":String((state.tone||"cozy")===v),onclick:()=>{state.tone=v;save();renderAll()}},l)));
  $("tone-sample").textContent="“"+toneGreeting(14)+"”";
  $("compact-seg").replaceChildren(...[["auto","Auto"],["on","Always"],["off","Never"]].map(([v,l])=>el("button",{type:"button","aria-pressed":String((state.compact||"auto")===v),onclick:()=>{state.compact=v;save();renderAll()}},l)));
}
function updateSun(){
  const d=new Date(),ph=previewHour();if(ph!==null)d.setHours(Math.floor(ph),Math.round((ph%1)*60),0,0);scene.sun=sunState(d);scene.pal=palette(scene.sun.e);
  const s=scene.sun,chip=$("sunchip"),txt=$("suntext");
  // The page turns to its evening colors once the sun is low (golden hour), not only after sunset.
  const sky=s.e<0.06?"night":"day",root=document.documentElement;
  if(root.getAttribute("data-sky")!==sky){root.setAttribute("data-sky",sky);
    const tc={cabin:["#F2EBE3","#221E19"],spring:["#F6ECEE","#1A231D"],lake:["#E9F1F2","#172029"],fall:["#F3ECE0","#1C1B16"]}[seasonKind()],tm=document.querySelector('meta[name="theme-color"]');
    if(tm&&tc)tm.content=tc[sky==="night"?1:0]}
  const wx=scene.wx,w0=wx?(wx.temp!=null?wx.temp+"° ":"")+WX_WORDS[wx.kind]:"",pre=w0?w0.charAt(0).toUpperCase()+w0.slice(1)+" · ":"";
  if(s.h<s.rise){chip.classList.add("night");txt.textContent=pre+"Sunrise at "+fmtClock(s.rise)}
  else if(s.h>s.set){chip.classList.add("night");txt.textContent=pre+"Sun's down · sunrise "+fmtClock(sunTimes(new Date(d.getTime()+864e5)).rise)}
  else{chip.classList.remove("night");const left=(s.set-s.h);const hrs=Math.floor(left),mins=Math.round((left-hrs)*60);
    txt.textContent=pre+"Sunset "+fmtClock(s.set)+" · "+(hrs?hrs+" hr ":"")+mins+" min "+(pre?"left":"of light left")}
}
// The scene idles slowly (about 8 frames a second), speeds up while something is reacting to you,
// and stops altogether when it is scrolled away or the tab is hidden.
const IDLE_MS=110,LIVE_MS=40;
let heroShown=true,frameTimer=0;
function sceneLive(){
  const now=performance.now();
  return scene.bursts.length>0||(scene.pop&&scene.pop.t0!=null)||Object.values(scene.fx).some(t=>now-t<3000);
}
function schedule(){
  if(reduceMotion||!heroShown||document.hidden||frameTimer||scene.raf)return;
  frameTimer=setTimeout(()=>{frameTimer=0;scene.raf=requestAnimationFrame(loop)},sceneLive()?LIVE_MS:IDLE_MS);
}
function wake(){ // draw on the next frame instead of waiting out the idle gap
  if(reduceMotion||!heroShown||scene.raf)return;
  clearTimeout(frameTimer);frameTimer=0;scene.raf=requestAnimationFrame(loop);
}
function loop(now){
  scene.raf=0;
  if(document.hidden||!heroShown)return;
  paintScene(now);
  schedule();
}
function topo(){buildScene();updateSun();paintScene(performance.now());schedule()}
if(window.IntersectionObserver)new IntersectionObserver(es=>{heroShown=es[es.length-1].isIntersecting;if(heroShown)wake()}).observe($("scene"));
document.addEventListener("visibilitychange",()=>{
  if(document.hidden)return;
  const previous=state.current;
  restoreTodayCard();
  if(previous!==state.current){save();renderAll()}
  updateSun();topo();wxRefresh();popIfVisible();
});
setInterval(()=>{updateSun();wxRefresh();if(reduceMotion)paintScene(0)},60000);
{const hero=$("hero");let dn=null;
  hero.addEventListener("pointerdown",e=>{const c=scene.cab;if(!c||!c.range||!CX.ready)return;if(e.clientY<$("scene").getBoundingClientRect().top)return;dn={x:e.clientX,x0:c.x0,id:e.pointerId,moved:false}});
  hero.addEventListener("pointermove",e=>{if(!dn||e.pointerId!==dn.id)return;const dx=e.clientX-dn.x;if(!dn.moved&&Math.abs(dx)<8)return;dn.moved=true;
    const c=scene.cab;if(!c)return;c.x0=Math.max(0,Math.min(c.range,dn.x0-dx/c.S));scene.pan=c.x0/c.range;if(reduceMotion)paintScene(0);else wake()});
  const end=()=>{if(dn&&dn.moved)scene.dragged=performance.now();dn=null};hero.addEventListener("pointerup",end);hero.addEventListener("pointercancel",end)}
$("hero").addEventListener("click",e=>{if(e.target.closest("a,button"))return;sceneTap(e);wake()});
$("moonfact").addEventListener("click",()=>toast(moonNote()));
$("petfact").addEventListener("click",()=>{const p=petNow();if(p)toast(petNote(p))});$("hero").addEventListener("pointermove",sceneHover);
$("surprise").addEventListener("click",surprise);
$("fsum").addEventListener("click",()=>{const o=document.documentElement.classList.toggle("fopen");$("fsum").setAttribute("aria-expanded",String(o));$("fsum").querySelector(".fsum-a").textContent=o?"Less":"More"});
$("heroLines").addEventListener("change",e=>{state.heroLines=e.target.checked;save();renderHeader()});
$("cc-form").addEventListener("submit",e=>{e.preventDefault();const n=$("cc-name").value.trim().slice(0,20);if(!n)return;
  const col=($("cc-colors").querySelector('[aria-pressed="true"]')||{}).dataset,ic=($("cc-icons").querySelector('[aria-pressed="true"]')||{}).dataset;
  const id="cc"+Date.now().toString(36);state.customCats=(state.customCats||[]).concat([{id,label:n,color:(col&&col.v)||CC_COLORS[0],icon:(ic&&ic.v)||"star"}]);
  e.target.reset();registerCustomCats();save();renderAll();toast(n+" is ready. Pick it when you add an idea or a free-time chip.")});
$("pet-name").addEventListener("input",e=>{state.pet=Object.assign({kind:"",coat:0},state.pet||{},{name:e.target.value.trim().slice(0,24)});save()});
$("bd-input").addEventListener("change",e=>{const v=e.target.value;state.birthday=v?v.slice(5):"";save();renderAll();topo()});
$("bd-clear").addEventListener("click",()=>{state.birthday="";save();renderAll();topo()});
$("wx-on").addEventListener("click",wxUseLocation);
$("wx-town-form").addEventListener("submit",e=>{e.preventDefault();const n=$("wx-town").value.trim();if(n)wxUseTown(n)});
$("rc-prev").addEventListener("click",()=>recapStep(-1));$("rc-next").addEventListener("click",()=>recapStep(1));
$("rc-save").addEventListener("click",recapSave);$("rc-share").addEventListener("click",recapShare);
$("rc-nudge").addEventListener("click",e=>{e.preventDefault();const d=new Date(),p=new Date(d.getFullYear(),d.getMonth()-1,1);
  state.recapSeen=monthKey(p);save();recapKey=state.recapSeen;recapDirty=true;renderRecapNudge();state.ui.log="cards";save();renderLog();go("log")});$("wx-off").addEventListener("click",wxTurnOff);$("wx-refresh").addEventListener("click",()=>wxRefresh(true));



