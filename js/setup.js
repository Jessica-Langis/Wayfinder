"use strict";
// ================= first run: three questions =================
// What's in the house, when the free time is, what sounds good. All skippable, all editable later in Settings.
let setupDraft=null,setupStep=0;
const SETUP_TITLES=["What do you have at home?","When is your free time?","What sounds good?"];
function likeButtons(picked,onChange){
  return visibleCats().map(([k,v])=>{const b=el("button",{class:"tog",type:"button","aria-pressed":String(picked.includes(k)),onclick:()=>{const on=!picked.includes(k);
    if(on)picked.push(k);else picked.splice(picked.indexOf(k),1);b.setAttribute("aria-pressed",String(on));onChange&&onChange()}},v.label);return b});
}
function endSetup(answers){
  if(answers){state.shelf=setupDraft.shelf.slice();state.time=setupDraft.time;state.prefs.start=setupDraft.start;state.likes=setupDraft.likes.slice()}
  state.setup="";setupDraft=null;setupStep=0;
  if(!(state.current&&state.current.started)){state.pending=null;draw()}
  save();renderAll();window.scrollTo({top:0});dealCard();
}
function renderSetup(){
  const host=$("setup"),on=state.setup==="todo";
  host.hidden=!on;$("v-today").classList.toggle("in-setup",on);
  if(!on){host.replaceChildren();return}
  // Someone new starts with nothing ticked; running it again starts from what's saved.
  if(!setupDraft){const again=state.journal.length>0||state.likes.length>0;
    setupDraft={shelf:again?state.shelf.slice():[],time:state.time,start:state.prefs.start,likes:state.likes.slice()}}
  const d=setupDraft,go2=n=>{setupStep=n;renderSetup();$("setup-h").focus()};
  let body;
  if(setupStep===0)body=[el("p",{class:"sub"},"Tick what you've got. Wayfinder only suggests things you can do with it. None is fine too."),
    ...SUPPLY_GROUPS.map(([g,items])=>el("div",{class:"shelfgroup"},el("span",{class:"mono"},g),el("div",{class:"shelf"},items.map(([k,l])=>el("button",{class:"tog",type:"button","aria-pressed":String(d.shelf.includes(k)),
      onclick:e=>{const has=d.shelf.includes(k);d.shelf=has?d.shelf.filter(x=>x!==k):d.shelf.concat(k);e.currentTarget.setAttribute("aria-pressed",String(!has))}},l)))))];
  else if(setupStep===1){
    const hours=el("select",{id:"setup-start"});for(let h=11;h<=18;h++)hours.append(el("option",{value:h},fmtClock(h)));hours.value=String(d.start);
    hours.addEventListener("change",()=>{d.start=+hours.value});
    body=[el("div",{class:"fgroup"},el("span",{class:"mono"},"About how long do you usually have?"),el("div",{class:"seg",id:"setup-time",role:"group","aria-label":"How long"},
        TIMES.map(([v,l])=>el("button",{type:"button","aria-pressed":String(d.time===v),onclick:e=>{d.time=v;[...e.currentTarget.parentNode.children].forEach(b=>b.setAttribute("aria-pressed",String(b===e.currentTarget)))}},l)))),
      el("label",{class:"f",for:"setup-start"},"It usually starts around",hours)];
  }else body=[el("p",{class:"sub"},"Pick a few. They'll come up more often; everything else still shows up."),el("div",{class:"shelf"},likeButtons(d.likes))];
  host.replaceChildren(
    el("span",{class:"mono"},"Question "+(setupStep+1)+" of 3"),
    el("h2",{id:"setup-h",tabindex:"-1"},SETUP_TITLES[setupStep]),
    ...body,
    el("div",{class:"setup-nav"},
      setupStep?el("button",{class:"btn",type:"button",onclick:()=>go2(setupStep-1)},"Back"):null,
      el("button",{class:"btn primary",type:"button",id:"setup-next",onclick:()=>setupStep<2?go2(setupStep+1):endSetup(true)},setupStep<2?"Next":"Show me today's card"),
      el("button",{class:"linkish",type:"button",id:"setup-skip",onclick:()=>endSetup(false)},"Skip")),
    el("p",{class:"sub"},"Used Wayfinder before? ",el("button",{class:"linkish",type:"button",onclick:()=>{go("basecamp");setTimeout(()=>{openSection($("exportBtn").closest(".panel"),true);$("exportBtn").scrollIntoView({block:"center"})},50)}},"Restore from a backup")));
}
