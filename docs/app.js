"use strict";

const el = id=>document.getElementById(id);
const esc = text=>String(text).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const normalized = text=>text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const active = ()=>location.hash.slice(1).split(/[/?]/)[0] || "start";
const filters = [
  ["Všechny endpointy",()=>true],["V Python API",r=>r.implemented],["Pouze v dokumentaci",r=>!r.implemented],
  ["Testováno autorem",r=>r.author],["Neověřený popis AI",r=>!r.author],
  ["Živě měřeno",r=>r.s4||r.s5],["Bez živého měření",r=>!r.s4&&!r.s5],
  ["Čtení",r=>r.type==="Čtení"],["Operace se změnou",r=>r.type!=="Čtení"]
];
el("filter").innerHTML=filters.map(([label,fn],i)=>`<option value="${i}">${label} (${endpoints.filter(fn).length})</option>`).join("");

function byGroup(rows,section) {
  // Pořadí skupin určuje první shoda, stejně jako při otevření klávesou Enter.
  return [...new Set(rows.map(r=>r.group))].map(group=>{
    const items=rows.filter(r=>r.group===group);
    return items.length?section(group,items):"";
  }).join("");
}

const empty='<p>Žádná shoda. Zkus třeba „obědy“, „moje objednávky“ nebo zruš filtry.</p>';
function listing() {
  const shown=matches();
  const filtered=Boolean(el("search").value || el("filter").selectedIndex);
  const help=matchingGuide();
  el("reset").hidden=!filtered;
  el("count").textContent=filtered?`Endpointy ${shown.length} z ${endpoints.length}`:`Endpointy (${shown.length})`;
  const list=byGroup(shown,(group,items)=>{
    const current=items.some(r=>r.path===active());
    return `<details ${filtered||current?"open":""}>
      <summary>${group}<span>${items.length}</span></summary>
      ${items.map(r=>`<a href="#${r.path}" ${active()===r.path?'aria-current="page"':''}>
        ${r.title}<code translate="no">${r.path}</code></a>`).join("")}
    </details>`;
  });
  el("list").innerHTML=help+list||empty;
  el("list").scrollTop=0;
  if(el("catalog")) {
    el("catalog").innerHTML=catalog(shown,filtered,help);
  }
}

function updateSearch() {
  listing();
  if(active()==="prehled"){
    const params=new URLSearchParams();
    if(el("search").value) params.set("q",el("search").value);
    if(el("filter").selectedIndex) params.set("filtr",el("filter").value);
    history.replaceState(null,"","#prehled"+(params.toString()?"?"+params:""));
    window.scrollTo(0,0);
  }
}

function resetSearch() {
  el("search").value="";
  el("filter").selectedIndex=0;
  updateSearch();
  focusSearch();
}

function panel(title,object,row) {
  const text=esc(JSON.stringify(object,null,2)).replace(/"([^"\\]|\\.)*"(?=:)|"([^"\\]|\\.)*"|\b(?:true|false|null|\d+)\b/g,
    (part,key,val,offset,input)=>`<span class="${input[offset+part.length]===":"?"key":part[0]==='"'?"string":"literal"}">${part}</span>`);
  return codePanel(title,text,"JSON",row);
}
function codePanel(title,text,format,row) {
  return `<div class="panel"><div class="bar">${title}<button class="copy" aria-label="Kopírovat ${format} – ${title}">Kopírovat</button></div>
    ${row?`<div class="base" translate="no"><strong>${webMethod(row)||row.query}</strong> ${base}<wbr><b>${row.path}</b></div>`:""}<pre tabindex="0" translate="no">${text}</pre></div>`;
}
function status(s) {
  const label={OK:"Úspěch",část:"Dílčí chyba",35:"Chyba 35",3002:"Chyba 3002"};
  return `<span class="tag ${s==="OK"?"ok":s?"warn":""}">${label[s]||"Neměřeno"}</span>`;
}
const demoInfo = '<p>Nemáš účet? <a href="https://www.strava.cz/strava/Stravnik/Demo">Vytvoř si demo účet</a> pro jídelnu <code>0000</code>. Na začátku každého měsíce se demo účty mažou.</p>';
function method(r) {
  const http=webMethod(r) || r.query;
  const evidence=r.s4||r.s5;
  const i=endpoints.indexOf(r);
  const pager=(item,prefix)=>item?`<a href="#${item.path}">${prefix} ${item.title}</a>`:"<span></span>";
  return `<div class="crumb"><a href="#prehled">Endpointy</a><span>/</span>${r.group}</div>
    <div class="split"><div><h1>${r.title}</h1>
    ${!r.author ? '<div class="notice ai-warning" role="note"><strong>Tento popis vytvořila AI.</strong> Informace o endpointu nejsou ověřené.</div>' : ""}
    <div class="route"><span class="tag ${http.toLowerCase()}">${http}</span><code class="path" translate="no">/api/${r.path}</code></div>
    <p>${r.description}</p>
    ${["login","logOut","nactiVlastnostiPA"].includes(r.path)?'<p><a href="#relace">Jak používat SID a cookies</a></p>':""}
    ${r.path==="objednavky"?'<p><a href="#pruvodce/objednane">Jak vybrat jídla pro konkrétní den</a></p>':""}
    ${["login","jidelnickyPage"].includes(r.path) ? demoInfo : ""}
    <div class="tags"><span class="tag version">${r.version}</span><span class="tag ${r.type==="Čtení"?"":"warn"}">${r.type}</span>
    ${implementation(r)} ${origin(r)}</div>
    ${r.type==="Zápis"?'<div class="notice">Tato operace může změnit data nebo odeslat zprávu. Ukázka nic neodesílá.</div>':""}
    <nav class="jump" aria-label="Na této stránce">
      <a href="#${r.path}/parametry">Parametry</a><a href="#${r.path}/odpoved">Odpověď</a><a href="#${r.path}/ukazky">Ukázky JSON</a>
    </nav>
    <h2 id="parametry" tabindex="-1">Parametry požadavku</h2>
    <table class="params"><thead><tr><th>Pole</th><th>Význam</th></tr></thead><tbody>
    ${r.params.split(" ").map(k=>`<tr><td><code>${k}</code></td><td>${fields[k]}</td></tr>`).join("")}</tbody></table>
    <p class="meta">Uvedená pole závisí na variantě volání. Povinnost všech polí nebyla ověřena.</p>
    <h2 id="odpoved" tabindex="-1">Odpověď</h2><p>${r.returns}</p>
    ${notes[r.path] ? `<p>${notes[r.path]}</p>` : ""}
    <div class="evidence"><h3>${evidence?"Živé měření · 21. 12. 2026":"Poznatky z webové aplikace"}</h3>
    <div class="bar">Stravné 4.51 ${status(r.s4)}</div><div class="bar">Stravné 5.15 ${status(r.s5)}</div>
    <p class="meta">${evidence?"Měřeno přes "+r.query+". ":""}${r.path==="jidelnicky"?"Zdroj je původní klient.":"Web používá POST."} <a href="#verze/zdroj">Jak číst výsledky</a></p></div></div>
    <div class="samples"><h2 id="ukazky" tabindex="-1">Ukázky JSON</h2>${panel("Tělo požadavku"+(["saveOrders","ulozNastaveniKlienta"].includes(r.path)?" · S5":""),sample(r),r)}
    ${r.path==="saveOrders"?panel("Tělo požadavku · S4",s4OrderSample(r)):""}
    ${r.path==="objednavky"?panel("S4.51 · výřez řádku z dema · 22. 12. 2026",{datum:"22.12.2026",druh:"4",cena:"25.00",pocet:0}):""}
    ${r.path in examples?panel(r.path==="qr"?"HTTP 555 · výřez chyby":r.path==="objednavky"?"S5 · modelová odpověď":"Příklad odpovědi", examples[r.path]):""}
    <p class="meta">Ukázky JSON jsou zkrácené. Hodnoty v lomených závorkách jsou zástupné. ${r.path==="qr"?"Chyba pochází ze skutečné odpovědi.":r.path==="objednavky"?"Výřez S4 pochází z dema. Ukázka S5 je modelová.":r.path in examples?"Data v příkladu jsou modelová.":"Chybí spolehlivý vzorek návratových dat."}</p></div></div>
    <div class="pager">${pager(endpoints[i-1],"←")}${pager(endpoints[i+1],"→")}</div>`;
}
function implementation(r) {
  return r.implemented?'<span class="tag ok">V Python API</span>':'<span class="tag">Pouze v dokumentaci</span>';
}
function origin(r) {
  return r.author?'<span class="tag">Testováno autorem</span>':'<span class="tag warn">Neověřený popis AI</span>';
}

const tasks=[
  ["zarAMesta","Najít jídelnu",'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>'],
  ["login","Přihlásit se do jídelny",'<path d="M14 4h6v16h-6M3 12h12m-5-5 5 5-5 5"/>'],
  ["objednavky","Zobrazit vlastní objednávky",'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4"/>'],
  ["platby","Zjistit stav konta",'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>'],
  ["messagesGetList","Načíst zprávy",'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>'],
  ["s4Polozky","Zjistit verzi jídelny",'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>']
];

// Popisky úloh jsou součástí indexu přímo, aby hledání odpovídalo textu úvodu.
const aliases={
  jidelnickyPage:"menu nabídka jídla oběd obědy obědů dnešní dnes zítra bez účtu bez přihlášení co je k obědu jídelní lístek",
  zarAMesta:"hledat vyhledat vyhledávání číslo jídelny jídelna škola podle města",
  s4Polozky:"verze systému stravné číslo verze směrování",
  login:"přihlásit přihlásím přihlášení přihlásit se do účtu získat sid cookies",
  logOut:"odhlásit se odhlásím odhlášení z účtu ukončit relaci zrušit sid",
  objednavky:"moje mé svoje vlastní objednávky objednávek objednaná jídla jídlo objednané obědy objednáno co mám objednané porce na dnes zítra",
  platby:"zůstatek zůstatku kredit kreditu peníze kolik mám na účtu konto platby",
  qr:"qr kód platba platbu zaplatit dobít kredit",
  messagesGetList:"moje zprávy zpráv z jídelny jídelna zobrazit přečíst doručená pošta inbox",
  messagesGetAmount:"počet nepřečtených zpráv",
  vydej:"vyzvednuté vydané obědy výdej odebraná jídla",
  pridejJidloS5:"objednat odhlásit přihlásit zrušit oběd obědy jídlo změnit počet porcí",
  userInfo:"můj účet profil údaje o účtu",
  saveOrders:"uložit potvrdit odeslat objednávky",
  resetMail:"zapomenuté heslo zapomněl jsem heslo obnovit heslo"
};
const taskTitles=new Map(tasks.map(([path,title])=>[path,title]));
const searchIndex=endpoints.map(row=>{
  const {path,title,group,description,returns,version,params,type}=row;
  const label=normalized([path,title,taskTitles.get(path)].join(" "));
  const names=label+" "+normalized(aliases[path]||"");
  return {row,label,names,text:normalized([names,group,description,returns,version,params,type].join(" "))};
});

function matchingGuide() {
  if(el("filter").selectedIndex) return "";
  const q=normalized(el("search").value.trim()).replace(/[?!.,]+$/,"");
  if(["pruvodce","jak zacit","integrace","pruvodce integraci","integrace krok za krokem","priklad","python"].includes(q))
    return '<a class="guide-result" href="#pruvodce">Integrace krok za krokem</a>';
  if(["sid","cookie","cookies","relace","session","hlavicky","prihlaseni a relace","prihlaseni, cookies a relace"].includes(q))
    return '<a class="guide-result" href="#relace">Přihlášení, cookies a relace</a>';
  return "";
}

function matches() {
  const q=normalized(el("search").value.trim().replace(/^(https?:\/\/app\.strava\.cz)?\/api\//i,""))
    .replace(/[?!.,]+$/,"").replace(/\s+/g," ");
  const allowed=filters[el("filter").value][1];
  if(!q) return endpoints.filter(allowed);
  const exact=endpoints.find(r=>normalized(r.path)===q);
  if(exact) return allowed(exact)?[exact]:[];

  const words=q.split(" ").filter(w=>!["jak","kde","si","se","chci","muzu","do","na","v","je","k","najdu","zjistim"].includes(w));
  const contains=text=>words.length && words.every(w=>text.includes(w));
  const direct=[], related=[], other=[];
  for(const {row,label,names,text} of searchIndex){
    if(!allowed(row)) continue;
    if(label.includes(q)) direct.push(row);
    else if(names.includes(q) || contains(names)) related.push(row);
    else if(text.includes(q) || contains(text)) other.push(row);
  }
  return [...direct,...related,...other];
}
function start() {
  const first=endpoints.find(r=>r.path==="login");
  return `<div class="overview start">
    <h1>Strava.cz API</h1>
    <p class="lead">Neoficiální dokumentace HTTP rozhraní pro školní jídelny Strava.cz.</p>
    <section class="intro">
      <div>
        <h2>Jak načíst vlastní objednávky</h2>
        <p>Přihlas se do jídelny a načti objednávky na vybraný den. S platným SID můžeš přihlášení přeskočit.</p>
        <div class="intro-links">
          <a class="primary" href="#pruvodce">Průvodce integrací <span aria-hidden="true">→</span></a>
          <a href="#jidelnickyPage">Veřejný jídelníček bez účtu</a>
        </div>
      </div>
      ${panel("Tělo požadavku",sample(first),first)}
    </section>
    <div class="bar tasks-heading"><h2>Časté úlohy</h2><a href="#prehled">Všechny endpointy (${endpoints.length})</a></div>
    <div class="tasks">${tasks.map(([path,title,icon])=>`<a href="#${path}">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>
      <span>${title}<code translate="no">${path}</code></span></a>`).join("")}
    </div>
    <h2>Jak začít s integrací</h2>
    <p><a href="#pruvodce">Integrace krok za krokem</a> · Od přihlášení k vlastním objednávkám včetně ukázky v Pythonu.</p>
    <p><a href="#relace">Přihlášení, cookies a relace</a> · Kdy stačí stejné SID a kdy se odhlásit.</p>
    <p><a href="http.txt">HTTP a curl</a> · První volání v terminálu a ověření výsledku.</p>
    <p><a href="llms.txt">Knihovna pro Python</a> · Příklady přihlášení, čtení dat a seznam metod.</p>
    ${demoInfo}
  </div>`;
}

function catalog(shown,filtered,help) {
  const summary=filtered?`<div class="bar"><span>Endpointy ${shown.length} z ${endpoints.length} · ${esc(el("search").value)} ${el("filter").selectedIndex?filters[el("filter").value][0]:""}</span>
    <button class="clear">Zrušit filtry</button></div>`:"";
  return summary+(help+byGroup(shown,(group,items)=>`<section class="group"><h2>${group}</h2>
    ${items.map(r=>`<a href="#${r.path}"><span>${r.title}<code translate="no">/api/${r.path}</code></span>
      <span class="tags"><span class="tag ${r.type==="Čtení"?"":"warn"}">${r.type}</span>${implementation(r)}${origin(r)}</span>
    </a>`).join("")}</section>`)||empty);
}

function overview() {
  return `<div class="overview"><h1>Endpointy</h1>
    <p>Vyber operaci pro zobrazení parametrů a ukázek JSON. Hledej podle úlohy, cesty nebo parametru. Zkus třeba „moje objednávky“ nebo „zůstatek“.</p>
    <div id="catalog"></div></div>`;
}
function versions(){
  return `<div class="overview"><h1>Verze a chyby</h1>
  <nav class="jump" aria-label="Na této stránce">
    <a href="#verze/verze-jidelny">Zjištění verze</a><a href="#verze/typy">Formáty dat</a>
    <a href="#verze/rozdily">S4 a S5</a><a href="#verze/zdroj">Ověření</a><a href="#verze/chyby">Chybové kódy</a>
  </nav>
  <h2 id="verze-jidelny" tabindex="-1">Jak zjistit verzi</h2>
  <p>V odpovědi <a href="#s4Polozky">s4Polozky</a> hledej verze[0] a urlwsdl_s[0]. Na S4 je směrování zpravidla prázdné. U S5 může <a href="#verzeS5">verzeS5</a> rozlišit aplikaci jídelny a verzi služby. Při měření šlo o 5.15H a 5.16.2.1.</p>
  <h2 id="typy" tabindex="-1">Typy a formáty data</h2>
  <p>V řádcích <a href="#objednavky">objednávek</a> najdeš například <code>22.12.2026</code>. Pro <a href="#orderModalDetails">detail jídla</a>, <a href="#objednejDenS5">změnu dne</a> a <a href="#poctyJidel">počty jídel</a> pošli text <code>2026-12-22</code>. Pro <a href="#historieKlienta">historii</a> použij první den měsíce <code>2026-12-01</code>. Přijetí jiných formátů nemáme ověřené.</p>
  <p>Číslo jídelny ponech jako text včetně počátečních nul. Příznaky účtu mohou být čísla i text. U hodnot 0 a 1 výslovně porovnej s <code>1</code> nebo <code>"1"</code>. V ukázce S5 nemají časy uzávěrek údaj o časovém pásmu.</p>
  <h2 id="rozdily" tabindex="-1">Co se mezi verzemi mění</h2>
  <p>Na S4 vybíráš řádek podle <code>datum</code> a <code>druh</code>. Na S5 předej <code>veta</code> z aktuální nabídky do <a href="#pridejJidloS5">změny jídla</a>. Pro celý den použij <a href="#objednejDenS5">změnu dne</a>.</p>
  <p><b>S4</b> připravuje změny objednávek v prohlížeči a posílá je hromadně přes <a href="#saveOrders">saveOrders</a> jako escapované XML. S5 mění položky postupně na serveru a ukládá je s xml nastaveným na null.</p>
  <p>Web kontroluje verzi 5.13 u <a href="#zmenJazyk">změny jazyka</a>. Starší dokumentace uvádí burzu od 5.14. Přesná dolní hranice burzy nebyla ověřena. Údaje poskytuje <a href="#objednavky">objednavky</a>. Podpora závisí i na účtu a konkrétním jídle.</p>
  <p>PA označuje osobní účet pro více jídelen, Patron režim oprávněného zástupce. Nejde o čísla verzí. „Neurčeno“ znamená, že nemáme podklad pro určení minimální verze.</p>
  <h2 id="zdroj" tabindex="-1">Zdroj a ověření</h2>
  <p>Podkladem jsou skripty <a href="https://app.strava.cz/">webového klienta</a> načtené 21. 12. 2026 a starší cesta /api/jidelnicky. Katalog pokrývá nalezené cesty. Neznámé nebo neveřejné funkce serveru mohou chybět.</p>
  <p><b>Testováno autorem</b> označuje cesty, které autor osobně vyzkoušel. K původním cestám z knihovny 2.6 přibyly jidelnickyPage a verzeS5, obě úspěšně ověřené na Stravném 5.15. Značka sama o sobě nezaručuje úspěch volání. U saveOrders z toho nevyplývá ověření S4.</p>
  <p><b>Živé měření</b> provedl asistent na dvou jídelnách. „Neměřeno“ zahrnuje i předem přeskočená volání. „Dílčí chyba“ znamená, že jeden objekt v úspěšné odpovědi obsahoval chybu. Zápisy do objednávek a nastavení jsme neprováděli.</p>
  <p>Web posílá JSON metodou POST. U některých cest bylo změřeno GET s JSON tělem mimo prohlížeč. Tyto výsledky nelze přenášet mezi metodami automaticky. SID, cookies a osobní údaje nepatří do sdílených výpisů.</p>
  <h2 id="chyby" tabindex="-1">Chybová odpověď</h2><p>Kontroluj HTTP status i JSON. Součástí chyby bývá state rovno error, number a message. Objevuje se i HTTP 555. Kód může být vnořený, například v hodnoceni u detailu jídla.</p>
  <table><thead><tr><th>Kód</th><th>Význam v pozorovaném kontextu</th></tr></thead><tbody>
  ${errors.map(([n,t])=>`<tr><td>${n}</td><td>${t}</td></tr>`).join("")}</tbody></table></div>`;
}
const mobile=matchMedia("(max-width:860px)");
const drawer=el("drawer");
function openSearch() {
  if(!mobile.matches || drawer.open) return;
  drawer.append(el("explorer"));
  drawer.showModal();
  revealCurrent();
}
function focusSearch(){
  openSearch();
  el("search").focus();
}
function revealCurrent(){
  el("list").querySelector("[aria-current]")?.scrollIntoView({block:"nearest"});
}
drawer.addEventListener("close",()=>{
  if(!drawer.open) el("sidebar").append(el("explorer"));
});
drawer.addEventListener("click",event=>{
  if(event.target===drawer) drawer.close();
});
mobile.addEventListener("change",()=>drawer.close());
el("menu").onclick=focusSearch;
el("close").onclick=()=>drawer.close();
el("search").addEventListener("input",updateSearch);
el("filter").addEventListener("change",updateSearch);
el("reset").onclick=resetSearch;
el("list").addEventListener("click",event=>{
  if(event.target.closest("a")) drawer.close();
});
document.addEventListener("keydown",event=>{
  if(event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  if(event.key==="/" && event.target!==el("search")){
    event.preventDefault();
    focusSearch();
  }
  if(event.key==="Enter" && event.target===el("search")) el("list").querySelector(".guide-result, details[open] a")?.click();
});

function focusContent(){
  const section=location.hash.split("/")[1];
  const heading=section ? el(section) : null;
  if(heading?.matches("main h2[id]")){
    heading.focus({preventScroll:true});
    heading.scrollIntoView();
    return;
  }
  el("content").focus({preventScroll:true});
  window.scrollTo(0,0);
}

const pages=new Map([["start",start],["pruvodce",guide],["relace",sessions],["prehled",overview],["verze",versions]]);
function render(event){
  const row=endpoints.find(r=>r.path===active());
  const page=row?"prehled":pages.has(active())?active():"start";
  document.querySelectorAll("header nav a").forEach(a=>{
    if(a.hash==="#"+page) a.setAttribute("aria-current",row?"location":"page");
    else a.removeAttribute("aria-current");
  });
  if(!row){
    const params=new URLSearchParams(page==="prehled"?location.hash.split("?")[1]:"");
    el("search").value=params.get("q")||"";
    el("filter").value=params.get("filtr")||"0";
    if(el("filter").selectedIndex<0) el("filter").selectedIndex=0;
  }
  const main=el("content");
  main.innerHTML=(row?method(row):pages.get(page)())+
    '<footer>Neoficiální dokumentace · Stav k 22. 12. 2026 · <a href="http.txt">Návod pro HTTP</a> · <a href="llms.txt">Pro AI agenty</a> · <a href="endpoints.json">HTTP katalog (JSON)</a></footer>';
  document.title=(page==="start"?"Úvod":main.querySelector("h1").textContent)+" · Strava.cz API";
  drawer.close();
  listing();
  revealCurrent();
  const previous=history.state?.endpoint;
  const result=previous && Array.from(main.querySelectorAll("#catalog a")).find(a=>a.hash===previous);
  if(result){
    result.focus({preventScroll:true});
    result.scrollIntoView({block:"center"});
  } else if(event || location.hash.includes("/")) focusContent();
}

document.addEventListener("click",event=>{
  const link=event.target.closest("a");
  if(!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  // Při návratu přes historii obnov také vybraný řádek dlouhého katalogu.
  if(link.closest("#catalog")) history.replaceState({endpoint:link.hash},"");
  if(link.hash==="#content" || link.href===location.href){
    event.preventDefault();
    if(link.hash==="#content") el("content").focus();
    else focusContent();
  }
});
el("content").addEventListener("click",async event=>{
  if(event.target.closest(".clear")) resetSearch();
  const button=event.target.closest(".copy");
  if(!button)return;
  const pre=button.closest(".panel").querySelector("pre");
  try {await navigator.clipboard.writeText(pre.textContent);button.textContent="Zkopírováno";}
  catch {window.getSelection().selectAllChildren(pre);button.textContent="Označeno ke kopírování";}
  el("feedback").textContent=button.textContent;
  setTimeout(()=>{button.textContent="Kopírovat";el("feedback").textContent="";},1800);
});
window.addEventListener("hashchange",render);
render();
