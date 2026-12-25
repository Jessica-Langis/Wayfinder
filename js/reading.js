"use strict";
// ================= READING =================
function spineColor(b){return SPINE_COLORS[hash(b.title)%SPINE_COLORS.length]}
// Rebuilding a list must not wipe what someone is half way through typing in it.
function keepTyped(box,rebuild){
  const typed=[...box.querySelectorAll("input[id],textarea[id]")].filter(i=>i.value!==i.defaultValue).map(i=>[i.id,i.value]);
  rebuild();
  for(const [id,v] of typed){const i=$(id);if(i)i.value=v}
}
function renderReading(){keepTyped($("nightstand"),buildReading)}
function buildReading(){
  const ns=$("nightstand");const rb=readingBooks();
  if(!rb.length)ns.replaceChildren(el("p",{class:"sub"},"No book on the nightstand. Add one below, or start one from Up next. While a book is here, Wayfinder counts \"a book in progress\" as on hand."));
  else ns.replaceChildren(...rb.map(b=>{
    if(bookEdit&&bookEdit.book===b)return bookEdit.node;
    const pct=b.pages?Math.round(100*(b.page||0)/b.pages):0;
    const pg=el("input",{type:"number",min:"0",max:b.pages||"",value:b.page||"",id:"pg-"+b.id,"aria-label":"Current page",style:"max-width:120px"});
    const qt=el("input",{type:"text",maxlength:"280",id:"qt-"+b.id,placeholder:"A line you want to keep"});
    const qp=el("input",{type:"number",min:"0",id:"qp-"+b.id,placeholder:"Page","aria-label":"Page of the line",style:"max-width:100px"});
    const bar=el("div",{class:"bar"},el("i"));bar.firstChild.style.width=pct+"%";
    return el("div",{class:"book"},el("div",null,el("div",{class:"tt"},b.title),b.author?el("div",{class:"au"},b.author):null),
      b.pages?el("div",null,bar,el("div",{class:"mono",style:"margin-top:4px"},`Page ${b.page||0} of ${b.pages} · ${pct}%`)):el("div",{class:"mono"},"Page "+(b.page||0)),
      el("div",{style:"display:flex;gap:8px;flex-wrap:wrap;align-items:center"},pg,
        el("button",{class:"btn small",type:"button",onclick:()=>{const p=parseInt(pg.value,10);if(p>=0){b.page=b.pages?Math.min(p,b.pages):p;if(b.pages&&b.page>=b.pages){b.status="done";b.finished=today()}pg.value=pg.defaultValue;save();renderAll()}}},"Update page"),
        el("button",{class:"btn small",type:"button",onclick:()=>{b.status="done";b.finished=today();if(b.pages)b.page=b.pages;save();renderAll();showShelfNote(b,null);toast("Finished. On the shelf it goes.")}},"Finished it")),
      (b.lines||[]).length?el("ul",{class:"quotes"},b.lines.map(l=>el("li",null,l.text,l.page?el("span",null,"p. "+l.page):null))):null,
      el("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},el("div",{style:"flex:1 1 220px;min-width:0"},qt),qp,
        el("button",{class:"btn small",type:"button",onclick:()=>{const t=qt.value.trim();if(!t)return;(b.lines=b.lines||[]).push({text:t.slice(0,280),page:qp.value||""});qt.value=qp.value="";save();renderReading()}},"Save line")),
      bookButtons(b));
  }));
  const done=state.books.filter(b=>b.status==="done");
  $("shelfCount").textContent=done.length?done.length+" finished":"";
  const spines=done.map(b=>{const h=Math.max(90,Math.min(145,70+(b.pages||250)/6));
    const s=el("button",{class:"spine",type:"button",title:b.title+(b.author?" by "+b.author:""),"aria-label":b.title},b.title);
    s.style.height=h+"px";s.style.setProperty("--spine",spineColor(b));
    s.addEventListener("click",()=>{const q=(b.lines||[])[Math.floor(Math.random()*((b.lines||[]).length||1))];showShelfNote(b,q)});return s});
  if(!spines.length)for(let k=0;k<5;k++){const g=el("div",{class:"spine ghost"},k===0?"Your first":"");g.style.height=(95+((k*23)%45))+"px";spines.push(g)}
  $("bookshelf").replaceChildren(...spines);
  const want=state.books.filter(b=>b.status==="want");
  $("wantList").replaceChildren(...(want.length?want.map(b=>bookEdit&&bookEdit.book===b?bookEdit.node:el("div",{class:"row-card"},el("div",null,el("div",{class:"need"},b.title),b.author?el("div",{class:"unl"},b.author):null),
    el("div",{class:"rowbtns"},el("button",{class:"btn small",type:"button",onclick:()=>{b.status="reading";b.page=b.page||0;save();renderAll()}},"Start reading"),
      bookButtons(b)))):[el("p",{class:"sub"},"Nothing queued. Add books you want to get to, including genres you've never tried.")]));
  const open=$("shelfnote"),shown=open&&state.books.find(b=>b.id===open.dataset.book);
  if(open&&(!shown||shown.status!=="done"))open.remove();
}
function showShelfNote(b,q){
  const old=$("shelfnote");if(old)old.remove();
  if(bookEdit&&bookEdit.book===b){const n=el("div",{class:"book",id:"shelfnote","data-book":b.id},bookEdit.node);$("bookshelf").after(n);return}
  $("bookshelf").after(el("div",{class:"book",id:"shelfnote","data-book":b.id},el("div",{class:"tt"},b.title),b.author?el("div",{class:"au"},b.author):null,
    el("div",{class:"mono"},b.finished?"Finished "+new Date(b.finished+"T12:00").toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"}):"Finished"),
    q?el("ul",{class:"quotes"},el("li",null,q.text,q.page?el("span",null,"p. "+q.page):null)):el("p",{class:"sub"},"No saved lines from this one."),
    el("div",{class:"fgroup"},el("span",{class:"mono"},"How was it? This tunes your suggestions"),
      el("div",{class:"seg",role:"group","aria-label":"Rate this book"},BOOK_RATES.map(([v,l])=>el("button",{type:"button","aria-pressed":String(b.rating===v),onclick:e=>{b.rating=b.rating===v?"":v;save();[...e.currentTarget.parentNode.children].forEach((x,i)=>x.setAttribute("aria-pressed",String(BOOK_RATES[i][0]===b.rating)))}},l)))),
    el("div",{class:"rowbtns"},el("button",{class:"btn small",type:"button",onclick:()=>{b.status="reading";save();renderAll()}},"Move back to the nightstand"),bookButtons(b))));
}

// Edit and remove, wherever a book is shown.
let bookEdit=null;
function bookButtons(b){return el("div",{class:"rowbtns"},
  el("button",{class:"btn small",type:"button","aria-label":"Edit "+b.title,onclick:()=>editBook(b)},"Edit"),
  el("button",{class:"btn small",type:"button","aria-label":"Remove "+b.title,onclick:()=>removeItem("books",b,"Book removed.",()=>{if(!state.current)draw();renderAll()})},"Remove"))}
function editBook(b){
  const title=el("input",{type:"text",id:"be-title",required:"",maxlength:100}),author=el("input",{type:"text",id:"be-author",maxlength:60}),pages=el("input",{type:"number",id:"be-pages",min:0,max:3000});
  title.value=b.title;author.value=b.author||"";pages.value=b.pages||"";
  const close=()=>{const inNote=!!$("shelfnote")&&b.status==="done";bookEdit=null;renderAll();if(inNote)showShelfNote(b,null)};
  const node=el("form",{class:"form",onsubmit:e=>{e.preventDefault();const t=title.value.trim();if(!t)return;
      b.title=t.slice(0,100);b.author=author.value.trim().slice(0,60);b.pages=Math.max(0,parseInt(pages.value,10)||0);if(b.pages&&b.page>b.pages)b.page=b.pages;
      save();close();toast("Book updated.")}},
    el("label",{class:"f",for:"be-title"},"Title",title),el("div",{class:"grid2"},el("label",{class:"f",for:"be-author"},"Author",author),el("label",{class:"f",for:"be-pages"},"Pages",pages)),
    el("div",{class:"next-step-buttons"},el("button",{class:"btn primary",type:"submit"},"Save"),el("button",{class:"btn",type:"button",onclick:close},"Cancel")));
  bookEdit={book:b,node};renderReading();if(b.status==="done")showShelfNote(b,null);title.focus();
}

// ================= READING: book finder (from the deployed version) =================
// Claude suggests five books from your taste: genres you picked, how you rated what you finished,
// what you said yes to and what you passed on. Without Claude, a small built-in list stands in.
const BOOK_RATES=[["loved","Loved it"],["liked","Liked it"],["meh","Not for me"]];
const GENRES=[["thriller","Thriller"],["action","Action"],["romance","Romance"],["antihero","Anti-heroes"],["romantasy","Romantasy"],["darkfantasy","Dark fantasy"],["mystery","Mystery"],["scifi","Sci-fi"]];
const LOCAL_BOOKS=[
  ["The Silent Patient","Alex Michaelides","","A painter shoots her husband and never speaks again. Her therapist is determined to find out why.",["thriller","mystery"]],
  ["Gone Girl","Gillian Flynn","","A wife vanishes on their anniversary, and nobody in this marriage is who they seem.",["thriller","antihero"]],
  ["The Housemaid","Freida McFadden","The Housemaid","A live-in maid with a past takes a job with a family whose secrets are darker than hers.",["thriller"]],
  ["Killing Floor","Lee Child","Jack Reacher","A drifter and ex-military cop gets arrested in a small Georgia town, and the town regrets it.",["action","thriller"]],
  ["I Am Pilgrim","Terry Hayes","","A retired intelligence agent hunts a lone terrorist across half the world.",["action","thriller"]],
  ["The Bourne Identity","Robert Ludlum","Jason Bourne","A man is pulled from the sea with no memory and a bank account number under his skin.",["action","thriller"]],
  ["Darkly Dreaming Dexter","Jeff Lindsay","Dexter","A blood-spatter analyst who's also a serial killer, with a very strict code.",["antihero","thriller"]],
  ["You","Caroline Kepnes","You","A charming bookstore clerk narrates his obsession with a customer, and he's very persuasive.",["antihero","thriller"]],
  ["Vicious","V.E. Schwab","Villains","Two college friends give themselves powers and become sworn enemies. Neither one is the good guy.",["antihero","action","scifi"]],
  ["Six of Crows","Leigh Bardugo","Six of Crows","A crew of criminals takes on an impossible heist for a fortune.",["antihero","action","darkfantasy"]],
  ["The Cruel Prince","Holly Black","The Folk of the Air","A mortal girl raised in the faerie court schemes her way toward power, and toward a cruel prince.",["antihero","romantasy","darkfantasy"]],
  ["Fourth Wing","Rebecca Yarros","The Empyrean","A war college for dragon riders, where cadets die and enemies get very close.",["romantasy","romance","action"]],
  ["A Court of Thorns and Roses","Sarah J. Maas","A Court of Thorns and Roses","A huntress kills a wolf in the woods and is dragged into a faerie lord's court as payment.",["romantasy","romance"]],
  ["Throne of Glass","Sarah J. Maas","Throne of Glass","A young assassin fights her way out of a prison mine by competing to become the king's champion.",["antihero","action","romantasy"]],
  ["Red Rising","Pierce Brown","Red Rising","A miner infiltrates the ruling caste of a brutal future society to tear it down from inside.",["action","scifi"]],
  ["Mistborn: The Final Empire","Brandon Sanderson","Mistborn","A street thief joins a crew planning to overthrow an immortal emperor.",["action","darkfantasy"]],
  ["Ninth House","Leigh Bardugo","Alex Stern","A survivor who can see ghosts polices the secret societies at Yale.",["darkfantasy","mystery","antihero"]],
  ["The Bridge Kingdom","Danielle L. Jensen","The Bridge Kingdom","A princess trained as a spy marries the enemy king she's been sent to destroy.",["romantasy","romance","antihero"]],
  ["Kingdom of the Wicked","Kerri Maniscalco","Kingdom of the Wicked","A witch summons a prince of hell to avenge her murdered twin.",["romantasy","romance","antihero"]],
  ["Twisted Love","Ana Huang","Twisted","A cold, guarded man agrees to look after his best friend's sister.",["romance"]],
  ["Things We Never Got Over","Lucy Score","Knockemout","A runaway bride lands in a small town with a very grumpy barber.",["romance"]],
  ["The Love Hypothesis","Ali Hazelwood","","A grad student fake-dates the department's most intimidating professor.",["romance"]],
  ["Powerless","Lauren Roberts","Powerless","An ordinary girl hiding among people with powers is thrown into deadly trials beside the prince.",["romantasy","romance","action"]],
  ["The Girl with the Dragon Tattoo","Stieg Larsson","Millennium","A disgraced journalist and a ferocious hacker dig into a decades-old disappearance.",["thriller","mystery","antihero"]],
  ["The Thursday Murder Club","Richard Osman","Thursday Murder Club","Four retirees who meet to discuss cold cases get a fresh murder of their own.",["mystery"]],
  ["The Woman in Cabin 10","Ruth Ware","","A travel journalist on a small luxury cruise sees a woman thrown overboard. Nobody is missing.",["thriller","mystery"]],
  ["Dark Matter","Blake Crouch","","A physics teacher is kidnapped and wakes up in a life he didn't choose.",["thriller","scifi"]]
];
const normT=t=>(t||"").toLowerCase().replace(/^(the|a|an) /,"").replace(/[^a-z0-9]+/g," ").trim();
function knownTitles(){return new Set(state.books.map(b=>normT(b.title)).concat(state.bookNo.filter(isObj).map(b=>normT(b.title))))}
function localSuggest(){
  const want=new Set(state.bookPrefs.genres),known=knownTitles(),shown=new Set(state.bookSuggest.map(b=>normT(b.title)));
  let pool=LOCAL_BOOKS.filter(b=>!known.has(normT(b[0]))&&!shown.has(normT(b[0]))&&(!state.bookPrefs.series||b[2]));
  pool=pool.map(b=>({b,score:b[4].filter(g=>want.has(g)).length+Math.random()*0.9})).filter(x=>!want.size||x.score>=1).sort((a,b)=>b.score-a.score);
  return pool.slice(0,5).map(({b})=>({title:b[0],author:b[1],series:b[2],pitch:b[3],why:""}));
}
function tasteProfile(){
  const fmt=b=>b.title+(b.author?" by "+b.author:"");
  const done=state.books.filter(b=>b.status==="done");
  const by=r=>done.filter(b=>b.rating===r).map(fmt);
  return {genres:state.bookPrefs.genres.map(g=>(GENRES.find(x=>x[0]===g)||[g,g])[1]),
    loved:by("loved"),liked:by("liked"),meh:by("meh"),unrated:done.filter(b=>!b.rating).map(fmt),
    queued:state.books.filter(b=>b.status!=="done").map(fmt),no:state.bookNo.filter(isObj).map(fmt)};
}
let findCtl=null;
async function runFinder(){
  const btn=$("findGo"),st=$("findStatus");
  const local=()=>{const list=localSuggest();state.bookSuggest=list;return list};
  if(!sampleFn){const l=local();st.textContent=l.length?"From Wayfinder's built-in list of "+LOCAL_BOOKS.length+" books.":"You've been through all "+LOCAL_BOOKS.length+" books on the built-in list that match. Try other genres.";save();renderFinder();return}
  btn.disabled=true;st.textContent="Looking through the stacks…";
  if(findCtl)findCtl.abort();findCtl=new AbortController();
  const tp=tasteProfile(),L=a=>a.length?a.slice(0,40).join("; "):"none yet";
  const prompt=`You recommend novels to one reader who reads for fun to recharge, mostly fiction.
Genres they want right now: ${tp.genres.join(", ")||"anything in thriller, action, romance or anti-hero fiction"}.
Books they loved: ${L(tp.loved)}
Books they liked: ${L(tp.liked)}
Books they finished and didn't care for: ${L(tp.meh)}
Finished, not rated: ${L(tp.unrated)}
Already reading or on their list (never suggest these): ${L(tp.queued)}
Suggestions they turned down (never suggest these, and steer away from what they have in common): ${L(tp.no)}
Suggest exactly 5 real, published novels you are confident exist, with the correct author. ${state.bookPrefs.series?"Every pick must be book one of a series with at least three books already published.":"Mix standalones with first books of series."} Favor books close to what they loved; vary authors.
Reply with JSON only: an array of 5 objects with keys "title", "author", "series" (series name, or "" if standalone), "pitch" (one spoiler-free sentence), "why" (under 15 words: why it fits this reader).`;
  try{
    const out=await sampleFn.json(prompt,{modelTier:"quick",signal:findCtl.signal,cache:false});
    const known=knownTitles();
    const s=v=>typeof v==="string"?v.trim():"";
    const list=(Array.isArray(out)?out:(out&&(out.books||out.suggestions))||[]).map(x=>x&&typeof x==="object"?{title:s(x.title).slice(0,100),author:s(x.author).slice(0,60),series:s(x.series).slice(0,60),pitch:s(x.pitch).slice(0,240),why:s(x.why).slice(0,120)}:null)
      .filter(x=>x&&x.title&&!known.has(normT(x.title))).slice(0,5);
    if(!list.length)throw {code:"empty"};
    state.bookSuggest=list;st.textContent="";
  }catch(err){
    if(err&&err.code==="aborted")return;
    local();
    st.textContent=err&&err.code==="not_granted"?"Using the built-in list. Allow \"Ask Claude\" in the page's permissions for picks tuned to you.":err&&err.code==="rate_limited"?"Claude is busy, so these are from the built-in list. Try again in a bit.":"Couldn't reach Claude, so these are from the built-in list.";
  }finally{btn.disabled=false}
  save();renderFinder();
}
function answerSuggestion(x,yes){
  state.bookSuggest=state.bookSuggest.filter(b=>b!==x);
  if(yes){state.books.push({id:uid("b"),title:x.title,author:x.author,pages:0,page:0,status:"want",lines:[],finished:"",added:today(),series:x.series||""});toast("Added to Up next.")}
  else{state.bookNo.unshift({title:x.title,author:x.author});state.bookNo=state.bookNo.slice(0,200);toast("Noted. Fewer like that.")}
  save();renderAll();
}
function renderFinder(){
  const p=state.bookPrefs,gs=new Set(p.genres);
  $("genreTogs").replaceChildren(...GENRES.map(([k,l])=>el("button",{class:"tog",type:"button","aria-pressed":String(gs.has(k)),onclick:()=>{p.genres=gs.has(k)?p.genres.filter(x=>x!==k):p.genres.concat(k);save();renderFinder()}},l)));
  $("seriesSeg").replaceChildren(...[[false,"Any book"],[true,"Series starters"]].map(([v,l])=>el("button",{type:"button","aria-pressed":String(!!p.series===v),onclick:()=>{p.series=v;save();renderFinder()}},l)));
  const rated=state.books.filter(b=>b.rating).length;
  $("finderCount").textContent=rated||state.bookNo.length?`${rated} rated · ${state.bookNo.length} passed`:"";
  const box=$("suggestions");
  if(!state.bookSuggest.length){box.replaceChildren();return}
  box.replaceChildren(...state.bookSuggest.map(x=>el("div",{class:"sugg"},
    el("div",null,el("div",{class:"tt"},x.title),el("div",{class:"au"},[x.author?"by "+x.author:"",x.series?"Book 1 of "+x.series:"Standalone"].filter(Boolean).join(" · "))),
    x.pitch?el("p",{class:"sub",style:"margin:0"},x.pitch):null,
    x.why?el("div",{class:"why"},x.why):null,
    el("div",{class:"acts"},
      el("button",{class:"btn primary small",type:"button",onclick:()=>answerSuggestion(x,true)},"Interested"),
      el("button",{class:"btn small",type:"button",onclick:()=>answerSuggestion(x,false)},"Not for me")))));
}
function openFinder(series){
  if(series){state.bookPrefs.series=true;save()}
  renderFinder();go("reading");setTimeout(()=>$("finder").scrollIntoView({behavior:"smooth"}),60);
}

$("findGo").addEventListener("click",runFinder);

