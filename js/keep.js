"use strict";
// ================= reasons to come back: quick ideas, a year ago, the wall of things made =================

// ---- an idea, saved in a few seconds, that turns up as a card later
function openQuick(){
  const d=$("quick");if(d.open)return;
  const sel=$("q-cat"),was=sel.value||"make";
  sel.replaceChildren(...visibleCats().map(([k,v])=>el("option",{value:k},v.label)));sel.value=was;if(!sel.value)sel.selectedIndex=0;
  d.showModal();$("q-title").focus();
}
$("quickadd").addEventListener("click",openQuick);
$("idea-add").addEventListener("click",openQuick);
$("q-cancel").addEventListener("click",()=>$("quick").close()); // what's typed stays for next time
$("quickform").addEventListener("submit",e=>{
  e.preventDefault();const t=$("q-title").value.trim();if(!t)return;
  state.custom.push({id:uid("c"),custom:true,t:t.slice(0,80),cat:$("q-cat").value,mins:+$("q-min").value,where:$("q-out").checked?"out":"home",needs:[],steps:[],why:"",pair:""});
  const ok=save();$("quick").close();
  if(ok){e.target.reset();toast("Saved. It'll turn up on Today.")}
  renderAll();
});
// The home-screen shortcut opens the app at #add.
function openFromShortcut(){if(location.hash!=="#add")return;history.replaceState(null,"",location.pathname+location.search+"#today");route();openQuick()}
window.addEventListener("hashchange",openFromShortcut);

// ---- something from this week in an earlier year
function yearAgo(){
  const now=new Date(today()+"T12:00"),hits=[];
  for(const j of state.journal){
    if(j.free||j.feel==="nope"||!isDay(j.date))continue;
    const d=new Date(j.date+"T12:00"),years=now.getFullYear()-d.getFullYear();
    for(const n of [years,years-1]){
      if(n<1)continue;
      const then=new Date(d);then.setFullYear(d.getFullYear()+n);
      const off=Math.abs(Math.round((now-then)/864e5));
      if(off<=3){hits.push({j,n,off});break}
    }
  }
  if(!hits.length)return null;
  const {j,n}=hits.sort((a,b)=>a.off-b.off||(b.j.photo?1:0)-(a.j.photo?1:0))[0];
  return el("div",{class:"memory",id:"yearago"},j.photo?photoImg(j.photo,j.t):null,
    el("div",null,el("div",{class:"mono"},n===1?"This time last year":n+" years ago this week"),el("div",null,el("strong",null,j.t),j.note?" · "+j.note:"")));
}

// ---- the wall: what you've made, by season
const MADE=["make","build","cook","play"];
function seasonLabel(ds){
  const d=new Date(ds+"T12:00"),s=seasonOfDate(d),y=d.getFullYear(),name=s.charAt(0).toUpperCase()+s.slice(1);
  if(s!=="winter")return name+" "+y;
  const start=d.getMonth()===11?y:y-1;return "Winter "+start+"\u2013"+String(start+1).slice(2);
}
function renderWall(body){
  const made=state.journal.filter(j=>!j.free&&isDay(j.date)&&(j.kept||j.photo||MADE.includes(j.cat))).sort((a,b)=>b.date.localeCompare(a.date));
  if(!made.length){body.replaceChildren(el("p",{class:"sub"},"Nothing here yet. Things you make, photos, and moments you bookmark collect here by season."));return}
  const groups=new Map();
  for(const j of made){const k=seasonLabel(j.date);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(j)}
  body.replaceChildren(...[...groups].map(([name,list])=>el("section",{class:"wall-season"},el("h3",null,name),el("div",{class:"wall"},list.map(wallTile)))));
}
function wallTile(j){
  // A photo can be added or swapped after the fact. A new key each time, so the old picture isn't shown from memory.
  const input=el("input",{type:"file",accept:"image/*","aria-label":(j.photo?"Change photo of ":"Add a photo of ")+j.t});
  input.addEventListener("change",async()=>{
    const holder={uid:uid("p")};
    if(await attachPhoto(holder,input)&&holder.photo){j.photo=holder.photo;save();renderLog();renderUnder()}
  });
  return el("figure",{class:"walltile",style:`--cat:${catVar(j.cat)}`},
    el("div",{class:"ph"},j.photo?photoImg(j.photo,j.t):glyph(j.cat)),
    el("figcaption",null,el("b",null,j.t),el("span",{class:"mono"},fmtDay(j.date,{month:"short",day:"numeric"})),j.note?el("i",null,j.note):null),
    photos.ok?el("label",{class:"wallphoto"},j.photo?"Change photo":"Add photo",input):null);
}
