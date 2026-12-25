"use strict";

// Stejné tělo jako v detailu endpointu, včetně velikosti písmen v cestě.
function requestPanel(path) {
  const row=endpoints.find(r=>r.path===path);
  return panel("Tělo požadavku",sample(row),row);
}

function guide() {
  return `<article class="overview guide">
    <h1>Integrace krok za krokem</h1>
    <p class="lead">Zjisti, které porce má strávník na vybraný den. Pokud už máš platné SID, přejdi rovnou na <a href="#pruvodce/objednane">objednávky</a>.</p>
    <nav class="jump" aria-label="Kroky integrace">
      <a href="#pruvodce/prihlaseni">1. Přihlášení</a>
      <a href="#pruvodce/objednane">2. Objednávky</a>
      <a href="#pruvodce/odhlaseni">3. Odhlášení</a>
      <a href="#pruvodce/python">Celý příklad v Pythonu</a>
    </nav>
    <p class="guide-note">Požadavky posílej metodou <strong>POST</strong> s tělem JSON. Použij jednoho HTTP klienta pro celý postup. <a href="#relace/http">Hlavičky, cookies a rozdíl mezi POST a GET</a></p>

    <section class="step split">
      <div>
        <h2 id="prihlaseni" tabindex="-1"><span>1</span>Přihlas se jednou</h2>
        <p>Čtyřmístné číslo jídelny pošli jako text včetně počátečních nul. Pokud ho neznáš, najdeš ho v <a href="#zarAMesta">seznamu jídelen</a>.</p>
        <p>V <a href="#login">login</a> nahraď zástupná pole jménem a heslem k jídelně. Po úspěchu si ponech <code>sid</code>, <code>cislo</code> a <code>s5url</code> z odpovědi. Klient se postará o cookies, pokud má zapnutou jejich správu.</p>
        <p>Stejné platné SID můžeš použít opakovaně. Pokud už ho máš, pokračuj rovnou k objednávkám. <a href="#relace/sid">Jak použít existující relaci</a></p>
        ${demoInfo}
      </div>
      ${requestPanel("login")}
    </section>
    <section class="step split">
      <div>
        <h2 id="objednane" tabindex="-1"><span>2</span>Vyber objednávky na daný den</h2>
        <p>Do <a href="#objednavky">objednavky</a> předej hodnoty z přihlášení. Na S4 může být <code>s5url</code> prázdný řetězec. Pro čtení objednávek můžeš vynechat <a href="#nactiVlastnostiPA">nactiVlastnostiPA</a>.</p>
        <p>V odpovědi projdi <code>table0</code>, <code>table1</code> a další tabulky. První tabulka nemusí patřit dnešku. Vyber řádky podle <code>datum</code> ve formátu <code>DD.MM.YYYY</code> a přečti z nich <code>nazev</code> a <code>pocet</code>.</p>
        <p>V příkladu vypisujeme řádky s <code>pocet &gt; 0</code>. Samotný počet nepotvrzuje uložení rozpracované změny ani výdej jídla.</p>
        <table>
          <caption>Modelový výběr pro 22. 12. 2026</caption>
          <thead><tr><th>datum</th><th>nazev</th><th>pocet</th><th>Výpis</th></tr></thead>
          <tbody>
            <tr><td>21.12.2026</td><td>Rýže</td><td>1</td><td>Jiný den</td></tr>
            <tr><td>22.12.2026</td><td>Polévka</td><td>0</td><td>Vynechat</td></tr>
            <tr><td>22.12.2026</td><td>Těstoviny</td><td>2</td><td><strong>2× Těstoviny</strong></td></tr>
          </tbody>
        </table>
      </div>
      ${requestPanel("objednavky")}
    </section>
    <section class="step split">
      <div>
        <h2 id="odhlaseni" tabindex="-1"><span>3</span>Ukonči vlastní relaci</h2>
        <p>Až skončíš se všemi dotazy, zavolej <a href="#logOut">logOut</a>. Změní se název pole pro směrování. Do <code>url</code> vlož hodnotu <code>s5url</code> z přihlášení. Úspěšné odhlášení v ukázce vrací <code>true</code>.</p>
        <p>Dočasnou relaci vytvořenou skriptem ukonči i při chybě čtení. Převzaté SID ponech aktivní, jinak odhlásíš i další klienty se stejnou relací.</p>
      </div>
      ${requestPanel("logOut")}
    </section>
    <section class="script">
      <h2 id="python" tabindex="-1">Celý příklad v Pythonu</h2>
      <p>Ulož kód jako <code>jidla.py</code>. Nainstaluj <code>python3 -m pip install requests</code> a spusť <code>python3 jidla.py</code> v terminálu. Heslo zadáš skrytě až při spuštění.</p>
      <p>Skript se přihlásí, načte objednávky a ukončí vlastní relaci. Objednávky nemění. Pokud hledáš hotovou knihovnu, otevři <a href="https://github.com/kralicekgamer/strava.cz_api">příklady pro strava-cz-api</a>.</p>
      ${codePanel("jidla.py",esc(pythonGuide()),"Python")}
      <p>Pokud se načtení nezdaří, zkontroluj <a href="#relace/chyby-relace">platnost relace</a> a <a href="#verze/chyby">význam chybového kódu</a>.</p>
    </section>
  </article>`;
}

function sessions() {
  return `<article class="overview sessions">
    <h1>Přihlášení, cookies a relace</h1>
    <p class="lead">Pro jeden účet se stačí přihlásit jednou. Dokud SID platí, můžeš s ním posílat další požadavky.</p>
    <nav class="jump" aria-label="Na této stránce">
      <a href="#relace/sid">Použití SID</a><a href="#relace/http">HTTP a cookies</a>
      <a href="#relace/konec">Odhlášení</a><a href="#relace/chyby-relace">Chyby</a>
    </nav>
    <div class="split">
      <div>
        <h2 id="sid" tabindex="-1">Potřebuji nové SID?</h2>
        <p><strong>Čtu jen veřejný jídelníček.</strong> Použij <a href="#jidelnickyPage">jidelnickyPage</a>. Přihlášení můžeš vynechat.</p>
        <p><strong>Začínám bez relace.</strong> Pošli <a href="#login">login</a> s údaji k jídelně. Ulož si vrácené hodnoty pro tento účet. Dál posílej identifikátor relace v poli <code>sid</code>. Heslo patří jen do přihlášení.</p>
        <p><strong>Mám platné SID.</strong> Použij ho znovu se správným číslem jídelny a směrováním. Pro čtení <a href="#objednavky">objednávek</a> nepotřebuješ další přihlášení ani <a href="#nactiVlastnostiPA">nactiVlastnostiPA</a>.</p>
      </div>
      <div>
        <table>
          <caption>Kam patří hodnoty z login</caption>
          <thead><tr><th>Odpověď login</th><th>objednavky</th><th>logOut</th></tr></thead>
          <tbody>
            <tr><td><code>sid</code></td><td><code>sid</code></td><td><code>sid</code></td></tr>
            <tr><td><code>cislo</code></td><td><code>cislo</code></td><td><code>cislo</code></td></tr>
            <tr><td><code>s5url</code></td><td><code>s5url</code></td><td><code>url</code></td></tr>
          </tbody>
        </table>
        <p class="meta">U S4 zachovej i prázdné <code>""</code>. Pro S5 předej vrácenou hodnotu beze změny. Směrování jídelny můžeš zjistit také přes <a href="#s4Polozky">s4Polozky</a>.</p>
        <a href="#pruvodce/prihlaseni">Projít příklad od přihlášení po odhlášení</a>
      </div>
    </div>
    <h2 id="http" tabindex="-1">HTTP hlavičky a cookies</h2>
    <p>Pro každý účet použij samostatného klienta s podporou cookies. Při prvním požadavku můžeš nastavit jazyk jako v ukázce. Další cookies z odpovědí nech klienta průběžně ukládat a posílat. V <a href="#pruvodce/python">ukázce pro Python</a> to dělá <code>requests.Session</code>.</p>
    ${codePanel("První požadavek","Content-Type: text/plain;charset=UTF-8\nReferer: https://app.strava.cz/\nCookie: NEXT_LOCALE=cs","hlavičky")}
    <p>Heslo, SID a cookies uchovávej mimo zdrojový kód, sdílené výpisy i adresy URL. Dokumentace žádné přihlášení neprovádí.</p>
    <h3>POST nebo GET?</h3>
    <p>Začni metodou POST s tělem JSON jako web. U některých čtení funguje i GET s JSON v těle. Například u <a href="#objednavky">objednavky</a> prošly na demu obě varianty. Podporu obou metod u všech cest nemáme ověřenou.</p>
    <p>V detailu najdeš metodu měření pod výsledky pro S4 a S5. Pokud klient tělo GET nepodporuje, použij doloženou variantu POST. Parametry nepřesouvej do adresy URL.</p>
    <h3>Kdy volat nactiVlastnostiPA?</h3>
    <p>Údaje a oprávnění účtu načteš přes <a href="#nactiVlastnostiPA">nactiVlastnostiPA</a>. S resetTables: false se tabulky zachovají a dotaz bývá rychlejší. S resetTables: true se tabulky resetují, což může trvat dlouho a na S5 zahodí neuložené změny objednávek. Před čtením výdeje, počtů jídel a prodeje respektuj příznaky účtu.</p>
    <h2 id="konec" tabindex="-1">Kdy se odhlásit</h2>
    <p>Mezi jednotlivými dotazy nech relaci otevřenou. Vlastní dočasnou relaci ukonči přes <a href="#logOut">logOut</a> po posledním požadavku. Převzatou relaci nech aktivní. Odhlášení zneplatní stejné SID i v jiné aplikaci.</p>
    <h2 id="chyby-relace" tabindex="-1">Když požadavek selže</h2>
    <p>Přečti HTTP stav i tělo JSON, včetně odpovědí HTTP 555. U chyby 15 ověř platnost SID a správnou jídelnu. Pokud relace skončila, přihlas se znovu. U chyb 30 a 13201 zkontroluj číslo jídelny a směrování.</p>
    <p><a href="#qr/odpoved">Kód 35 u QR platby</a> může znamenat nedostupný výpočet částky. Sám o sobě není důvodem k novému přihlášení. <a href="#verze/chyby">Další chybové kódy</a></p>
  </article>`;
}

const pythonGuide=()=>String.raw`import re
from getpass import getpass

import requests


def post(http, cesta, **pole):
    odpoved = http.post("${base}" + cesta,
                        json={"lang": "CZ", **pole},
                        timeout=(10, 60), allow_redirects=False)
    try:
        data = odpoved.json()
    except ValueError:
        raise RuntimeError(f"{cesta} HTTP {odpoved.status_code} bez JSON") from None
    if isinstance(data, dict) and data.get("state") == "error":
        raise RuntimeError(f"{cesta} HTTP {odpoved.status_code}, kód {data.get('number')}")
    if not 200 <= odpoved.status_code < 300:
        raise RuntimeError(f"{cesta} HTTP {odpoved.status_code}")
    return data


def radky(tabulky, den):
    for klic, radky_dne in tabulky.items():
        if re.fullmatch(r"table[0-9]+", klic):
            for radek in radky_dne:
                if radek["datum"] == den:
                    yield radek


def main():
    cislo = input("Číslo jídelny (4 číslice) ").strip()
    den = input("Den (DD.MM.YYYY) ").strip()
    if not re.fullmatch(r"[0-9]{4}", cislo):
        raise ValueError("Číslo jídelny musí mít čtyři číslice.")
    if not re.fullmatch(r"[0-9]{2}\.[0-9]{2}\.[0-9]{4}", den):
        raise ValueError("Použij formát DD.MM.YYYY.")

    with requests.Session() as http:
        http.headers.update({"Content-Type": "text/plain;charset=UTF-8",
                             "Referer": "https://app.strava.cz/"})
        http.cookies.set("NEXT_LOCALE", "cs", domain="app.strava.cz", path="/")
        jmeno = input("Jméno (Enter pro konec) ").strip()
        if not jmeno:
            return
        ucet = post(http, "login", cislo=cislo, jmeno=jmeno,
                    heslo=getpass("Heslo "), zustatPrihlasen=False, environment="W")
        relace = dict(sid=ucet["sid"], cislo=ucet["cislo"], ignoreCert=False)
        smer = ucet["s5url"]
        try:
            data = post(http, "objednavky", **relace, s5url=smer,
                        konto=0, podminka="")
            porce = [(r["nazev"], int(r["pocet"])) for r in radky(data, den)]
            vybrane = [(nazev, n) for nazev, n in porce if n > 0]
            print("Kladné počty porcí", vybrane or "Žádné pro tento den.")
        finally:
            if post(http, "logOut", **relace, url=smer) is not True:
                raise RuntimeError("Server nepotvrdil odhlášení.")


if __name__ == "__main__":
    main()`;
