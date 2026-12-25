"use strict";
// ================= TRAIL LOG =================
function seasonSentence(){
  const ed=EDITIONS[seasonOfDate(new Date())],start=seasonStart();
  const ents=state.journal.filter(j=>j.date>=start);
  const verbs={make:"made things",build:"built something",learn:"learned",wander:"wandered",nest:"made home nicer",read:"read",dream:"dreamed up plans",play:"played",cook:"cooked"};
  const cats=[...new Set(ents.map(j=>j.cat))].map(c=>verbs[c]||(CATS[c]&&CATS[c].custom?"spent time on "+CATS[c].label.toLowerCase():"")).filter(Boolean);
  const firsts=ents.filter(j=>j.first).map(j=>TOPIC_NAMES[j.topic]||j.t);
  const books=state.books.filter(b=>b.status==="done"&&b.finished&&b.finished>=start).map(b=>b.title);
  if(!ents.length&&!books.length)return "The "+ed.name.replace(/^The /,"")+" has just begun. Whatever you do this afternoon is the first page.";
  const list=a=>a.length<=1?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];
  let s="So far this "+ed.name.replace(/^The /,"")+", you've "+(cats.length?list(cats):"kept going")+".";
  if(firsts.length)s+=" First tries: "+list([...new Set(firsts)].map(x=>x.toLowerCase()))+".";
  if(books.length)s+=" Finished: "+list(books)+".";
  return s;
}
function renderLog(){
  $("logEdition").textContent=EDITIONS[seasonOfDate(new Date())].name;
  $("seasonLine").textContent=seasonSentence();
  seg("lognav",[["all","Every afternoon"],["wall","Made"],["box","Memory Box"],["cards","Postcards"]],state.ui.log,v=>{state.ui.log=v;save();renderLog()});
  const body=$("logbody");
  $("recap").hidden=state.ui.log!=="cards";
  $("logsearch").hidden=state.ui.log!=="all"||state.journal.length<8;
  if(state.ui.log==="cards"){body.replaceChildren();renderRecap();return}
  if(state.ui.log==="wall"){renderWall(body);return}
  if(state.ui.log==="box"){
    const kept=state.journal.filter(j=>j.kept);
    if(!kept.length){body.replaceChildren(el("p",{class:"sub"},"Nothing kept yet. Tap the bookmark on any afternoon you want to remember, or tick \"Keep in the Memory Box\" when you log one. Kept moments sometimes resurface on Today."));return}
    body.replaceChildren(el("div",{class:"mbox"},kept.map(j=>el("div",{class:"mtile",style:`--cat:${catVar(j.cat)}`},
      el("div",{class:"ph"},j.photo?photoImg(j.photo,j.t):glyph(j.cat)),
      el("div",{class:"cap"},el("b",null,j.t),el("span",{class:"mono"},fmtDay(j.date,{month:"short",day:"numeric",year:"numeric"})),j.note?el("i",null,j.note):null)))));
    return;
  }
  if(!state.journal.length){body.replaceChildren(el("p",{class:"sub"},"Nothing logged yet. When you finish today's card, tap \"Done, log it\" and it lands here with your note and an optional photo."));return}
  const q=$("logsearch").value.trim().toLowerCase();
  // Newest day first; entries from the same day keep the order they were logged in.
  const all=[...state.journal].sort((a,b)=>b.date.localeCompare(a.date))
    .filter(x=>!q||[x.t,x.note,catInfo(x.cat).label,fmtDay(x.date,{month:"long",day:"numeric",year:"numeric"})].join(" ").toLowerCase().includes(q));
  if(!all.length){body.replaceChildren(el("p",{class:"sub"},"Nothing matches that."));return}
  const rows=all.slice(0,logLimit).map(x=>{
    if(logEdit&&logEdit.entry===x)return logEdit.node;
    const keepBtn=el("button",{class:"keep",type:"button","aria-pressed":String(!!x.kept),"aria-label":x.kept?"Remove from Memory Box":"Keep in Memory Box",title:x.kept?"In the Memory Box":"Keep in the Memory Box",onclick:()=>{x.kept=!x.kept;save();renderLog();renderUnder()}},glyph("keep"),x.kept?"Kept":"Keep");
    return el("div",{class:"jrow"},el("div",{class:"d"},fmtDay(x.date,{month:"short",day:"numeric"})),
      el("div",null,el("span",{class:"chip",style:`--cat:${catVar(x.cat)};margin-right:8px`},glyph(x.cat),catInfo(x.cat).label),el("span",{class:"t"},x.t),
        x.first?el("span",{class:"mono",style:"margin-left:6px"},"· first try"):null,x.note?el("div",{class:"n"},x.note):null,x.photo?photoImg(x.photo,x.t):null),
      el("div",{class:"rowbtns"},keepBtn,el("button",{class:"btn small edit",type:"button","aria-label":"Edit "+x.t,onclick:()=>editEntry(x)},"Edit")))});
  const more=all.length>logLimit?el("button",{class:"btn",type:"button",id:"logmore",onclick:()=>{logLimit+=100;renderLog()}},"Show older ("+(all.length-logLimit)+")"):null;
  body.replaceChildren(el("div",{class:"journal"},rows),...(more?[more]:[]));
}
let logLimit=40,logEdit=null;
$("logsearch").addEventListener("input",()=>{logLimit=40;renderLog()});
// The editor is kept as built, so a redraw never loses what's being typed.
function editEntry(x){
  const title=el("input",{type:"text",id:"e-title",required:"",maxlength:80}),date=el("input",{type:"date",id:"e-date",max:today()}),note=el("input",{type:"text",id:"e-note",maxlength:140});
  const cats=visibleCats().map(c=>[c[0],c[1].label]);if(!cats.some(c=>c[0]===x.cat))cats.push([x.cat,catInfo(x.cat).label]);
  const cat=el("select",{id:"e-cat"},cats.map(([v,l])=>el("option",{value:v},l)));
  title.value=x.t;date.value=x.date;note.value=x.note||"";cat.value=x.cat;
  const close=()=>{logEdit=null;renderAll()};
  const node=el("form",{class:"form entry-edit",onsubmit:e=>{e.preventDefault();const t=title.value.trim();if(!t)return;
      Object.assign(x,{t:t.slice(0,80),cat:cat.value,note:note.value.trim().slice(0,140)});if(isDay(date.value)&&date.value<=today())x.date=date.value;
      save();close();toast("Entry updated.")}},
    el("label",{class:"f",for:"e-title"},"What you did",title),
    el("div",{class:"grid2"},el("label",{class:"f",for:"e-date"},"Date",date),el("label",{class:"f",for:"e-cat"},"Kind",cat)),
    el("label",{class:"f",for:"e-note"},"Note",note),
    el("div",{class:"next-step-buttons"},el("button",{class:"btn primary",type:"submit"},"Save"),el("button",{class:"btn",type:"button",onclick:close},"Cancel"),
      el("button",{class:"btn danger",type:"button",onclick:()=>deleteEntry(x)},"Delete")));
  logEdit={entry:x,node};renderLog();title.focus();
}
function deleteEntry(x){
  logEdit=null;
  // A deleted first try shouldn't keep asking whether you'd explore it again.
  const asking=state.pending&&state.pending.verdict&&state.pending.entry===x.uid?state.pending:null;if(asking)state.pending=null;
  removeItem("journal",x,"Entry deleted.",()=>{if(asking&&state.journal.some(j=>j.uid===x.uid)&&!state.pending){state.pending=asking;save()}renderAll()});
}
function fmtDay(ds,opts){if(!isDay(ds))return "Undated";const d=new Date(ds+"T12:00");return isNaN(d)?"Undated":d.toLocaleDateString([],opts)}
function openOther(){$("otherform").hidden=false;$("o-photo-wrap").hidden=!photos.ok;setTimeout(()=>$("o-title").focus(),50)}

// ================= BASECAMP =================
function renderShelf(){
  const s=new Set(state.shelf);
  $("shelf").replaceChildren(...SUPPLY_GROUPS.map(([g,items])=>el("div",{class:"shelfgroup"},el("span",{class:"mono"},g),el("div",{class:"shelf"},items.map(([k,l])=>el("button",{class:"tog",type:"button","aria-pressed":String(s.has(k)),onclick:()=>{if(s.has(k))state.shelf=state.shelf.filter(x=>x!==k);else state.shelf.push(k);
    if(state.current&&!state.current.started){const c=findIdea(state.current.id);if(!c||!c.needs.every(n=>owned().has(n)))draw()}else if(!state.current)draw();save();renderAll()}},l))))));
}
function renderAlmost(){
  const s=owned(),groups={};
  allIdeas().forEach(i=>{if(i.chore||turnedDown(i))return;const miss=i.needs.filter(n=>!s.has(n));if(miss.length&&miss.length<=2){const key=miss.slice().sort().join("+");(groups[key]=groups[key]||[]).push(i)}});
  const keys=Object.keys(groups).sort((a,b)=>groups[b].length-groups[a].length);
  if(!keys.length){$("almost").replaceChildren(el("p",{class:"sub"},"Everything in the deck is ready to go with what you have."));return}
  $("almost").replaceChildren(...keys.map(k=>el("div",{class:"row-card"},el("span",{class:"need"},k.split("+").map(supplyName).join(" + ")),el("span",{class:"unl"},"Unlocks: "+groups[k].map(i=>i.t).join(", ")))));
}
function renderCustom(){
  const mine=state.custom.filter(c=>!c.once&&!c.fromCurio);
  $("customCount").textContent=mine.length?mine.length+" in the deck":"";
  $("customList").replaceChildren(...mine.map(c=>el("div",{class:"jrow",style:"grid-template-columns:76px 1fr auto"},el("div",{class:"d"},fmtMins(c.mins)),
    el("div",null,el("span",{class:"chip",style:`--cat:${catVar(c.cat)};margin-right:8px`},glyph(c.cat),c.spark?"Spark":catInfo(c.cat).label),el("span",{class:"t"},c.t)),
    el("div",{class:"rowbtns"},el("button",{class:"btn small",type:"button",onclick:()=>editCard(c)},"Edit"),
      el("button",{class:"btn small",type:"button",onclick:()=>removeCard(c)},"Remove")))));
}
function removeCard(c){
  if(state.current&&state.current.id===c.id&&!mayReplaceStarted(null))return;
  const cur=state.current;
  if(editingCard===c.id)closeCardForm();
  if(cur&&cur.id===c.id){state.current=null;draw(c.id)}
  removeItem("custom",c,"Card removed.",()=>{if(findIdea(c.id)&&cur&&cur.id===c.id)state.current=cur;save();renderAll()});
  renderAll();
}
// The "add a card" form doubles as the editor.
let editingCard=null;
function editCard(c){
  editingCard=c.id;
  const pick=(id,v,label)=>{const sel=$(id);if(![...sel.options].some(o=>o.value===String(v)))sel.append(el("option",{value:v},label));sel.value=String(v)};
  $("a-title").value=c.t;pick("a-cat",c.cat,catInfo(c.cat).label);pick("a-min",c.mins,fmtMins(c.mins));$("a-where").value=c.where;
  document.querySelectorAll("#a-needs .tog").forEach(b=>b.setAttribute("aria-pressed",String(c.needs.includes(b.dataset.k))));
  $("a-steps").value=(c.steps||[]).join("\n");
  $("a-save").textContent="Save changes";$("a-cancel").hidden=false;$("addbox").open=true;$("addbox").scrollIntoView({block:"start"});$("a-title").focus();
}
function closeCardForm(){
  editingCard=null;$("addform").reset();document.querySelectorAll("#a-needs .tog").forEach(b=>b.setAttribute("aria-pressed","false"));
  $("a-save").textContent="Add to the deck";$("a-cancel").hidden=true;$("addbox").open=false;
}
function renderHidden(){
  const gone=allIdeas().filter(i=>state.ratings[i.id]==="nope");
  $("hiddenPanel").hidden=!gone.length;
  $("hiddenList").replaceChildren(...gone.map(i=>el("div",{class:"row-card"},el("span",{class:"need"},i.t),
    el("button",{class:"btn small",type:"button",onclick:()=>{delete state.ratings[i.id];save();renderAll()}},"Bring back"))));
}
function renderPrefs(){
  $("likes").replaceChildren(...likeButtons(state.likes,()=>{save()}));
  const P=state.prefs;
  const mk=(id,label,opts,val,onc)=>{const s=el("select",{id},opts.map(([v,l])=>el("option",{value:v},l)));s.value=String(val);s.addEventListener("change",()=>{onc(s.value);if(!(state.current&&state.current.started))draw();save();renderAll()});return el("label",{class:"f",for:id},label,s)};
  const hours=[];for(let h=11;h<=18;h++)hours.push([String(h),fmtClock(h)]);
  $("prefs").replaceChildren(
    mk("pf-start","My free time usually starts",hours,P.start,v=>P.start=+v),
    mk("pf-new","Suggest things I've never tried",[["rarely","Rarely"],["sometimes","Sometimes"],["often","Often"]],P.newness,v=>P.newness=v),
    mk("pf-fam","Family ideas on cards",[["off","Off"],["on","Show when it fits"]],P.family,v=>P.family=v),
    mk("pf-chore","Household projects",[["rarely","Rarely"],["never","Never"]],P.chores,v=>P.chores=v),
    mk("pf-season","Season",[["auto","Follow the calendar"],["winter","The Quiet Season"],["spring","The Awakening"],["summer","The Long Days"],["autumn","The Golden Hour"]],P.season,v=>{P.season=v;topo()}));
}
function renderStatic(){
  const vc=visibleCats();
  for(const id of ["a-cat","o-cat","ft-cat"]){const sel=$(id);const sig=vc.map(x=>x[0]).join();if(sel.dataset.sig!==sig){const keep=sel.value;sel.replaceChildren(...vc.map(([k,v])=>el("option",{value:k},v.label)));sel.dataset.sig=sig;if(keep&&vc.some(x=>x[0]===keep))sel.value=keep}}
  const st=$("st-type");if(!st.options.length)SET_TYPES.forEach(t=>st.append(el("option",{value:t},t)));
  const box=$("a-needs");if(!box.childElementCount)SUPPLIES.forEach(([k,l])=>box.append(el("button",{class:"tog",type:"button","data-k":k,"aria-pressed":"false",onclick:e=>{const b=e.currentTarget;b.setAttribute("aria-pressed",b.getAttribute("aria-pressed")==="true"?"false":"true")}},l)));
}
function renderHeader(){
  $("petfact").hidden=!petNow();
  const d=new Date();
  $("today").textContent=d.toLocaleDateString([], {weekday:"long",month:"long",day:"numeric"});
  const h=d.getHours(),hd=holDate();scene.hol=holidaysOn(hd);computeMood();
  const hg=holidayGreeting(scene.hol,hd),hl=hg?null:heroLine(),gr=$("greet");gr.classList.toggle("quote",!!hl);
  gr.textContent=hg?hg:hl?"“"+hl.t+"” — "+hl.b:toneGreeting(14);
  const note=h<12?toneGreeting(9):h>=18?toneGreeting(19):"";
  $("daynote").textContent=note;$("daynote").hidden=!note;
  applySeasonTheme();
  const ed=EDITIONS[season()];$("edtext").textContent=ed.name;$("edchip").title=ed.line;const dot=$("edchip").querySelector("i");dot.style.background=EDITION_DOT[season()];dot.style.boxShadow="0 0 8px "+EDITION_DOT[season()];
}
// The page colors follow the edition: cabin in the Quiet Season, orchard in the Awakening, lake in the Long Days, forest in the Golden Hour.
const KIND_OF_SEASON={winter:"cabin",spring:"spring",summer:"lake",autumn:"fall"};
function applySeasonTheme(){const k=seasonKind(),root=document.documentElement;if(root.getAttribute("data-season")!==k){root.setAttribute("data-season",k);root.removeAttribute("data-sky");if(scene.sun)updateSun()}}
function renderAll(){
  registerCustomCats();applyCompact();
  const parts=[renderSetup,renderResume,renderWindow,renderAlternatives,renderFreeProfile,renderHeader,renderFilters,renderCard,renderUnder,renderFreeTime,renderExplore,renderStudioMode,renderSparks,renderVault,renderSettings,renderReading,renderFinder,renderChallenge,renderLog,renderRecapNudge,
    renderShelf,renderAlmost,renderCustom,renderHidden,renderPrefs,renderStatic,renderYours,renderCustomCats,renderPetPanel,renderBirthday,renderWxPanel,renderVision,renderVbLink,renderPremigrate,renderBackup];
  // One broken section must never take the rest of the page down with it.
  for(const f of parts){try{f()}catch(e){console.error("Wayfinder: "+f.name+" failed",e)}}
}

// ================= forms =================
$("addform").addEventListener("submit",e=>{
  e.preventDefault();const t=$("a-title").value.trim();if(!t)return;
  const needs=[...document.querySelectorAll("#a-needs .tog[aria-pressed=true]")].map(b=>b.dataset.k);
  const steps=$("a-steps").value.split("\n").map(s=>s.trim()).filter(Boolean).slice(0,10);
  const fields={cat:$("a-cat").value,t:t.slice(0,80),mins:+$("a-min").value,where:$("a-where").value,needs,steps};
  const old=editingCard&&state.custom.find(c=>c.id===editingCard);
  if(old){Object.assign(old,fields);toast("Card updated.")}
  else state.custom.push(Object.assign({id:uid("c"),custom:true,why:"",pair:""},fields));
  closeCardForm();save();renderAll();
});
$("a-cancel").addEventListener("click",closeCardForm);
$("setform").addEventListener("submit",e=>{
  e.preventDefault();const mat=$("st-mat").value.trim();if(!mat)return;const v=id=>$(id).value.trim();
  state.settings.unshift({id:uid("t"),mat:mat.slice(0,60),type:v("st-type"),on:v("st-on"),cut:v("st-cut"),pres:v("st-pres"),pass:v("st-pass"),temp:v("st-temp"),time:v("st-time"),peel:v("st-peel"),res:v("st-res"),notes:v("st-notes").slice(0,400),date:today()});
  e.target.reset();$("setbox").open=false;save();renderSettings();renderCard();
});
$("setSearch").addEventListener("input",renderSettings);
$("bookform").addEventListener("submit",e=>{
  e.preventDefault();const t=$("b-title").value.trim();if(!t)return;const st=$("b-status").value,pages=parseInt($("b-pages").value,10)||0;
  state.books.push({id:uid("b"),title:t.slice(0,100),author:$("b-author").value.trim().slice(0,60),pages,page:st==="done"?pages:0,status:st,lines:[],finished:st==="done"?today():"",added:today()});
  e.target.reset();$("bookbox").open=false;if(!state.current)draw();save();renderAll();
});
$("sparkform").addEventListener("submit",runSparks);
$("remixform").addEventListener("submit",runRemix);
$("slate-new").addEventListener("click",()=>{newSlate();save()});
$("slate-do").addEventListener("click",()=>doToday(slateIdea()));
$("slate-save").addEventListener("click",()=>saveVault({kind:"slate",title:state.slate&&state.slate.text,slate:state.slate}));
$("vaultform").addEventListener("submit",e=>{e.preventDefault();const t=$("vault-in").value.trim();if(!t)return;saveVault({kind:"note",text:t.slice(0,200)});$("vault-in").value=""});
$("curioform").addEventListener("submit",e=>{e.preventDefault();addCurio($("curio-in").value);$("curio-in").value=""});
$("placeform").addEventListener("submit",e=>{e.preventDefault();const n=$("pl-name").value.trim();if(!n)return;
  state.customPlaces.push({id:uid("pl"),custom:true,name:n.slice(0,60),kind:$("pl-kind").value,seasons:[$("pl-season").value],note:$("pl-note").value.trim().slice(0,140)});
  e.target.reset();$("placebox").open=false;state.ui.placeFilter="all";save();renderPlaces()});
$("logOtherBtn").addEventListener("click",openOther);
$("o-cancel").addEventListener("click",()=>{$("otherform").hidden=true});
$("otherform").addEventListener("submit",async e=>{
  e.preventDefault();const t=$("o-title").value.trim();if(!t)return;
  const entry={uid:uid("j"),id:uid("other"),t:t.slice(0,80),cat:$("o-cat").value,date:today(),note:$("o-note").value.trim().slice(0,140),kept:$("o-keep").checked};
  if(!await attachPhoto(entry,$("o-photo")))return;
  entry.at=Date.now();state.journal.unshift(entry);askToPersist();const ok=save();if(ok){e.target.reset();$("otherform").hidden=true}renderAll();toast("Logged.");
});
$("setup-again").addEventListener("click",()=>{state.setup="todo";setupStep=0;setupDraft=null;save();renderAll();go("today")});
