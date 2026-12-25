# Strava.cz REST API

Dokumentaci REST API najdeš na **[https://strava.kralyk.dev/](https://strava.kralyk.dev/)**.

Píšeš aplikaci s pomocí AI? Dej agentovi [návod k integraci](docs/llms.txt).

Chceš si napsat vlastní knihovnu nebo volat Strava.cz přímo z jiného jazyka? V [JSON katalogu](docs/endpoints.json) najdeš i cesty mimo Python, parametry, ukázky a výsledky měření. Tady je [postup ověření na vlastní jídelně](docs/http.txt).

**Neoficiální knihovna pro Python**, se kterou si můžeš stáhnout jídelníček ze [Strava.cz](https://app.strava.cz/), zkontrolovat platby nebo přihlásit a odhlásit obědy.

[Instalace](#instalace) · [Přihlášení](#přihlášení) · [Endpointy](#endpointy) · [Typy a data](#typy-a-formáty-data) · [Objednávky](#objednávky) · [Chyby](#chyby) · [Test API](#test-api) · [Verze](#verze)

> ⚠️ **Každá jídelna je trochu jiná.** Liší se názvy chodů, počet jídel i to, co ti jídelna povolí. Snažil jsem se, aby knihovna fungovala co nejuniverzálněji. Pokud ti něco nejde, začni [testem API](#test-api) na svém účtu.

## Instalace

Potřebuješ Python 3.8 nebo novější. Vydanou verzi nainstaluješ přes pip.

```bash
python3 -m pip install strava-cz-api
```

Pokud chceš všechny metody popsané v tomhle README, stáhni si repozitář a v jeho složce spusť `python3 -m pip install -e .`. Některé novinky ještě nemusí být na PyPI.

### Chci jen jídelníček

Na veřejný jídelníček se nemusíš přihlašovat. Stačí ti číslo jídelny.

```py
from strava_cz_api import Public

cislo = input("Číslo jídelny: ").strip()
print(Public.getJidelnicek(cislo))
```

> ℹ️ Číslo jídelny předávej jako text. Když z `"0123"` uděláš číslo, přijdeš o první nulu.

## Přihlášení

> 💡 Nemáš účet? [Vytvoř si demo účet](https://www.strava.cz/strava/Stravnik/Demo) pro jídelnu `0000`. Na začátku každého měsíce se demo účty mažou. Pak si vytvoř nový.

Nejjednodušší je `Auth.init()`. Vrátí ti rovnou připravený objekt `Api`. Takhle si vypíšeš jídla z prvního dne nabídky a u každého uvidíš, kolik porcí máš objednaných.

```py
from getpass import getpass
from strava_cz_api import Auth

cislo = input("Číslo jídelny: ").strip()
jmeno = input("Uživatelské jméno: ")
api = Auth.init(jmeno, getpass("Heslo: "), cislo, zustat_prihlasen=False)

try:
    for jidlo in api.getJidelnicekToday():
        print(jidlo["datum"], jidlo["nazev"], jidlo["pocet"])
finally:
    api.logOut()
```

> ℹ️ `getJidelnicekToday()` vrací první tabulku (`table0`). Pokud jídelna zveřejnila nabídku až od pondělí, můžeš v ní už v neděli vidět pondělní oběd. Vždycky si zkontroluj `datum`.

Další ukázky počítají s přihlášeným `api`. Pokud je zkoušíš v příkladu výše, vlož je do bloku `try` před odhlášení.

<details>
<summary>Už mám SID</summary>

Použij číslo jídelny, ke které SID patří. Hodnotu `s5url` si můžeš načíst přes `Public.getS5url()`. U S4 bývá prázdná.

```py
from getpass import getpass
from strava_cz_api import Api, Public

cislo = input("Číslo jídelny: ").strip()
sid = getpass("SID: ").strip()
api = Api(sid, Public.getS5url(cislo), cislo)
print(api.getUsername())
```

Pokud chceš relaci dál používat, nevolej `api.logOut()`. Ukončil bys tím i původní přihlášení.

</details>

<details>
<summary>Chci si přihlášení zpracovat ručně</summary>

```py
from getpass import getpass
from strava_cz_api import Api, Auth

cislo = input("Číslo jídelny: ").strip()
jmeno = input("Uživatelské jméno: ")
data, cookie = Auth.login(jmeno, getpass("Heslo: "), cislo)
sid, s5url = Auth.getCredentials(data)
api = Api(sid, s5url, cislo, cookie=cookie)
```

`Auth.login()` vrací dvojici `(data, cookie)`. Z `data` si přes `Auth.getCredentials()` vytáhneš `sid` a `s5url`. Heslo, SID i cookie si nech pro sebe.

</details>

## Endpointy

[Veřejné](#veřejné-endpointy) · [Účet a zprávy](#účet-a-zprávy) · [Jídelníček a výdej](#jídelníček-a-výdej) · [Platby a prodej](#platby-a-prodej) · [Objednávky](#objednávky)

V tabulkách najdeš metody Python knihovny a jejich hlavní HTTP požadavky. Pokud tě zajímá i samotný web Strava.cz, otevři si po stažení repozitáře [docs/index.html](docs/index.html) v prohlížeči. U jednotlivých endpointů najdeš parametry, odpovědi a informace o tom, co už je otestované.

### Veřejné endpointy

V příkladech je `cislo` hodnota parametru `cislo_jidelny`.

| Metoda | Co vrací | Endpoint |
| --- | --- | --- |
| `Public.getJidelny()` | Seznam jídelen a jejich čísel | `GET /api/zarAMesta` |
| `Public.getJidelna(cislo)` | Údaje o jídelně | `GET /api/s4Polozky` |
| `Public.getJidelnicek(cislo, lang="CZ")` | Seznam jídel | `GET /api/jidelnicky` |
| `Public.getJidelnicekPage(cislo, lang="CZ")` | Jídelnu, nabídku a období objednávek (`canteen`, `meals`, `objednavkyOdDo`) | `POST /api/jidelnickyPage` |
| `Public.getVersion(cislo)` | Verzi jídelny nebo `None` | `GET /api/s4Polozky` |
| `Public.getS5url(cislo)` | Hodnotu `s5url` pro přihlášení přes SID | `GET /api/s4Polozky` |
| `Public.getVersionDetails(cislo)` | Na S5 verzi Stravného, verzi služby a čas aktualizace | `POST /api/verzeS5` |

### Autentizace

`Auth.init()` a `Auth.login()` mají stejné parametry. První tři jsou `username`, `password` a `cislo_jidelny`. Volitelně můžeš nastavit `lang="CZ"`, `zustat_prihlasen=True` a `cookie="NEXT_LOCALE=cs"`. Podporované jazyky jsou `CZ`, `EN` a `SK`.

| Metoda | Co vrací | Endpoint |
| --- | --- | --- |
| `Auth.init(...)` | Přihlášený objekt `Api` | `POST /api/login` |
| `Auth.login(...)` | Dvojici `(data, cookie)` | `POST /api/login` |
| `Auth.getCredentials(data)` | Dvojici `(sid, s5url)` ze slovníku nebo JSON řetězce | Bez požadavku |

### Co moje jídelna podporuje?

```py
print(api.getVersion())

if api.supports("getVydej"):
    print(api.getVydej())
```

Do `supports(method)` dej název metody **bez závorek**. Knihovna podle potřeby načte verzi a nastavení účtu. Když nepodporovanou metodu zavoláš přímo, dostaneš `UnsupportedFeatureError` ještě před odesláním jejího požadavku.

- Knihovna podporuje **S4 i S5**. V [matici kompatibility](#verze) najdeš rozdíly mezi verzemi.
- **Výdej, počty jídel a prodej** musí povolit i jídelna. Příznaky účtu obnovíš přes `api.getInfo()`.
- `api.getVersion(refresh=False)` si verzi pamatuje. S `refresh=True` ji načte znovu a při další kontrole obnoví i příznaky účtu.

### Účet a zprávy

Další metody voláš na přihlášeném `api`. Vracejí rovnou data a cookie se aktualizuje v `api.cookie`.

| Metoda | Co dělá | Endpoint |
| --- | --- | --- |
| `getInfo(resetTables=False)` | Načte základní údaje, konto a oprávnění | `GET /api/nactiVlastnostiPA` |
| `userInfo()` | Načte podrobné nastavení uživatele | `GET /api/userInfo` |
| `getUsername()` | Vrátí `id` z `getInfo()` | `GET /api/nactiVlastnostiPA` |
| `getJidelna()` | Načte údaje jídelny podle verze | `GET /api/s4Polozky` nebo `GET /api/jidelnaS5` |
| `getMessages()` | Načte zprávy ve `values.Zprava` | `GET /api/messagesGetList` |
| `getMessagesAmount()` | Vrátí počty nepřečtených zpráv | `POST /api/messagesGetAmount` |
| `getProtokol()` | Na S5 načte záznamy o aktivitě účtu | `GET /api/getProtokol` |
| `zmenJazyk(lang)` | Od S5.13 změní jazyk účtu i klienta | `POST /api/zmenJazyk` |
| `logOut()` | Ukončí relaci | `POST /api/logOut` |

> ⚠️ Pro běžné čtení nech `resetTables=False`. Požadavek zachová pracovní tabulky a bývá rychlejší. Na S5 volba `resetTables=True` resetuje pracovní tabulky a zahodí neuložené změny objednávek. Reset může trvat dlouho.

### Jídelníček a výdej

| Metoda | Co vrací | Endpoint |
| --- | --- | --- |
| `getJidelnicekAll()` | Celou nabídku po dnech (`table0`, `table1` atd.) | `GET /api/objednavky` |
| `getJidelnicekToday()` | Řádky z `table0` nebo prázdný seznam | `GET /api/objednavky` |
| `getVydej()` | Přehled vydaných jídel | `GET /api/vydej` |
| `getPoctyJidel(datum)` | Na S5 počty jídel za den (`YYYY-MM-DD`) | `POST /api/poctyJidel` |
| `getHistorieKlienta(date)` | Na S5 historii za měsíc. Zadej první den, např. `"2026-01-01"` | `GET /api/historieKlienta` |
| `getOrderModalDetails(...)` | Na S5 gramáže a hodnocení vybraného jídla | `GET /api/orderModalDetails` |

**Jak získat detail jídla?** Všechny čtyři údaje vezmi ze stejného řádku jídelníčku. Hodnocení se načte jen tehdy, když ho jídelna povolila.

```py
def detail_jidla(api, jidlo):
    return api.getOrderModalDetails(
        jidlo["veta"], jidlo["cisloJidelnicku"], jidlo["datum"], jidlo["druh"],
        fetch_gramaze=True, fetch_hodnoceni=True,
    )
```

**Filtr** se hodí, když tě z celé [JSON odpovědi](#struktura-jídelníčku) zajímá jen pár polí. `Filter.filter_json()` porovnává celé názvy polí bez ohledu na velikost písmen.

```py
from strava_cz_api import Filter

nabidka = api.getJidelnicekAll()
print(Filter.filter_json(["datum", "nazev", "pocet"], nabidka))
```

### Platby a prodej

| Metoda | Co vrací | Endpoint |
| --- | --- | --- |
| `getPlatby()` | Pohyby na kontě. Na S4 jsme dostali seznam, na S5 slovník s `KontoAktualni` a `KontoBudouci` | `GET /api/platby` |
| `getProdej()` | Na S5 seznam nákupů | `POST /api/prodej` |
| `getQrPlatba()` | Na S5 podklady pro QR platbu. Peníze se neodesílají | `POST /api/qr` |

## Typy a formáty data

Číslo jídelny nech jako text, aby zůstaly úvodní nuly. U ostatních polí si zkontroluj typ přímo v odpovědi. Například text `"0"` je v Pythonu pravdivý, takže u příznaku s hodnotami `0` a `1` ověřuj `hodnota in (1, "1")`.

| Kde | Formát | Co dělá knihovna |
|---|---|---|
| `datum` v řádku nabídky | Text `DD.MM.YYYY`, např. `22.12.2026` | Vrací hodnotu serveru. Další možné formáty odpovědí nemám ověřené. |
| `getOrderModalDetails()`, `postOrdersS4()` | Text `DD.MM.YYYY` nebo `YYYY-MM-DD` | Převede datum na `2026-12-22` před odesláním. |
| `postDen()`, `getPoctyJidel()` | Text `YYYY-MM-DD` | Odešle hodnotu beze změny. Přijetí českého formátu serverem nemám ověřené. |
| `getHistorieKlienta()` | První den měsíce, např. `2026-12-01` | Den neupravuje. |
| `casKonec`, `casOdhlaseni` | V ukázce S5 text `2026-06-29T11:50:00` | Ukázka neobsahuje časové pásmo. Nevím, jestli všechny jídelny používají stejné. |

Pokud máš datum v českém formátu, před voláním `postDen()` ho převeď. Stačí standardní Python.

```py
from datetime import datetime

datum = datetime.strptime("22.12.2026", "%d.%m.%Y").date().isoformat()
# "2026-12-22"
```

## Objednávky

| Co řešíš | S4 | S5 |
|---|---|---|
| Výběr jídla | Dvojice `datum` a `druh` | `veta` z aktuálního řádku |
| Omezení | `omezeni` jako text na demu | `omezeniObj` jako objekt v ukázce |
| Příprava | Změny držíš u sebe | `postJidlo()` nebo `postDen()` připraví změny na serveru |
| Uložení | `postOrdersS4(zmeny)` pošle dávku XML | `postOrders()` potvrdí změny s `xml=None` |
| Zrušení před uložením | Zahoď připravenou dávku | `resetChanges()` zahodí rozpracované změny |

> ⚠️ **Na S4 se změny uloží hned, na S5 je musíš potvrdit.** Než něco odešleš, zkontroluj si datum, počet porcí a uzávěrku. V ukázkách je `jidlo` jeden konkrétní řádek, který sis vybral z `api.getJidelnicekAll()`.

### S4 – pošli jen změněné řádky

Knihovna vyžaduje pro `druh` jeden neprázdný znak a pro `pocet` celé číslo od 0 do 99999. Stejná dvojice `datum` a `druh` nesmí být v dávce dvakrát. To jsou kontroly při sestavení XML. Kolik porcí ti jídelna opravdu povolí, závisí na jejím nastavení.

`postOrdersS4(zmeny)` sestaví XML a celou dávku rovnou uloží přes `POST /api/saveOrders`. Po něm už `postOrders()` nevolej. Dokud jsi dávku neodeslal, stačí ji zahodit.

```py
def ulozit_s4(api, jidlo, pocet):
    zmena = {"datum": jidlo["datum"], "druh": jidlo["druh"], "pocet": pocet}
    return api.postOrdersS4([zmena])
```

`druh` musí být jeden znak. Stejnou kombinaci dne a druhu pošli v dávce jen jednou. `pocet` je výsledný počet porcí, takže `0` znamená odhlášení.

> ⚠️ U S4 jsme otestovali sestavení XML. Skutečné uložení objednávky na jídelně zatím ověřené nemáme.

### S5 – připrav změny a pak je potvrď

| Metoda | Co dělá | Endpoint |
| --- | --- | --- |
| `postJidlo(veta, stav)` | Přihlásí (`1`) nebo odhlásí (`0`) konkrétní jídlo | `POST /api/pridejJidloS5` |
| `postDen(datum, stav)` | Totéž pro celý den ve formátu `YYYY-MM-DD` | `POST /api/objednejDenS5` |
| `zmenVydejniMisto(veta, vydejni_misto)` | Změní místo výdeje vybraného jídla | `POST /api/zmenVydejniMisto` |
| `zmenDietu(veta, dieta)` | Změní dietu u vybraného jídla | `POST /api/zmenDietu` |
| `postOrders()` | Uloží všechny připravené změny | `POST /api/saveOrders` |
| `resetChanges()` | Zahodí neuložené změny | `POST /api/nactiVlastnostiPA` |

```py
def objednat_s5(api, jidlo):
    zmena = api.postJidlo(jidlo["veta"], 1)
    print(zmena)
    if input("Uložit všechny připravené změny? [ano/ne] ") == "ano":
        return api.postOrders()
    return api.resetChanges()
```

`resetChanges()` už uloženou objednávku nezruší. Pokud ses rozmyslel až po uložení, musíš jídlo odhlásit a změnu znovu potvrdit. Jde to jen do uzávěrky.

## Chyby

Výjimky knihovny dědí ze `StravaError`. Chyby spojení zachytíš přes `requests.RequestException`. Pokud spojení spadne při ukládání, nejdřív zkontroluj objednávky. Server už mohl změnu provést.

**Proč mi QR hlásí chybu 35, i když jsem přihlášený?** Na testované jídelně se neprováděl výpočet částky. Přihlášení bylo v pořádku. `getQrPlatba()` můžeš zkusit znovu ve stejné relaci. Dokud se nastavení jídelny nezmění, může se chyba opakovat.

```py
from strava_cz_api import QrPlatbaError, UnsupportedFeatureError

try:
    platba = api.getQrPlatba()
except UnsupportedFeatureError:
    print("QR platba není pro tuhle jídelnu dostupná.")
except QrPlatbaError as chyba:
    print(chyba)
```

<details>
<summary>Všechny chybové kódy a výjimky</summary>

| Číslo chyby | Název chyby | Popis |
| --- | --- | --- |
| `6` | `JidelnaNenalezenaError` | Chybné číslo jídelny |
| `14` | `NelzeVytvoritSID` | Nepodařilo se vytvořit relaci |
| `15` | `ChybneSID` | Chybný SID token při autentizaci |
| `30` | `S5AndJidelnaPayload` | Nesedí S5URL a číslo jídelny |
| `35` | `QrPlatbaError` u QR, jinak `NelzePrihlasit` | U QR se např. neprovádí výpočet částky. |
| `998` | `Timeout` | Vypršel časový limit na straně Stravy |
| `3002` | `BackendError` | Systém jídelny není dostupný nebo danou funkci nepodporuje. |
| `10102` | `AuthError` | Ověření uživatele selhalo |
| `13201` | `S5Payload` | Špatná S5URL |
| `13404` | `ChybnyUzivatel` | Chybné uživatelské jméno |
| `13405` | `ChybneHesloError` | Chybné heslo |
| `13410` | `LoginTimeout` | Dočasné omezení přihlášení |
| `99+` | `ApiError` | Chyba na straně Strava.cz |

> ℹ️ `QrPlatbaError` dědí z `NelzePrihlasit`. Po chybě 35 můžeš `getQrPlatba()` zkusit znovu bez nového přihlášení.

</details>

## Test API

Z kořene repozitáře spusť [test_api.py](tests/test_api.py).

```bash
python3 tests/test_api.py
```

Zadej číslo jídelny, uživatelské jméno a heslo. Novou relaci test na konci odhlásí. Pokud už máš SID, místo jména stiskni Enter a zadej ho do skrytého vstupu. Tahle relace zůstane aktivní.

| Výsledek | Co znamená |
| --- | --- |
| ✓ PASS | Volání prošlo. I prázdný seznam může být správná odpověď. |
| ✗ FAIL | Volání selhalo. U metody najdeš výjimku a důvod. |
| ! NEDOSTUPNÉ | Test metodu přeskočil nebo server vrátil chybu 3002. |

U zápisů test jen vypíše dostupnost. Nic si tím neobjednáš ani nezměníš nastavení.

- `python3 tests/test_api.py --offline` spustí automatické testy bez účtu a internetu.
- `python3 tests/test_api.py --json > odpovedi.json` uloží podrobné odpovědi. Soubor může obsahovat osobní údaje, nech si ho pro sebe.

## Struktura jídelníčku

V `getJidelnicekAll()` projdi tabulky `table0`, `table1` a další. Den zjistíš z pole `datum`. Pro objednání na S4 tě zajímají hlavně `datum` a `druh`. Na S5 použiješ `veta`. Aktuální počet objednaných porcí je v `pocet`.

**S4.51 · výřez z dema** při čtení `getJidelnicekAll()` dne 22. 12. 2026

```json
{"datum": "22.12.2026", "druh": "4", "cena": "25.00", "pocet": 0}
```

Ve všech 30 řádcích byly `datum`, `druh`, `druh_popis`, `nazev`, `cena` a `omezeni` text. `pocet` byl celé číslo. Pole `veta`, `cisloJidelnicku`, `omezeniObj` a `burza` chyběla. Přesný vztah `druh` a `druh_popis` nemám ověřený.

<details>
<summary>Ukázat komentovaný řádek ze S5</summary>

Ukázka vychází z S5.13 a obsahuje i pole z novějších verzí. V ukázce jsou `veta` a `cisloJidelnicku` text, i když vypadají jako čísla. Povinnost polí a stejné typy na všech jídelnách nemám ověřené.

```jsonc
{
    "table0": [
        {
            "id": 0,
            "datum": "30.06.2026", // datum
            "druh_popis": "Oběd", // text z nabídky
            "druh_chod": "Oběd", // chod
            "nazev": "Oběd 1", // název chodu (oběd č. 1, Řízek)
            "popis": "Oběd", // popis chodu
            "delsiPopis": "", // delší popis chodu
            "zakazaneAlergeny": null,
            "alergeny_text": "", // alergeny
            "alergeny": [], // alergeny
            "chod": "C", // označení chodu (A=snídaně, B=svačina, C=oběd/balíček, D=svačina, E=večeře, F=druhá večeře)
            "druh": "OB", // kód z nabídky, přesný význam neověřen
            "cena": "45.00", // cena
            "polevka": "N", // příznak polévky
            "pocet": 1, // 1 = přihlášeno, 0 = odhlášeno
            "veta": "172", // id políčka
            "vetaDieta": "196",
            "omezeniObj": { // omezení objednávek
                "den": "",
                "obj": "", // C - Nelze objednat, I - Vždy přihlášeno (polévka), V - Svátek
                "zm": "", // C - Nelze změnit, I - Vždy přihlášeno (polévka)
                "bur": "C" // C - Nelze obchodovat, I - Vždy přihlášeno (polévka), V - Svátek
            },
            "burza": { // poptávání a nabízení jídel v novějších verzích
                "zmena": "0",
                "ostatni": "0",
                "nabidka": "0",
                "poptavka": "0"
            },
            "vydejniMisto": { // kde se vydává oběd (škola má více jídelních budov)
                "misto": "2",
                "mista": "2"
            },
            "diety": {
                "dieta": "",
                "diety": ""
            },
            "zkratkaProduktu": "OB", // zkratka produktu
            "cisloJidelnicku": "1",
            "multipleNazev": "1NOběd č. 1COB",
            "version": 5, // verze stravy (4/5)
            "casKonec": "2026-06-29T11:50:00", // do kdy lze přihlásit
            "casOdhlaseni": "2026-06-29T11:50:00", // do kdy lze odhlásit
            "obrazky": []
        }
    ]
}
```

</details>

## Příklady a demo

Ve složce [examples](examples/) najdeš [veřejný jídelníček](examples/public_jidelnicek.py), [ruční přihlášení](examples/login.py) a [údaje o účtu](examples/user_info.py).

Pokud nemáš vlastní účet, můžeš si [vytvořit demo účet](https://www.strava.cz/strava/Stravnik/Demo) pro jídelnu `0000`. Na začátku měsíce se demo účty mažou.

## Jak přispět

Funguje ti knihovna na další verzi Stravného? Pošli pull request s verzí jídelny a tím, co jsi vyzkoušel. Pokud něco selhalo, přidej název metody a číslo chyby. Heslo, SID, cookies a osobní údaje vynech.
