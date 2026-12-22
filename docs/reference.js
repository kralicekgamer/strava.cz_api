"use strict";

const fields = {
  cislo: "Číslo jídelny jako text, např. 0000.", lang: "Kód jazyka, např. CZ, SK nebo EN. Dostupnost se může lišit.",
  sid: "Identifikátor relace příslušného účtu.", s5url: "Směrovací hodnota jídelny z přihlášení nebo s4Polozky.",
  url: "Směrování služby podle kontextu volání, u jídelny obvykle hodnota s5url.",
  ignoreCert: "Příznak konfigurace jídelny. Při měření byla použita hodnota false.",
  heslo: "Heslo uživatele.", jmeno: "Přihlašovací jméno, u registrace křestní jméno.",
  zustatPrihlasen: "Volba trvalejšího přihlášení.", environment: "Označení prostředí. Web používá W.",
  id: "Identifikátor příslušného účtu nebo osoby podle operace.", idZ: "IDZpravy ze seznamu zpráv.",
  idJ: "Jídelna účtu strávníka.", idU: "Uživatel účtu jídelny.", idO: "Identifikátor osobního účtu.",
  datum: "Datum nebo interval dle konkrétní operace.", dateFrom: "Začátek období.", dateTo: "Konec období.",
  pocet: "Cílový počet porcí. Nula obvykle znamená odhlášení.", druh: "Druh jídla z řádku nabídky.",
  veta: "Identifikátor řádku objednávky.", cisloJidelnicku: "Číslo jídelníčku z daného řádku.",
  konto: "Volba konta, v požadavku webu 0.", podminka: "Podmínka výběru. Web posílá prázdný text.",
  fetchGramaze: "Požadovat data o gramáži.", fetchHodnoceni: "Požadovat hodnocení, pokud je dostupné.",
  evCislo: "Evidenční číslo dle dané operace.", uroven: "Úroveň protokolu.", funkce: "Volba funkce nebo název operace.",
  vstupniZarizeni: "Identifikace klientské aplikace.", resetTables: "Požadavek na obnovení pracovních tabulek.",
  xml: "XML jako řetězec, pro potvrzení rozpracovaných objednávek S5 null.", xmlHodnoceni: "XML hodnocení daného jídla.",
  dieta: "Identifikátor diety.", vydejniMisto: "Identifikátor výdejního místa.", getText: "Načíst také texty jídelny.",
  checkVersion: "Vyžádat kontrolu verze.", frontendFunction: "Operace, ze které web vyvolal požadavek.",
  verzeS: "Verze uložená v relaci.", verze: "Verze systému jídelny.", polozky: "Seznam sloupců oddělených čárkami.",
  decodedUrl: "Volitelná volba diagnostické obrazovky.", getLastActualization: "Načíst také čas poslední aktualizace.",
  zpravy: "Seznam změn zpráv, v nastavení S4 volby odběru.", zprava: "Obsah zprávy.", typZpravy: "Filtr druhů zpráv.",
  token: "Jednorázový údaj potvrzovacího odkazu.", email: "E-mail účtu.", password: "Heslo podle příslušného formuláře.",
  stareHeslo: "Původní heslo.", noveHeslo: "Nové heslo.", noveHeslo2: "Potvrzení nového hesla.",
  num: "Číslo jídelny z odkazu.", user: "Uživatelské jméno z odkazu.", date: "Datum z potvrzovacího odkazu.",
  platnost: "Údaj o platnosti odkazu.", typNastaveni: "Typ formuláře.", data: "Data formuláře pro danou operaci.",
  tridy: "Filtr tříd.", kategorie: "Filtr kategorií.", vyvoz: "Filtr vývozních linek.", zarizeni: "Filtr zařízení.",
  hromadne: "Volba hromadné změny.", priorita: "Priorita události.", number: "Číslo události nebo chyby.",
  message: "Text události.", error: "Podrobnosti chyby.", backendBody: "Diagnostická data aplikace.",
  nazev: "Nové pojmenování.", popis: "Popis připojené jídelny.", getBeta: "Volba načtení údajů o testovacím režimu.",
  jmenoUzivatel: "Jméno odesílatele.", mailUzivatel: "Kontaktní e-mail.", prijmeni: "Příjmení.",
  stat: "Stát.", datumTcas: "Datum a čas formuláře.", pohlavi: "Volba ve formuláři.", narozeni: "Datum narození.", mesto: "Město.",
  fileName: "Jméno webového podkladu.", expiresInMin: "Doba uložení v minutách.", getUrl: "Zdroj nastavený aplikací.", forceDownload: "Obnovit uložený text."
};

// Zkrácené modelové příklady zachovávají tvary polí, nikoli hodnoty skutečných účtů.
const examples = {
  jidelnickyPage: {canteen:{v_nazev:["Demo jídelna"],verze:["4.51"]},meals:{table0:[{datum:"21.12.2026",druh:"1",nazev:"Chléb se sýrem"}]},objednavkyOdDo:"21.12.2026 - 31.12.2026"},
  s4Polozky:{verze:["4.51"],urlwsdl_s:[""],zarizeni:["0000"]},
  verzeS5:{VerzeStravneJidelny:"Stravné 5.15H",VerzeWS:"5.16.2.1",CasAktualizace:"20261221170324"},
  login:{sid:"<SID>",s5url:"",cislo:"0000",uzivatel:{verze:"4.51"}},
  objednavky:{table0:[{datum:"21.12.2026",druh:"OB",veta:"42",pocet:1,burza:{nabidka:"0",poptavka:"0",zmena:"0",ostatni:"0"}}]},
  orderModalDetails:{gramaze:{Veta:"42",HmotnostiJSON:""},hodnoceni:null},
  messagesGetList:{state:"success",values:{Zprava:[]}},
  messagesGetAmount:{state:"success",values:{JidelnaNeprectene:0,MarketingNeprectene:0}},
  nactiVlastnostiPA:{verze:"5.15",vydej:"1",pocetJidel:"0",prodej:"0",hodnoceni:"0"},
  qr:{state:"error",number:35,message:"Jídelna má nastaven způsob určení částky pro QR z výpočtu, který se neprovádí.",backend:{WSOQRPlatbaResult:35,QR:null}},
  prodej:[{datum:"21.12.2026",nazev:"Svačina",pocet:1}],
  jidelnaS5:{KontaktNazevJidelny:"Školní jídelna",PovoleneJazyky:"CZ",PovolitBurzu:"0"},
  userInfo:{header:{Verze:"5.15"},rest:[]},
  getProtokol:[{datum:"21.12.2026",cas:"12:00:00",funkce:"<operace>"}],
  platby:{KontoAktualni:[{$:{Konto:"120.00"}}],KontoBudouci:[]},
  vydej:[{datum:"21.12.2026",nazev:"Oběd",pocet:"1",vydano:1}],
  historieKlienta:{HistorieKlienta:{Nastaveni:[],SeznamKont:[],Konta:[{Konto:[{Stav:[],Predpisy:[],Platby:[],Objednavky:[]}]}]}},
  poctyJidel:[{Porce:[{$:{Druh:"OB",CisloJidelnicku:"1"}}]}],
  logOut:true
};
const values = {
  cislo:"0000",lang:"CZ",sid:"<SID>",url:"<s5url>",s5url:"<s5url>",ignoreCert:false,
  konto:0,podminka:"",veta:"42",cisloJidelnicku:"1",druh:"OB",datum:"2026-12-21",
  dateFrom:"2026-12-01",dateTo:"2026-12-21",getLastActualization:true,
  polozky:"V_NAZEV,VERZE,URLWSDL_S-URL",getText:true,checkVersion:true,resetTables:false,
  environment:"W",zustatPrihlasen:false,fetchGramaze:true,fetchHodnoceni:false,
  typZpravy:"",idJ:"0000",idO:"",getBeta:true,uroven:"KP",evCislo:0
};
function sample(row) {
  const request = Object.fromEntries(row.params.split(" ").map(p=>[p, values[p] ?? "<"+p+">"]));
  if (row.version.startsWith("S5") || ["saveOrders","ulozNastaveniKlienta"].includes(row.path)) request.cislo="<číslo jídelny S5>";
  if (row.path==="s4Polozky") delete request.decodedUrl;
  if (row.path==="historieKlienta") request.datum="2026-12-01";
  if (row.path==="poctyJidel") request.funkce="D";
  if (row.path.startsWith("messages") && "sid" in request) request.sid="";
  if (row.path==="messagesSetRead") request.zpravy=[{IDZpravy:"<ID>",StavZpravy:"Přečteno"}];
  if (row.path==="saveOrders") request.xml=null;
  if (row.path==="ulozNastaveniKlienta") {
    delete request.email;
    delete request.password;
    delete request.zpravy;
  }
  if (row.path==="attendance") request.id="<bakalarId>";
  if (row.path==="tradeAuthToken") request.url="<adresa poskytovatele>";
  return request;
}
const base = "https://app.strava.cz/api/";
const notes = {
  objednavky: "Burza nemá v prohlédnutém webu vlastní čtecí cestu. Pole burza obsahuje nabidka, poptavka, zmena a ostatni. I při vypnuté burze se objevují nulové hodnoty. Web kontroluje také termíny a omezeniObj.bur.",
  qr: "Kód 35 zde popisuje nedostupný výpočet částky. Bezprostředně před požadavkem se podařilo ověřit účet. Kód sám o sobě neprokazuje chybu přihlášení.",
  orderModalDetails: "Na S5 jsme při požadavku na hodnocení dostali dílčí chybu. Při fetchHodnoceni nastaveném na false vrátil server gramáže a hodnoceni rovno null.",
  nactiVlastnostiPA: "Ověřeno pouze čtení bez resetu."
};
const errors = [["6","Jídelna nenalezena."],["14 / 15","Vytvoření nebo platnost SID."],["30 / 13201","Nesoulad údajů jídelny nebo směrování."],["35","Význam závisí na operaci. U QR se neprovádí výpočet částky. U formulářů web zpracovává validační zprávy."],["998","Vypršení časového limitu."],["3002","Nedostupný systém jídelny. Samotný kód nedokazuje trvalou nekompatibilitu."],["10102","Ověření identity."],["13404 / 13405","Jméno nebo heslo."],["13410","Dočasné omezení přihlášení."]];
function webMethod(row) {
  return row.path === "jidelnicky" ? null : "POST";
}
function s4OrderSample(row) {
  return {...sample(row),cislo:"0000",url:"",xml:"<escapované XML VFPData>"};
}
if (typeof module !== "undefined") {
  module.exports = {base,fields,examples,sample,s4OrderSample,notes,errors,webMethod};
}
