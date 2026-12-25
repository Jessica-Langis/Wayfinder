"use strict";
// ================= TODAY =================
function renderFilters(){
  const onAny=fn=>v=>{fn(v);if(!state.current?.started){state.pending=null;draw()}save();renderAll();dealCard()};
  seg("f-time",TIMES,state.time,onAny(v=>{state.time=v;state.timeDay=today()})); // holds for today, over any usual time
  seg("f-where",WHERES,state.where,onAny(v=>state.where=v));
  seg("f-mood",MOODS,state.mood,onAny(v=>state.mood=v));
  seg("f-energy",ENERGY,energyNow(),v=>{state.energy={date:today(),level:energyNow()===v?"":v};if(!(state.current&&state.current.started)){state.pending=null;draw()}save();renderAll();dealCard()});
}
function settingsFor(needs){const n=new Set(needs),types=[];if(n.has("htv"))types.push("Heat-transfer vinyl","Glitter HTV");if(n.has("adh"))types.push("Adhesive vinyl","Permanent vinyl");return state.settings.filter(s=>types.includes(s.type))}
function nextStepArea(card){
  if(card.cat==="read")return "reading";
  if(card.where==="out")return "explore";
  if(card.id==="eve-pool"||["make","build"].includes(card.cat))return "studio";
  return "today";
}

const nextStepPanels=new Map();

function showNextStepPanel(area,showEditor=false,card=null){
  const host=$("next-step-"+area),row=state.nextSteps[area];
  nextStepPanels.set(area,row);
  if(!showEditor&&!row){
    // Nothing saved: Today shows nothing (the card offers "Save for a night like this"), elsewhere one quiet link.
    const add=area==="today"?null:el("button",{class:"linkish add-step",type:"button",onclick:()=>showNextStepPanel(area,true)},"Add a next step");
    host.replaceChildren(...(add?[add]:[]));
    return add;
  }
  const panel=el("section",{class:"panel next-step",tabindex:"-1", "aria-label":"Saved next step"});
  host.replaceChildren(panel);
  if(!showEditor){
    panel.append(el("div",{class:"head"},el("h2",null,"Saved next step")));
    if(row){
      panel.append(el("strong",null,row.title),el("p",null,row.step),
        el("span",{class:"mono"},fmtMins(row.mins)+" · "+(row.where==="out"?"Out":"At home")+(row.date>today()?" · From "+row.date:"")));
    }
    const edit=el("button",{class:"btn small",type:"button",onclick:()=>showNextStepPanel(area,true)},row?"Edit next step":"Add a next step");
    panel.append(el("div",{class:"next-step-buttons"},edit));
    return panel;
  }

  const replacing=!!(row&&card);
  const title=el("input",{type:"text",required:"",maxlength:100,placeholder:"A book, recipe or project"});
  const step=el("textarea",{required:"",maxlength:280,rows:2,placeholder:"What is the first thing you’ll do when you come back?"});
  const mins=el("input",{type:"number",required:"",min:1,max:180,step:1});
  const where=el("select",null,el("option",{value:"home"},"At home"),el("option",{value:"out"},"Going out"));
  const effort=el("select",null,el("option",{value:"low"},"Low is fine"),el("option",{value:"ok"},"Some energy"));
  const date=el("input",{type:"date"});
  const needs=card?.needs||row?.needs||[];
  const supplies=el("input",{type:"checkbox"});
  supplies.checked=needs.length>0;
  title.value=card?.t||(!replacing&&row?.title)||"";
  step.value=card?"":row?.step||"";
  mins.value=Math.min(180,card?.mins||row?.mins||(area==="reading"?10:20));
  where.value=card?.where||row?.where||(area==="explore"?"out":"home");
  effort.value=card?(card.energy==="low"?"low":"ok"):row?.energy||(area==="reading"?"low":"ok");
  date.value=card?"":row?.date||"";

  const close=()=>showNextStepPanel(area)?.focus();
  const submit=e=>{
    e.preventDefault();
    if(!title.value.trim()||!step.value.trim()){
      toast("Add a title and a next step.");
      (title.value.trim()?step:title).focus();
      return;
    }
    state.nextSteps[area]={cardId:card?card.id:row&&row.title===title.value.trim()?row.cardId:undefined,title:title.value.trim(),step:step.value.trim(),mins:+mins.value,where:where.value,
      energy:effort.value,date:date.value,needs:supplies.checked?needs:[],updated:Date.now()};
    save();close();renderNextSteps();toast("Next step saved.");
  };
  panel.append(el("div",{class:"head"},el("h2",null,replacing?"Replace saved next step":row?"Edit next step":"Save for a night like this")));
  if(replacing)panel.append(el("p",null,"This will replace “"+row.title+"” in "+NEXT_STEP_AREAS[area]+"."));
  const field=(label,input,name)=>{
    input.id="next-"+area+"-"+name;
    return el("label",{class:"f",for:input.id},el("span",null,label),input);
  };
  panel.append(el("form",{class:"form",onsubmit:submit},
    field("Title",title,"title"),
    field("Where to pick up",step,"step"),
    el("div",{class:"grid2"},field("Minutes needed",mins,"minutes"),field("Place",where,"place")),
    el("div",{class:"grid2"},field("Energy",effort,"energy"),field("Earliest date (optional)",date,"date")),
    needs.length?el("label",{class:"check"},supplies,"Needs "+needs.map(supplyName).join(", ")):null,
    el("div",{class:"next-step-buttons"},
      el("button",{class:"btn primary",type:"submit"},replacing?"Replace saved step":"Save next step"),
      el("button",{class:"btn",type:"button",onclick:close},"Cancel"),
      row&&!replacing?el("button",{class:"btn",type:"button",onclick:()=>{
        delete state.nextSteps[area];save();close();renderNextSteps();toast("Saved step removed.",()=>{if(!state.nextSteps[area])state.nextSteps[area]=row;save();renderNextSteps()});
      }},"Remove saved step"):null)));
  title.focus();
  return panel;
}

function focusNextStep(area,edit=false,card=null){
  if($("v-"+area).hidden)go(area);
  const reveal=()=>{
    const panel=edit?showNextStepPanel(area,true,card):$("next-step-"+area).firstElementChild;
    panel?.scrollIntoView({block:"start"});
    if(!edit)panel?.focus({preventScroll:true});
  };
  if(!$("v-"+area).hidden)reveal();
  else window.addEventListener("hashchange",reveal,{once:true});
}

function renderNextSteps(){
  const areas=Object.keys(NEXT_STEP_AREAS);
  for(const area of areas){
    if(!nextStepPanels.has(area)||nextStepPanels.get(area)!==state.nextSteps[area])showNextStepPanel(area);
  }
  const host=$("next-step-match"),shelf=owned(),win=planWindow(true);
  const match=!(state.current?.started||state.pending?.verdict)&&areas
    .filter(area=>{
      const row=state.nextSteps[area];
      return row&&!stepTurnedDown(row)&&row.mins<=state.time&&(!row.date||row.date<=today())&&
        (state.where==="any"||state.where===row.where)&&(energyNow()!=="low"||row.energy==="low")&&
        (!Array.isArray(row.needs)||row.needs.every(n=>shelf.has(n)))&&
        (row.where!=="out"||(!badWeather()&&win.start>=sunTimes(new Date()).rise&&daylightOK(row,win)));
    })
    .sort((a,b)=>(state.nextSteps[b].updated||0)-(state.nextSteps[a].updated||0))[0];
  if(!match){host.replaceChildren();return}
  const row=state.nextSteps[match];
  if(host.renderedStep===row&&host.firstElementChild)return;
  host.renderedStep=row;
  host.replaceChildren(el("section",{class:"panel next-step","aria-label":"Pick up where you left off"},
    el("span",{class:"mono"},"Pick up where you left off"),
    el("strong",null,row.title),match==="today"?null:el("p",null,row.step),
    el("div",null,el("button",{class:"btn small",type:"button",onclick:()=>focusNextStep(match)},"Open saved step"))));
}

// Start and pass sit above the details, so they're reachable without scrolling.
function startActions(cur){
  return el("div",{class:"actions early"},
    el("button",{class:"btn primary",type:"button",onclick:()=>{state.current.date=today();state.current.started=new Date().toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});save();renderCard();focusCard(".status")}},"I'm doing this"),
    el("button",{class:"btn",type:"button",onclick:e=>{
      e.currentTarget.disabled=true;
      recordToday(cur.id,true);
      save();
      const cd=$("card"),passed=state.current;
      cd.classList.remove("deal");cd.classList.add("toss");
      setTimeout(()=>{
        cd.classList.remove("toss");
        if(state.current!==passed||state.current.started)return;
        draw(cur.id);save();renderAll();dealCard();focusCard();
      },reduceMotion?0:260);
    }},"Not this one"));
}
// Screen readers hear the new card's name, not the whole card again.
function announce(text){const a=$("announce");if(a.textContent!==text)a.textContent=text}
// Buttons are replaced when the card redraws; put the keyboard on the card's heading instead of losing it.
function focusCard(sel){const t=$("card").querySelector(sel||"h2, h3");if(!t)return;t.tabIndex=-1;t.focus({preventScroll:true})}
function renderCard(){
  renderNextSteps();
  const card=$("card");
  $("surprise").disabled=!!state.current?.started;
  // the "would you explore this again?" moment after a first expedition
  if(state.pending&&state.pending.verdict){
    const p=state.pending,c=catInfo(p.cat);card.style.setProperty("--cat",catVar(p.cat));
    const pick=v=>{state.interests[p.topic]=v;const e=state.journal.find(j=>j.uid===p.entry);if(e)e.verdict=v;state.pending=null;
      toast(v==="yes"?"Noted. More of this will come your way.":v==="maybe"?"Noted. It'll come around again sometime.":"Noted. Wayfinder won't push it.");
      draw(p.id);save();renderAll();dealCard();focusCard()};
    card.replaceChildren(
      el("div",{class:"card-top"},el("span",{class:"chip"},glyph(p.cat),"First Expedition"),el("span",{class:"mono"},"Logged")),
      el("div",{class:"verdict"},el("h3",null,"Would you explore this again?"),el("p",{class:"sub",style:"margin:0"},p.t+". There's no wrong answer. This just helps Wayfinder learn what you like by doing, not guessing."),
        el("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},
          el("button",{class:"btn primary",type:"button",onclick:()=>pick("yes")},"Absolutely"),
          el("button",{class:"btn",type:"button",onclick:()=>pick("maybe")},"Maybe another time"),
          el("button",{class:"btn",type:"button",onclick:()=>pick("no")},"Not really my thing"))));
    return;
  }
  const cur=state.current&&findIdea(state.current.id);
  if(!cur){
    card.style.removeProperty("--cat");
    card.replaceChildren(el("div",{class:"empty"},el("h2",{style:"font-size:24px;margin-bottom:8px"},"Nothing fits right now"),
      "Try more time, a different mood, or \"Either\" for where. After dark, outdoor ideas wait for daylight. You can also tick more supplies in Settings."));
    return;
  }
  const c=catInfo(cur.cat);card.style.setProperty("--cat",catVar(cur.cat));
  announce("Today's card: "+cur.t);
  const ribbons=[];const tr=TRAIL_OF[cur.id];
  if(isFirstNow(cur))ribbons.push(el("span",{class:"ribbon solid"},"First Expedition"));
  if(tr)ribbons.push(el("span",{class:"ribbon"},tr.trail.name+" Trail · stop "+(tr.idx+1)+" of "+tr.trail.stages.length));
  if(cur.seasons&&cur.seasons.length<4)ribbons.push(el("span",{class:"ribbon"},EDITIONS[season()].name));
  if(cur.fromCurio)ribbons.push(el("span",{class:"ribbon"},"From your Curiosity Cabinet"));
  if(cur.chore)ribbons.push(el("span",{class:"ribbon"},"Household"));
  const extra=[];
  const because=explain(cur);
  const bw=badWeather();
  if(bw&&cur.where==="out")extra.push(el("div",{class:"wxnote"},bw+" out there. Dress for it, or switch Where to Stay in."));
  else if(bw&&state.where!=="out")extra.push(el("div",{class:"wxnote"},bw+", so outdoor ideas are sitting this one out."));
  if(state.current.surprise)extra.push(el("div",{class:"wxnote"},"A surprise pick, outside your usual filters."));
  const mine=placeFor(cur);if(mine)extra.push(el("div",null,el("strong",null,"One of your places: "),mine.name+(mine.kind?" ("+placeKindLabel(mine.kind).toLowerCase()+")":"")));
  if(cur.enough)extra.push(el("div",null,el("strong",null,"Enough for tonight: "),cur.enough));
  if(cur.split)ribbons.push(el("span",{class:"ribbon"},"Can span two days"));
  if(cur.pair)extra.push(el("div",null,el("strong",null,"Pairs well with: "),cur.pair));
  if(cur.books)extra.push(el("div",null,el("button",{class:"linkish",type:"button",onclick:()=>openFinder(cur.books==="series")},"Open book suggestions")));
  if(cur.family&&state.prefs.family==="on")extra.push(el("div",null,el("strong",null,"If you want company: "),cur.family.replace(/^Want company\? /,"")));
  if(cur.needs.includes("htv")||cur.needs.includes("adh")){const sets=settingsFor(cur.needs);extra.push(el("div",null,el("strong",null,"Settings book: "),
    el("button",{class:"linkish",type:"button",onclick:()=>{$("setSearch").value=cur.needs.includes("htv")?"heat":"vinyl";$("settingsPanel").open=true;renderSettings();go("studio");setTimeout(()=>$("settingsPanel").scrollIntoView({behavior:"smooth"}),60)}},sets.length?`${sets.length} saved setting${sets.length>1?"s":""} for this material`:"nothing saved yet for this material")))}
  if(cur.studio)extra.push(el("div",null,el("button",{class:"linkish",type:"button",onclick:()=>{state.ui.studio=cur.studio;save();renderStudioMode();go("studio")}},cur.studio==="slate"?"Open Blank Slate":"Open Design sparks")));
  if(cur.place){const pl=allPlaces().find(p=>p.id===cur.place);if(pl)extra.push(el("div",null,el("strong",null,"Field Guide: "),el("button",{class:"linkish",type:"button",onclick:()=>{state.ui.ex="places";save();renderExplore();go("explore")}},pl.name)))}
  if(cur.cat==="read"){const rb=readingBooks();if(rb.length)extra.push(el("div",null,el("strong",null,"On the nightstand: "),rb.map(b=>b.title).join(", ")))}
  if(cur.where==="out"){const win=planWindow(cur.evening);extra.push(el("div",null,el("strong",null,"Daylight: "),win.tomorrow?"for tomorrow afternoon, sunset around "+fmtClock(win.set):"sunset around "+fmtClock(win.set)));
    const line=windowLine();if(line)extra.push(el("div",null,el("strong",null,"Forecast: "),line))}
  const kids=[
    el("div",{class:"card-top"},el("span",{class:"chip"},glyph(cur.cat),c.label),el("span",{class:"mono"},(cur.open?"Open-ended":fmtMins(cur.mins))+" · "+(cur.where==="out"?"Out":"At home"))),
    ribbons.length?el("div",{class:"ribbons"},ribbons):null,
    el("div",{class:"card-body"},
      el("span",{class:"mark","aria-hidden":"true"},glyph(cur.cat)),
      el("h2",null,cur.t),
      state.current.started?null:startActions(cur),
      because?el("p",{class:"because"},because):null,
      cur.why?el("p",{class:"why"},cur.why):null,
      el("div",{class:"cols"},
        el("div",null,el("h3",null,"You'll use"),cur.needs.length?el("ul",null,cur.needs.map(n=>el("li",null,supplyName(n)))):el("p",{style:"margin:0"},"Nothing special")),
        el("div",null,el("h3",null,cur.evening?"Start here":"The trail"),stepList(cur)))),
    extra.length?el("div",{class:"pair"},extra):null
  ];
  const c0=state.current,stale=c0.started&&c0.date!==today()&&!c0.finishing;
  const startedDay=c0.started&&(c0.since||c0.date);
  if(stale){
    kids.push(el("div",{class:"stale"},el("h3",null,"Did you finish this?"),
      el("p",{class:"sub"},"You started it "+fmtDay(startedDay,{weekday:"long",month:"short",day:"numeric"})+" at "+c0.started+"."),
      el("div",{class:"actions early"},
        el("button",{class:"btn primary",type:"button",onclick:()=>{c0.finishing=true;save();renderCard();focusCard(".status")}},"Yes, log it"),
        // Still going: ask again tomorrow, and remember when it began.
        el("button",{class:"btn",type:"button",onclick:()=>{c0.since=startedDay;c0.date=today();save();renderCard();focusCard(".status")}},"Not yet"),
        el("button",{class:"btn",type:"button",onclick:()=>finishLater(cur.id)},"Save it for later"),
        el("button",{class:"btn",type:"button",onclick:()=>{const id=cur.id;recordToday(id,true);state.current=null;draw(id);save();renderAll();dealCard();focusCard()}},"Set it aside"))));
  }else if(c0.started){
    kids.push(progressPhoto(cur));
    kids.push(el("div",{class:"status"},startedDay===today()?"Started at "+c0.started+". Take your time."
      :(c0.finishing?"Logging for "+fmtDay(c0.date,{weekday:"long",month:"short",day:"numeric"})+".":"Started "+fmtDay(startedDay,{weekday:"long"})+" at "+c0.started+". Take your time.")));
    const rb=readingBooks(),key=[cur.id,state.current.date,isFirstNow(cur),rb.map(b=>b.id).join()].join("|");
    if(!logForm||logForm.key!==key){
      const note=el("input",{type:"text",id:"donenote",maxlength:"140",placeholder:"How did it go? One line is plenty"});
      note.value=state.current.draft||"";
      note.addEventListener("input",()=>{if(state.current&&state.current.id===cur.id){state.current.draft=note.value;clearTimeout(draftTimer);draftTimer=setTimeout(save,300)}});
      const fields=[el("label",{class:"f",for:"donenote"},"For the Trail Log",note)];
      let pageIn=null,bookSel=null,photoIn=null,feel=null;
      if(cur.cat==="read"&&rb.length){
        bookSel=el("select",{id:"donebook"},rb.map(b=>el("option",{value:b.id},b.title)));
        pageIn=el("input",{type:"number",id:"donepage",min:"0",placeholder:"Page"});
        fields.push(el("div",{class:"grid2"},el("label",{class:"f",for:"donebook"},"Book",bookSel),el("label",{class:"f",for:"donepage"},"Page you're on",pageIn)));
      }
      if(photos.ok){photoIn=el("input",{type:"file",id:"donephoto",accept:"image/*"});fields.push(el("label",{class:"f",for:"donephoto"},"A photo, if you took one (stays on this device)",photoIn))}
      const keep=el("input",{type:"checkbox",id:"donekeep"});
      fields.push(el("label",{class:"check",for:"donekeep"},keep,"Keep in the Memory Box"));
      if(!isFirstNow(cur)){
        const feelSeg=el("div",{class:"seg",role:"group","aria-label":"Are you glad you spent the time this way?"},FEELS.map(([v,l])=>el("button",{type:"button","aria-pressed":"false","data-v":v,onclick:()=>{feel=feel===v?null:v;[...feelSeg.children].forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.v===feel)))}},l)));
        fields.push(el("div",{class:"fgroup"},el("span",{class:"mono"},"Are you glad you spent the time this way? (optional)"),feelSeg));
      }
      const actions=el("div",{class:"actions"},
        el("button",{class:"btn primary",type:"button",onclick:e=>{e.currentTarget.disabled=true;const btn=e.currentTarget;logDone(cur,note.value,bookSel&&bookSel.value,pageIn&&pageIn.value,photoIn,keep.checked,feel).then(done=>{if(!done)btn.disabled=false})}},"Done, log it"),
        el("button",{class:"btn",type:"button",onclick:()=>{const s=state.current;s.started=null;delete s.since;delete s.finishing;s.date=today();save();renderCard();focusCard()}},"Not finished, that's fine"),
        el("button",{class:"btn",type:"button",onclick:()=>finishLater(cur.id)},"Finish another day"));
      logForm={key,nodes:[el("div",{class:"lognote"},fields),actions]};
    }
    kids.push(...logForm.nodes);
  }
  kids.push(el("div",{class:"pair"},el("button",{class:"linkish",type:"button",
    onclick:()=>focusNextStep(nextStepArea(cur),true,cur)},"Save for a night like this")));
  card.replaceChildren(...kids.filter(Boolean));
  rememberVisibleToday();
}
let logForm=null,draftTimer=0;
const FEELS=[["again","Again soon"],["fine","Fine"],["nope","Not for me"]];
// After logging, that category's decoration pops into the scene the next time the hero is on screen.
function popScene(cat){scene.pop={cat,t0:null};popIfVisible()}
function popIfVisible(){if(!scene.pop||scene.pop.t0!=null||document.hidden)return;const r=$("hero").getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)scene.pop.t0=performance.now()}
function popScale(c){const pp=scene.pop;if(!pp||pp.cat!==c||pp.t0==null||reduceMotion)return 1;const a=(performance.now()-pp.t0)/900;if(a>=1){scene.pop=null;return 1}
  const c1=1.70158,c3=c1+1;return Math.max(0.02,1+c3*Math.pow(a-1,3)+c1*Math.pow(a-1,2))}
async function logDone(cur,note,bookId,page,photoIn,keep,feel){
  let n=(note||"").trim().slice(0,140);
  if(bookId&&page){const b=state.books.find(x=>x.id===bookId);const p=parseInt(page,10);
    if(b&&p>=0){b.page=b.pages?Math.min(p,b.pages):p;if(!n)n=`${b.title}, up to page ${b.page}`;if(b.pages&&b.page>=b.pages){b.status="done";b.finished=today()}}}
  const at=state.current&&state.current.id===cur.id&&state.current.finishing?state.current.date:today();
  const entry={uid:uid("j"),at:Date.now(),id:cur.id,t:cur.t,cat:cur.cat,date:at,note:n,kept:!!keep,first:isFirstNow(cur)||undefined,topic:topicOf(cur)||undefined};
  if(feel){entry.feel=feel;state.ratings[cur.id]=feel}
  if(!await attachPhoto(entry,photoIn))return false; // the form stays as it was
  const mine=state.current&&state.current.id===cur.id?state.current:null;
  if(mine){if(!entry.photo&&mine.photo)entry.photo=mine.photo;mine.logged=true}
  state.unfinished=state.unfinished.filter(r=>r.id!==cur.id);
  clearTimeout(draftTimer);logForm=null;if(state.current&&state.current.id===cur.id)delete state.current.draft;
  state.journal.unshift(entry);save();askToPersist();
  const cd=$("card");cd.classList.remove("deal");cd.classList.add("cheer");
  if(entry.first&&entry.topic){state.pending={verdict:true,id:cur.id,t:cur.t,cat:cur.cat,topic:entry.topic,entry:entry.uid};save();setTimeout(()=>{cd.classList.remove("cheer");renderAll();popScene(cur.cat);focusCard()},reduceMotion?0:450);return true}
  toast(feel==="nope"?"Logged. Wayfinder won't offer that one again.":feel==="again"?"Logged. You'll see that one again soon.":cur.cat==="wander"?"Logged. Fresh air counts.":cur.cat==="make"?"Logged. You made something.":cur.cat==="build"?"Logged. You built something for fun.":"Logged. That afternoon was yours.");
  setTimeout(()=>{cd.classList.remove("cheer");draw(cur.id);save();renderAll();popScene(cur.cat);dealCard();focusCard()},reduceMotion?0:600);
  return true;
}
function renderUnder(){
  const box=$("under");const kids=[];
  const kept=state.journal.filter(j=>j.kept&&daysAgo(j.date)>=14&&!turnedDown(findIdea(j.id))&&state.ratings[j.id]!=="nope");
  if(kept.length){const m=kept[hash(today())%kept.length];const d=new Date(m.date+"T12:00");
    kids.push(el("div",{class:"memory"},m.photo?photoImg(m.photo,m.t):null,el("div",null,el("div",{class:"mono"},"From your Memory Box · "+d.toLocaleDateString([], {month:"short",day:"numeric"})),el("div",null,el("strong",null,m.t),m.note?" · "+m.note:""))))}
  const curCard=state.current&&findIdea(state.current.id);
  const curios=state.curiosities.filter(c=>state.interests["curio:"+c.id]!=="no"&&!turnedDown(c.cardId&&findIdea(c.cardId))&&!(curCard&&curCard.fromCurio===c.id));
  if(curios.length&&hash(today()+"c")%3===0&&!(state.pending&&state.pending.verdict)){
    const c=curios[hash(today())%curios.length];
    const btn=el("button",{class:"linkish",type:"button",onclick:async()=>{const made=c.cardId&&findIdea(c.cardId),m=curioMatch(c.text);
      if(made)return setCurrent(made.id);if(m)return setCurrent(m.id);await curioToCard(c,null);if(c.cardId)setCurrent(c.cardId)}},"Want a beginner's first look instead?");
    kids.push(el("div",{class:"memory"},el("div",null,el("div",{class:"mono"},"From your Curiosity Cabinet"),el("div",null,"You wondered about ",el("em",null,c.text.charAt(0).toLowerCase()+c.text.slice(1)),". ",btn))));
  }
  const ago=yearAgo();if(ago)kids.push(ago);
  kids.push(el("div",null,"Did something else? ",el("button",{class:"linkish",type:"button",onclick:()=>{go("log");openOther()}},"Log it in your Trail Log")));
  box.replaceChildren(...kids);
}

if(window.IntersectionObserver)new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)popIfVisible()},{threshold:0.4}).observe($("hero"));

// ================= TODAY: free time =================
// Whatever the afternoon actually went to. One tap logs it in the Trail Log and the scene; tap again to take it off.
function renderFreeTime(){
  const td=today(),logged=new Set(state.journal.filter(j=>j.free&&j.date===td).map(j=>j.id));
  $("ft-chips").replaceChildren(...state.freeTypes.map(f=>{
    const b=el("button",{class:"ftchip",type:"button","aria-pressed":String(logged.has("ft-"+f.id)),onclick:()=>toggleFree(f)},f.label);
    b.style.setProperty("--cat",catVar(f.cat));return b}));
  const mine=state.freeTypes.filter(f=>f.custom);
  $("ft-custom").replaceChildren(...mine.map(f=>el("div",{class:"row-card"},el("div",null,el("div",{class:"need"},f.label),el("div",{class:"unl"},"Counts as "+catInfo(f.cat).label)),
    el("button",{class:"btn small",type:"button",onclick:()=>removeItem("freeTypes",f,"Removed.",renderFreeTime)},"Remove"))));
}
function toggleFree(f){
  const id="ft-"+f.id,td=today();
  const i=state.journal.findIndex(j=>j.free&&j.id===id&&j.date===td);
  if(i>=0){state.journal.splice(i,1);save();renderAll();toast("Took that off today.");return}
  state.journal.unshift({uid:uid("j"),at:Date.now(),id,t:f.label,cat:f.cat,date:td,note:"",free:true});
  askToPersist();save();renderAll();setTimeout(()=>popScene(f.cat),0);toast("Logged. It's in the scene too.");
}
$("ftform").addEventListener("submit",e=>{
  e.preventDefault();const t=$("ft-label").value.trim();if(!t)return;
  const f={id:uid("x"),label:t.slice(0,30),cat:$("ft-cat").value,custom:true};
  state.freeTypes.push(f);e.target.reset();$("ftbox").open=false;toggleFree(f);
});

// ================= your places on outdoor cards =================
const PLACE_KIND_LABEL={walk:"Walk",hike:"Hike",trail:"Trail",lake:"Lake",paddle:"Paddle",park:"Park",view:"Viewpoint",cafe:"Café",snow:"Snow",drive:"Drive",trip:"Trip",other:"Other"};
function placeKindLabel(k){return PLACE_KIND_LABEL[k]||catInfo(k).label}
// An outdoor card suggests one of your own places by name, matched to the idea when it can be.
function placeFor(idea){
  const ps=state.customPlaces.filter(p=>p&&p.name);if(!ps.length||idea.where!=="out"||idea.place)return null;const t=(idea.t+" "+(idea.why||"")).toLowerCase();
  const want=/lake|paddle|swim|kayak|shore|water/.test(t)?["lake","paddle"]:/coffee|cafe|café|bakery/.test(t)?["cafe"]:/hike|trail|walk|snowshoe|wander|ridge/.test(t)?["trail","hike","walk","snow"]:/view|sunset|sunrise|stars|moon/.test(t)?["view"]:/park|picnic|bench/.test(t)?["park","walk"]:[];
  const pool=ps.filter(p=>want.includes(p.kind));const list=pool.length?pool:ps;return list[hash(today()+idea.id)%list.length];
}

