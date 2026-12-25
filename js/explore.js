"use strict";
// ================= EXPLORE =================
const EXVIEWS=[["wonder","Discover"],["trails","Skill Trails"],["places","Field Guide"]];
function renderExplore(){
  seg("exnav",EXVIEWS,state.ui.ex,v=>{state.ui.ex=v;save();renderExplore()});
  $("ex-wonder").hidden=state.ui.ex!=="wonder";$("ex-trails").hidden=state.ui.ex!=="trails";$("ex-places").hidden=state.ui.ex!=="places";
  renderIdeas();renderFirsts();renderTried();renderTrails();renderPlaces();
}
function curioMatch(text){for(const [re,id] of CURIO_MAP)if(re.test(text))return findIdea(id);return null}
function removeCurio(c){
  if(c.cardId&&state.current&&state.current.id===c.cardId&&!mayReplaceStarted(null))return;
  const made=c.cardId&&state.custom.find(x=>x.id===c.cardId),cur=state.current;
  if(made)state.custom=state.custom.filter(x=>x!==made);
  removeItem("curiosities",c,"Removed.",()=>{const back=state.curiosities.some(x=>x.id===c.id);if(back&&made&&!findIdea(made.id)){state.custom.push(made);if(cur&&cur.id===made.id)state.current=cur}renderAll()});
}
function ideaRow(text,sub,buttons){
  return el("div",{class:"curio"},el("span",{class:"tx"},text,sub?el("span",{class:"unl"},sub):null),el("div",{style:"display:flex;gap:6px;flex-wrap:wrap"},buttons));
}
const rowButton=(label,onclick,primary,title)=>el("button",{class:"btn small"+(primary?" primary":""),type:"button",onclick,title},label);
// One place for everything saved to try: your own cards, things you wondered about, and ideas or notes from the studio.
function renderIdeas(){
  const mine=state.custom.filter(c=>!c.once&&!c.fromCurio);
  const rows=[
    ...[...mine].reverse().map(c=>ideaRow(c.t,(c.spark?"Spark":catInfo(c.cat).label)+" · "+fmtMins(c.mins),[
      rowButton("Do it today",()=>setCurrent(c.id),true),rowButton("Edit",()=>editCard(c)),rowButton("Remove",()=>removeCard(c))])),
    ...state.curiosities.map(c=>{
      const match=curioMatch(c.text),made=c.cardId&&findIdea(c.cardId);
      return ideaRow(c.text,"Something you wondered about",[
        made?rowButton("Do its first adventure today",()=>setCurrent(made.id),true)
          :match?rowButton("Try: "+match.t,()=>setCurrent(match.id),true,match.t)
          :el("button",{class:"btn small primary",type:"button",onclick:e=>curioToCard(c,e.currentTarget)},"Turn into a first adventure"),
        rowButton("Remove",()=>removeCurio(c))]);
    }),
    ...state.vault.map(vaultRow)];
  $("ideaCount").textContent=rows.length?rows.length+" saved":"";
  $("ideas").replaceChildren(...(rows.length?rows:[el("p",{class:"sub"},"Nothing saved yet.")]));
  const have=new Set(state.curiosities.map(c=>c.text.toLowerCase()));
  const seeds=CURIO_SEEDS.filter(s=>!have.has(s.toLowerCase()));
  $("curioSeeds").replaceChildren(seeds.length?el("details",{class:"box"},el("summary",null,"Need a nudge?"),el("div",{class:"shelf",style:"padding:0 16px 14px"},seeds.map(s=>el("button",{class:"pillbtn",type:"button",onclick:()=>addCurio(s)},"+ "+s)))):"");
}
function addCurio(text){text=(text||"").trim().slice(0,80);if(!text)return;state.curiosities.unshift({id:uid("q"),text,added:today()});save();renderIdeas()}
async function curioToCard(c,btn){
  if(btn){btn.disabled=true;btn.textContent="Shaping a first adventure…"}
  let card=null;
  if(sampleFn){
    const keys=SUPPLIES.map(s=>s[0]+" ("+s[1]+")").join(", ");
    const prompt=`Someone wonders if they could try: "${c.text}". They have no experience with it and don't think of themselves as artistic. Design ONE beginner-friendly, low-cost first adventure that fits in 30-90 minutes at home or nearby, using only things they likely already own. Avoid expensive gear; if the real thing needs special equipment, design a "taste of it" version instead.
Supply keys available (use only ones truly needed, may be empty): ${keys}
They currently have: ${[...owned()].join(", ")}
Reply with JSON only: {"title": short inviting title, "mins": 30|45|60|90, "cat": one of "make","learn","build","play", "why": one warm sentence, "steps": 3-4 short steps, "needs": array of supply keys}`;
    try{const o=await sampleFn.json(prompt,{modelTier:"quick",cache:false});
      if(o&&typeof o.title==="string"){const valid=new Set(SUPPLIES.map(s=>s[0]));
        card={title:o.title.slice(0,80),mins:[30,45,60,90].includes(o.mins)?o.mins:45,cat:CATS[o.cat]?o.cat:"learn",why:String(o.why||"").slice(0,200),steps:(Array.isArray(o.steps)?o.steps:[]).slice(0,5).map(s=>String(s).slice(0,160)),needs:(Array.isArray(o.needs)?o.needs:[]).filter(k=>valid.has(k))}}}catch(e){}
  }
  if(!card)card={title:"A first look at "+c.text.charAt(0).toLowerCase()+c.text.slice(1),mins:45,cat:"learn",why:"You wondered about this. Here's the lowest-stakes way to find out if you like it.",
    steps:["Watch one beginner video or read one introduction (20 minutes, no more)","Write down what a true beginner needs, and circle what you already have","Try the smallest possible version with what's in the house, even if it's only a sketch or a plan","Decide: more, maybe, or not my thing"],needs:[]};
  const idea={id:uid("cq"),custom:true,fromCurio:c.id,first:true,topic:"curio:"+c.id,cat:card.cat,t:card.title,mins:card.mins,where:"home",needs:card.needs,why:card.why,steps:card.steps.length?card.steps:["Give it a try"],pair:"curiosity"};
  TOPIC_NAMES["curio:"+c.id]=c.text;
  state.custom.push(idea);c.cardId=idea.id;save();renderAll();toast("Added to your deck. It'll turn up on Today now and then.");
}
let allFirsts=false;
function renderFirsts(){
  const shelf=owned();
  const firsts=allIdeas().filter(i=>i.first&&!i.fromCurio);
  // Ready-to-try ones first; the rest stay one tap away.
  firsts.sort((a,b)=>a.needs.filter(n=>!shelf.has(n)).length-b.needs.filter(n=>!shelf.has(n)).length);
  $("firsts-more").hidden=firsts.length<=4;
  $("firsts-more").textContent=allFirsts?"Show fewer":"Show all "+firsts.length;
  $("firsts").replaceChildren(...(allFirsts?firsts:firsts.slice(0,4)).map(i=>{
    const miss=i.needs.filter(n=>!shelf.has(n)),v=state.interests[topicOf(i)];
    const t=el("div",{class:"tile",style:`--cat:${catVar(i.cat)}`},
      el("span",{class:"chip"},glyph(i.cat),catInfo(i.cat).label),
      el("div",{class:"tt"},i.t),
      el("div",{class:"meta"},fmtMins(i.mins)+(i.seasons?" · "+i.seasons.join(", "):"")),
      miss.length?el("div",{class:"meta miss"},"Needs "+miss.map(supplyName).join(", ")):el("div",{class:"meta"},"Ready with what you have"),
      v?el("div",{class:"meta"},v==="yes"?"You'd go back":v==="maybe"?"Maybe another time":"Not your thing"):null,
      el("div",{class:"go"},el("button",{class:"btn small"+(miss.length?"":" primary"),type:"button",disabled:miss.length?"":null,onclick:()=>setCurrent(i.id)},"Try it today")));
    return t;
  }));
}
function renderTried(){
  const ents=Object.entries(state.interests);
  const box=$("tried");
  if(!ents.length){box.replaceChildren(el("p",{class:"sub"},"After a First Expedition, Wayfinder asks if you'd do it again. Your answers collect here, so your interests come from experience instead of guesswork."));return}
  const groups=[["yes","Keeps calling you"],["maybe","Maybe another time"],["no","Not your thing (for now)"]];
  box.replaceChildren(...groups.map(([k,l])=>{const items=ents.filter(e=>e[1]===k);if(!items.length)return null;
    return el("div",{class:"shelfgroup",style:"margin-bottom:10px"},el("span",{class:"mono"},l),el("div",{class:"shelf"},items.map(([t])=>{
      const name=TOPIC_NAMES[t]||(t.startsWith("curio:")?((state.curiosities.find(c=>"curio:"+c.id===t)||{}).text||"Something you wondered about"):t);
      const sel=el("select",{"aria-label":"Change how you feel about "+name,style:"width:auto;padding:4px 8px;font-size:14px"},
        el("option",{value:"yes"},name+": yes"),el("option",{value:"maybe"},name+": maybe"),el("option",{value:"no"},name+": not for me"),el("option",{value:""},name+": forget I tried"));
      sel.value=k;sel.addEventListener("change",()=>{if(sel.value)state.interests[t]=sel.value;else delete state.interests[t];save();renderAll()});return sel})))}));
}
let openStage=null;
function renderTrails(){
  const done=doneIds();
  $("trails").replaceChildren(...TRAILS.map(t=>{
    const nx=nextStage(t,done),started=trailStarted(t,done),v=state.interests[t.topic];
    const path=el("div",{class:"path"});
    t.stages.forEach((sid,i)=>{
      if(i>0)path.append(el("span",{class:"seglink"+(stageDone(t.stages[i-1],done)&&stageDone(sid,done)?" done":"")}));
      const isOpen=openStage&&openStage.t===t.id&&openStage.i===i;
      path.append(el("button",{class:"stop"+(stageDone(sid,done)?" done":i===nx?" next":""),type:"button","aria-expanded":String(!!isOpen),"aria-label":"Stop "+(i+1)+": "+(findIdea(sid)||{}).t,title:(findIdea(sid)||{}).t,onclick:()=>{openStage=isOpen?null:{t:t.id,i};renderTrails()}},String(i+1)));
    });
    let box=null;
    if(openStage&&openStage.t===t.id){const s=findIdea(t.stages[openStage.i]);const sid=s.id;const miss=s.needs.filter(n=>!owned().has(n));
      box=el("div",{class:"stagebox"},el("div",{class:"tt",style:"font-family:var(--f-display);font-weight:600"},"Stop "+(openStage.i+1)+" · "+s.t),
        el("div",{class:"sub"},s.why),el("div",{class:"mono"},fmtMins(s.mins)+(miss.length?" · needs "+miss.map(supplyName).join(", "):" · ready")),
        el("div",{style:"display:flex;gap:6px;flex-wrap:wrap"},
          el("button",{class:"btn small primary",type:"button",onclick:()=>setCurrent(sid)},"Do this today"),
          stageDone(sid,done)?el("button",{class:"btn small",type:"button",onclick:()=>{delete state.trailMarks[sid];save();renderTrails()}},state.trailMarks[sid]?"Undo":"Done already")
            :[el("button",{class:"btn small",type:"button",onclick:()=>{state.trailMarks[sid]="done";save();renderAll()}},"I've done this"),
              el("button",{class:"btn small",type:"button",onclick:()=>{state.trailMarks[sid]="skip";save();renderAll()}},"Skip this stop")]))}
    return el("div",{class:"trail",style:`--cat:${catVar(t.cat)}`},
      el("div",{class:"top"},el("h3",null,t.name+" Trail"),el("span",{class:"mono"},nx<0?"Walked the whole trail":started?"Next: stop "+(nx+1):v==="no"?"Not for now":"Not started")),
      el("p",{class:"sub"},t.blurb),path,box);
  }));
}
const allPlaces=()=>PLACES.concat(state.customPlaces);
function renderPlaces(){
  seg("placefilter",[["season","In season"],["all","All"],["someday","Someday"],["been","Been there"]],state.ui.placeFilter,v=>{state.ui.placeFilter=v;save();renderPlaces()});
  const sea=season(),f=state.ui.placeFilter;
  const stOf=id=>isObj(state.places[id])?state.places[id]:{};
  const list=allPlaces().filter(p=>{const st=stOf(p.id).status;
    if(f==="season")return p.seasons.includes("any")||p.seasons.includes(sea);if(f==="someday")return st==="someday";if(f==="been")return st==="been";return true});
  $("places").replaceChildren(...(list.length?list.map(p=>{
    const st=stOf(p.id);const cards=DECK.filter(c=>c.place===p.id);const shelf=owned();
    const goCard=cards.find(c=>c.cat==="wander"&&c.needs.every(n=>shelf.has(n))&&(!c.seasons||c.seasons.includes(sea)));
    const planCard=cards.find(c=>c.cat==="dream");
    const setSt=v=>{state.places[p.id]=Object.assign({},st,{status:st.status===v?"":v});save();renderPlaces()};
    return el("div",{class:"place"},
      el("div",{class:"top"},el("span",{class:"nm"},p.name),el("span",{class:"tag"+((p.seasons.includes(sea)||p.seasons.includes("any"))?" on":"")},(p.custom?"Yours · ":"")+placeKindLabel(p.kind)+" · "+(p.seasons.includes("any")?"any season":p.seasons.join(", ")))),
      p.note?el("div",{class:"sub"},p.note):null,
      st.note?el("div",{class:"sub",style:"font-style:italic"},st.note):null,
      el("div",{style:"display:flex;gap:6px;flex-wrap:wrap"},
        goCard?el("button",{class:"btn small primary",type:"button",onclick:()=>setCurrent(goCard.id)},"Go today"):null,
        planCard?el("button",{class:"btn small",type:"button",onclick:()=>setCurrent(planCard.id)},"Plan it"):null,
        el("button",{class:"btn small",type:"button","aria-pressed":String(st.status==="someday"),style:st.status==="someday"?"border-color:var(--accent);color:var(--accent)":"",onclick:()=>setSt("someday")},"Someday"),
        el("button",{class:"btn small",type:"button","aria-pressed":String(st.status==="been"),style:st.status==="been"?"border-color:var(--c-wander);color:var(--c-wander)":"",onclick:()=>setSt("been")},"Been there"),
        p.custom?el("button",{class:"btn small",type:"button",onclick:()=>removeItem("customPlaces",p,"Place removed.",renderPlaces)},"Remove"):null));
  }):[el("p",{class:"sub"},f==="season"?"Nothing listed for this season.":"Nothing here yet.")]));
}


$("firsts-more").addEventListener("click",()=>{allFirsts=!allFirsts;renderFirsts()});
