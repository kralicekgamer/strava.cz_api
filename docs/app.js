"use strict";

const el = id=>document.getElementById(id);
const esc = text=>String(text).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const normalized = text=>text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const active = ()=>location.hash.slice(1) || "jidelnickyPage";
const groups = [...new Set(endpoints.map(r=>r.group))];
const filters = [
  ["Všechny endpointy",()=>true],["V Python API",r=>r.implemented],["Pouze v dokumentaci",r=>!r.implemented],
  ["Člověk",r=>r.author],["AI",r=>!r.author],
  ["Živě měřeno",r=>r.s4||r.s5],["Bez živého měření",r=>!r.s4&&!r.s5],
  ["Čtení",r=>r.type==="Čtení"],["Operace se změnou",r=>r.type!=="Čtení"]
];
el("filter").innerHTML=filters.map(([label,fn],i)=>`<option value="${i}">${label} (${endpoints.filter(fn).length})</option>`).join("");
function listing() {
  const q=normalized(el("search").value.trim().replace(/^\/api\//i,""));
  const exact=endpoints.find(r=>normalized(r.path)===q);
  const shown=endpoints.filter(filters[el("filter").value][1]).filter(r=>exact?r===exact:
    normalized([r.path,r.group,r.title,r.description,r.returns,r.version,r.params].join(" ")).includes(q));
  el("list").innerHTML=groups.map(group=>{
    const rows=shown.filter(r=>r.group===group);
    return rows.length?`<h3>${group}</h3>`+rows.map(r=>`<a href="#${r.path}" ${active()===r.path?'aria-current="page"':''}>${r.path}</a>`).join(""):"";
  }).join("")||"<p>Nic nenalezeno. Zkus jiný název nebo filtr.</p>";
}
function panel(title,object,path="") {
  const text=esc(JSON.stringify(object,null,2)).replace(/"([^"\\]|\\.)*"(?=:)|"([^"\\]|\\.)*"|\b(?:true|false|null|\d+)\b/g,
    (part,key,val,offset,input)=>`<span class="${input[offset+part.length]===":"?"key":part[0]==='"'?"string":"literal"}">${part}</span>`);
  return `<div class="panel"><div class="bar">${title}<button class="copy">Kopírovat</button></div>
    ${path?`<div class="base">${base}<b>${path}</b></div>`:""}<pre>${text}</pre></div>`;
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
  const pager=(item,prefix)=>item?`<a href="#${item.path}">${prefix} ${item.path}</a>`:"<span></span>";
  return `<div class="crumb"><a href="#prehled">API</a><span>/</span>${r.group}</div>
    <div class="split"><div><h1>${r.title}</h1>
    ${!r.author ? '<div class="notice ai-warning" role="note"><strong>Tento popis vytvořila AI.</strong> Informace o endpointu nejsou ověřené.</div>' : ""}
    <div class="route"><span class="tag ${http.toLowerCase()}">${http}</span><code class="path">/api/${r.path}</code></div>
    <p>${r.description}</p>
    ${["login","jidelnickyPage"].includes(r.path) ? demoInfo : ""}
    <div class="tags"><span class="tag version">${r.version}</span><span class="tag ${r.type==="Čtení"?"":"warn"}">${r.type}</span>
    ${implementation(r)} ${origin(r)}</div>
    ${r.type==="Zápis"?'<div class="notice">Tato operace může změnit data nebo odeslat zprávu. Ukázka nic neodesílá.</div>':""}
    <h2>Parametry požadavku</h2>
    <table class="params"><thead><tr><th>Pole</th><th>Význam</th></tr></thead><tbody>
    ${r.params.split(" ").map(k=>`<tr><td><code>${k}</code></td><td>${fields[k]}</td></tr>`).join("")}</tbody></table>
    <p class="meta">Uvedená pole závisí na variantě volání. Povinnost všech polí nebyla ověřena.</p>
    <h2>Odpověď</h2><p>${r.returns}</p>
    ${notes[r.path] ? `<p>${notes[r.path]}</p>` : ""}
    <div class="evidence"><h3>${evidence?"Živé měření · 21. 12. 2026":"Poznatky z webové aplikace"}</h3>
    <div class="bar">Stravné 4.51 ${status(r.s4)}</div><div class="bar">Stravné 5.15 ${status(r.s5)}</div>
    <p class="meta">${evidence?"Měřeno přes "+r.query+". ":""}${r.path==="jidelnicky"?"Zdroj je původní klient.":"Web používá POST."} <a href="#verze">Jak číst výsledky</a></p></div></div>
    <div class="samples">${panel("Tělo požadavku"+(["saveOrders","ulozNastaveniKlienta"].includes(r.path)?" · S5":""),sample(r),r.path)}
    ${r.path==="saveOrders"?panel("Tělo požadavku · S4",s4OrderSample(r)):""}
    ${r.path==="objednavky"?panel("S4.51 · výřez řádku z dema · 22. 12. 2026",{datum:"22.12.2026",druh:"4",cena:"25.00",pocet:0}):""}
    ${r.path in examples?panel(r.path==="qr"?"HTTP 555 · výřez chyby":r.path==="objednavky"?"S5 · modelová odpověď":"Příklad odpovědi", examples[r.path]):""}
    <p class="meta">Ukázky JSON jsou zkrácené. Hodnoty v lomených závorkách jsou zástupné. ${r.path==="qr"?"Chyba pochází ze skutečné odpovědi.":r.path==="objednavky"?"Výřez S4 pochází z dema. Ukázka S5 je modelová.":r.path in examples?"Data v příkladu jsou modelová.":"Chybí spolehlivý vzorek návratových dat."}</p></div></div>
    <div class="pager">${pager(endpoints[i-1],"←")}${pager(endpoints[i+1],"→")}</div>`;
}
function icon(label, style, shape) {
  return `<span class="tag symbol ${style}" role="img" aria-label="${label}" title="${label}">
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg></span>`;
}
function implementation(r) {
  return r.implemented
    ? icon("V Python API","ok",'<path d="M4 12l5 5L20 6"/>')
    : icon("Pouze v docs","book",'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>');
}
function origin(r) {
  return r.author
    ? icon("Člověk","",'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>')
    : icon("AI","",'<rect x="4" y="7" width="16" height="14" rx="3"/><path d="M12 7V3H9M2 13v3m20-3v3M9 12v2m6-2v2m-5 3h4"/>');
}
function overview(){
  return `<div class="overview"><div class="crumb">Strava.cz <span>/</span> Přehled</div><h1>Přehled endpointů Strava.cz</h1>
  ${demoInfo}
  <div class="stats"><div><b>${endpoints.length}</b>popsaných cest</div><div><b>${endpoints.filter(r=>r.implemented).length}</b>v Python API</div><div><b>${endpoints.filter(r=>!r.implemented).length}</b>pouze v docs</div></div>
  <div class="legend"><span>${implementation({implemented:true})} V Python API</span><span>${implementation({implemented:false})} Pouze v docs</span><span>${origin({author:true})} Člověk</span><span>${origin({author:false})} AI</span></div>
  ${groups.map(g=>`<h2>${g}</h2><div class="wrap"><table><thead><tr><th>Cesta v /api/</th><th>Python API</th><th>Původ</th></tr></thead><tbody>
  ${endpoints.filter(r=>r.group===g).map(r=>`<tr><td><a href="#${r.path}">${r.path}</a><br><span class="meta">${r.title}</span></td><td>${implementation(r)}</td><td>${origin(r)}</td></tr>`).join("")}</tbody></table></div>`).join("")}</div>`;
}
function versions(){
  return `<div class="overview"><div class="crumb">Strava.cz <span>/</span> Rozhraní</div><h1>Verze a chyby</h1>
  <h2>Jak zjistit verzi</h2>
  <p>V odpovědi <a href="#s4Polozky">s4Polozky</a> hledej verze[0] a urlwsdl_s[0]. Na S4 je směrování zpravidla prázdné. U S5 může <a href="#verzeS5">verzeS5</a> rozlišit aplikaci jídelny a verzi služby. Při měření šlo o 5.15H a 5.16.2.1.</p>
  <h2>Typy a formáty data</h2>
  <p>V řádcích <a href="#objednavky">objednávek</a> najdeš například <code>22.12.2026</code>. Pro <a href="#orderModalDetails">detail jídla</a>, <a href="#objednejDenS5">změnu dne</a> a <a href="#poctyJidel">počty jídel</a> pošli text <code>2026-12-22</code>. Pro <a href="#historieKlienta">historii</a> použij první den měsíce <code>2026-12-01</code>. Přijetí jiných formátů nemáme ověřené.</p>
  <p>Číslo jídelny ponech jako text včetně počátečních nul. Příznaky účtu mohou být čísla i text. U hodnot 0 a 1 výslovně porovnej s <code>1</code> nebo <code>"1"</code>. V ukázce S5 nemají časy uzávěrek údaj o časovém pásmu.</p>
  <h2>Co se mezi verzemi mění</h2>
  <p>Na S4 vybíráš řádek podle <code>datum</code> a <code>druh</code>. Na S5 předej <code>veta</code> z aktuální nabídky do <a href="#pridejJidloS5">změny jídla</a>. Pro celý den použij <a href="#objednejDenS5">změnu dne</a>.</p>
  <p><b>S4</b> připravuje změny objednávek v prohlížeči a posílá je hromadně přes <a href="#saveOrders">saveOrders</a> jako escapované XML. S5 mění položky postupně na serveru a ukládá je s xml nastaveným na null.</p>
  <p>Web kontroluje verzi 5.13 u <a href="#zmenJazyk">změny jazyka</a>. Starší dokumentace uvádí burzu od 5.14. Přesná dolní hranice burzy nebyla ověřena. Údaje poskytuje <a href="#objednavky">objednavky</a>. Podpora závisí i na účtu a konkrétním jídle.</p>
  <p>PA označuje osobní účet pro více jídelen, Patron režim oprávněného zástupce. Nejde o čísla verzí. „Neurčeno“ znamená, že nemáme podklad pro určení minimální verze.</p>
  <h2>Zdroj a ověření</h2>
  <p>Podkladem jsou skripty <a href="https://app.strava.cz/">webového klienta</a> načtené 21. 12. 2026 a starší cesta /api/jidelnicky. Katalog pokrývá nalezené cesty. Neznámé nebo neveřejné funkce serveru mohou chybět.</p>
  <p><b>Autor testoval</b> označuje cesty, které autor osobně vyzkoušel. K původním cestám z knihovny 2.6 přibyly jidelnickyPage a verzeS5, obě úspěšně ověřené na Stravném 5.15. Značka sama o sobě nezaručuje úspěch volání. U saveOrders z toho nevyplývá ověření S4.</p>
  <p><b>Živé měření</b> provedl asistent na dvou jídelnách. „Neměřeno“ zahrnuje i předem přeskočená volání. „Dílčí chyba“ znamená, že jeden objekt v úspěšné odpovědi obsahoval chybu. Zápisy do objednávek a nastavení jsme neprováděli.</p>
  <p>Web posílá JSON metodou POST. U některých cest bylo změřeno GET s JSON tělem mimo prohlížeč. Tyto výsledky nelze přenášet mezi metodami automaticky. SID, cookies a osobní údaje nepatří do sdílených výpisů.</p>
  <h2>Chybová odpověď</h2><p>Kontroluj HTTP status i JSON. Součástí chyby bývá state rovno error, number a message. Objevuje se i HTTP 555. Kód může být vnořený, například v hodnoceni u detailu jídla.</p>
  <table><thead><tr><th>Kód</th><th>Význam v pozorovaném kontextu</th></tr></thead><tbody>
  ${errors.map(([n,t])=>`<tr><td>${n}</td><td>${t}</td></tr>`).join("")}</tbody></table></div>`;
}
function menu(open){
  document.body.classList.toggle("open",open);
  el("menu").setAttribute("aria-expanded",String(open));
  el("menu").setAttribute("aria-label",open?"Zavřít navigaci":"Otevřít navigaci");
}
function render(){
  const row=endpoints.find(r=>r.path===active());
  const page=row?"jidelnickyPage":active()==="verze"?"verze":"prehled";
  document.querySelectorAll("nav a").forEach(a=>{
    if(a.hash==="#"+page) a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  });
  document.title=(row?.title || (page==="verze"?"Verze a chyby":"Přehled"))+" · Strava.cz API";
  el("content").innerHTML=(row?method(row):page==="verze"?versions():overview())+
    '<footer>Neoficiální dokumentace · Stav k 22. 12. 2026 · <a href="#prehled">Všechny endpointy</a> · <a href="llms.txt">Pro AI agenty</a> · <a href="endpoints.json">HTTP katalog (JSON)</a></footer>';
  menu(false);
  listing();
  const link=el("list").querySelector("[aria-current]");
  if(link)link.scrollIntoView({block:"nearest"});
  window.scrollTo(0,0);
}
el("search").addEventListener("input",listing);
el("filter").addEventListener("change",listing);
el("list").addEventListener("click",event=>{if(event.target.closest("a")) menu(false)});
el("menu").onclick=()=>menu(!document.body.classList.contains("open"));
el("shade").onclick=()=>menu(false);
document.addEventListener("keydown",event=>{
  if(event.key==="Escape") menu(false);
  if(event.key==="/" && event.target!==el("search")){
    event.preventDefault();
    if(matchMedia("(max-width:860px)").matches) menu(true);
    el("search").focus();
  }
  if(event.key==="Enter" && event.target===el("search")) el("list").querySelector("a")?.click();
});
el("content").addEventListener("click",async event=>{
  const button=event.target.closest(".copy");
  if(!button)return;
  const pre=button.closest(".panel").querySelector("pre");
  try {await navigator.clipboard.writeText(pre.textContent);button.textContent="Zkopírováno";}
  catch {window.getSelection().selectAllChildren(pre);button.textContent="Označeno ke kopírování";}
  setTimeout(()=>button.textContent="Kopírovat",1800);
});
window.addEventListener("hashchange",render);
render();
