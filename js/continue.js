"use strict";
// ================= pick up where you left off, alternatives, forecast, usual free time =================
let resumeOpen=false,altsOpen=false;

function finishLater(id){
  const before=JSON.parse(JSON.stringify(state.current)),card=findIdea(id);
  // A started card has progress by definition, so it's always kept.
  const rec=keepCurrent("postponed");if(!rec)return;
  postpone(rec,tomorrow());
  state.current=null;recordToday(id,true);draw(id);save();renderAll();dealCard();focusCard();
  toast("Kept for later: "+card.t+".",()=>{state.unfinished=state.unfinished.filter(r=>r.id!==id);state.current=before;save();renderAll()});
}
function letGo(rec){removeItem("unfinished",rec,"Let go. Nothing was logged.",()=>{renderAll()})}

function renderResume(){
  const host=$("resume"),offer=state.current&&state.current.started?null:resumeOffer();
  const all=state.unfinished.filter(r=>findIdea(r.id));
  if(!all.length||(state.current&&state.current.started)){host.replaceChildren();return}
  const kids=[];
  const row=(rec,card,listed)=>{
    const where=rec.ticks.length&&card.steps?rec.ticks.length+" of "+card.steps.length+" steps done":rec.draft||"You were partway through.";
    return el("div",{class:"resume","data-id":rec.id},
      el("div",{class:"tx"},listed?null:el("span",{class:"mono"},"Pick up where you left off"),el("strong",null,card.t),el("span",{class:"sub"},where),rec.photo?photoImg(rec.photo,card.t):null),
      el("div",{class:"rowbtns"},
        el("button",{class:"btn small primary",type:"button",onclick:()=>{if(resume(rec.id)){dealCard();focusCard(".status")}}},"Resume"),
        listed?[el("button",{class:"btn small",type:"button",onclick:()=>{if(resume(rec.id)){focusCard(".status");$("donenote")?.focus()}}},"Done"),
                el("button",{class:"btn small",type:"button",onclick:()=>letGo(rec)},"Let go")]
          :el("button",{class:"btn small",type:"button",onclick:()=>{postpone(rec,tomorrow());save();renderAll()}},"Not today")));
  };
  if(offer)kids.push(row(offer.rec,offer.card,false));
  kids.push(el("button",{class:"linkish",type:"button",id:"resume-all","aria-expanded":String(resumeOpen),onclick:()=>{resumeOpen=!resumeOpen;renderResume();$("resume-all").focus()}},
    resumeOpen?"Hide unfinished":"Unfinished ("+all.length+")"));
  if(resumeOpen)kids.push(el("div",{class:"resume-list"},all.map(r=>row(r,findIdea(r.id),true))));
  host.replaceChildren(...kids);
}

function renderAlternatives(){
  const host=$("alts");
  if((state.current&&state.current.started)||(state.pending&&state.pending.verdict)){host.replaceChildren();return}
  const toggle=el("button",{class:"linkish",type:"button",id:"alts-toggle","aria-expanded":String(altsOpen),onclick:()=>{altsOpen=!altsOpen;renderAlternatives();$("alts-toggle").focus()}},altsOpen?"Hide other ways":"Other ways to spend this time");
  if(!altsOpen){host.replaceChildren(toggle);return}
  const list=alternatives();
  host.replaceChildren(toggle,el("div",{class:"alts"},list.length?list.map(({label,card})=>el("div",{class:"resume"},
    el("div",{class:"tx"},el("span",{class:"mono"},label),el("strong",null,card.t),el("span",{class:"sub"},fmtMins(card.mins)+" · "+(card.where==="out"?"Out":"At home"))),
    el("button",{class:"btn small",type:"button","aria-label":"Do this instead: "+card.t,onclick:()=>{altsOpen=false;if(setCurrent(card.id))focusCard()}},"Do this instead"))):el("p",{class:"sub"},"Nothing else fits right now.")));
}

// A forecast is only a forecast: say "looks", and say when it was read.
function windowLine(){
  const w=dryWindow();if(!w)return "";
  const read=" (read "+new Date(w.at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})+")";
  if(w.none)return "No clearly good stretch outside in what's left of the daylight"+read+".";
  return "Looks dry and mild "+(w.now?"until about "+fmtClock(w.to):"from about "+fmtClock(w.from)+" to "+fmtClock(w.to))+read+".";
}
function renderWindow(){
  const p=$("wxwindow"),line=state.where==="home"?"":windowLine();
  p.hidden=!line;p.textContent=line?"Outside: "+line:"";
}

function renderFreeProfile(){
  const f=state.freeTime,host=$("freeprofile");
  const hours=[];for(let h=6;h<=21;h++)hours.push([h,"From "+fmtClock(h)]);
  const set=(slot,key,v)=>{slot[key]=v;state.timeDay="";if(applyProfile()&&!(state.current&&state.current.started))draw();save();renderAll()};
  const pick=(id,label,opts,val,onc)=>{const s=el("select",{id,"aria-label":label},opts.map(([v,l])=>el("option",{value:v},l)));s.value=String(val);s.addEventListener("change",()=>onc(+s.value));return s};
  const row=(key,name,slot,get,unset)=>el("div",{class:"freerow"},el("span",null,name),
    pick("ft-mins-"+key,name+": how long",[[0,unset],...TIMES],slot.mins,v=>set(get(),"mins",v)),
    pick("ft-start-"+key,name+": from when",[[0,unset],...hours],slot.start,v=>set(get(),"start",v)));
  const daysOpen=$("free-days")?$("free-days").open:false;
  const names=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  host.replaceChildren(
    row("weekday","Weekdays",f.weekday,()=>f.weekday,"No set time"),
    row("weekend","Weekends",f.weekend,()=>f.weekend,"No set time"),
    el("details",{id:"free-days",open:daysOpen?"":null},el("summary",null,"Different on some days"),
      el("div",{class:"rows"},names.map((n,d)=>{
        const slot=f.days[d]||{mins:0,start:0};
        const get=()=>f.days[d]||(f.days[d]={mins:0,start:0});
        return row("d"+d,n,slot,get,"As usual");
      }))));
}
// A day with nothing of its own falls back to weekdays or weekends.
$("forget-learned").addEventListener("click",resetLearned);

// Steps can be ticked off once a card is started, and stay ticked if it's finished another day.
function stepList(cur){
  const steps=cur.steps||[],c=state.current;
  if(!c.started)return el("ol",null,steps.map(s=>el("li",null,s)));
  return el("ul",{class:"ticks"},steps.map((s,k)=>{
    const box=el("input",{type:"checkbox"});box.checked=(c.ticks||[]).includes(k);
    box.addEventListener("change",()=>{if(state.current!==c)return;c.ticks=(c.ticks||[]).filter(x=>x!==k);if(box.checked)c.ticks.push(k);save()});
    return el("li",null,el("label",null,box,el("span",null,s)));
  }));
}
// A big photo takes a moment to save. Logging or setting aside waits for it.
let photoBusy=Promise.resolve();
function progressPhoto(cur,changed){
  if(!photos.ok)return null;
  const box=el("div",{class:"progress-photo"});
  const draw=()=>{
    const c=state.current,input=el("input",{type:"file",accept:"image/*",id:"progressphoto"});
    input.addEventListener("change",()=>{
      photoBusy=(async()=>{
        const holder={uid:uid("p")};
        if(await attachPhoto(holder,input)&&holder.photo&&state.current&&state.current.id===cur.id){state.current.photo=holder.photo;save();changed();draw()}
      })().catch(()=>{});
    });
    box.replaceChildren(...[c.photo?photoImg(c.photo,"Your photo of "+cur.t):null,el("label",{class:"f",for:"progressphoto"},c.photo?"Replace the photo":"A photo (stays on this device)",input)].filter(Boolean));
  };
  draw();return box;
}
