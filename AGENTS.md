# Údržba strava-cz-api

Při vývoji aplikace nad knihovnou začni v [docs/llms.txt](docs/llms.txt). Při změně veřejných metod aktualizuj i tamní signatury.

Knihovna je psaná ručně pro Python 3.8 a novější. Zachovávej veřejné názvy, argumenty a návratové typy. Při změně chování popiš důvod a přidej regresní test. Nová cesta nalezená na webu sama o sobě neznamená souhlas s přidáním metody do knihovny.

## Kde co je

- `strava_cz_api/strava.py` obsahuje veřejné metody `Public`, přihlášení `Auth` a klienta `Api`. Metody klienta vracejí samotná data. `Auth.login()` vrací dvojici dat a cookie.
- `action.py` řeší HTTP a výjimky. Chybu z JSON zpracuj i u HTTP 555. Kód 35 přelož na `QrPlatbaError` jen při odpovědi na QR. Zachovej dědění z `NelzePrihlasit` a možnost nového pokusu.
- `compat.py` vychází ze společných funkcí S4. Vyšší verze přidávají rozdíly. Verze porovnávej po složkách, například 5.9 je nižší než 5.13. Zohledni také směrování a příznaky. Výdej, počty jídel a prodej vyžadují povolení účtem, i když server umí data vrátit.
- `orders.py` sestavuje dávku XML pro S4. Na S5 se ukládají rozpracované změny s `xml=None`. Zápisy neopakuj automaticky po chybě spojení.
- `README.md` popisuje Python. Samostatná offline reference v `docs/` popisuje HTTP rozhraní webu. Burza, docházka, detail a přečtení zprávy a potvrzení upozornění zůstávají jen v HTTP dokumentaci.

## Ověření před předáním

Z kořene repozitáře spusť po instalaci závislostí

```bash
python3 -m unittest discover -s tests -v
node --check docs/endpoints.js
node --check docs/app.js
node --check docs/reference.js
node scripts/export-http.js --check
git diff --check
```

Automatické testy v `tests/` simulují HTTP včetně zápisů. Stejnou sadu s českým souhrnem spustí `python3 tests/test_api.py --offline`. U změn kompatibility ověř i zákaz volání před odesláním cílového požadavku, výchozí S4 a hranici verze. U úprav HTML otevři `docs/index.html`, zkus vyhledávání, filtr, přímý odkaz na detail a mobilní šířku.

Živý test `python3 tests/test_api.py` se vždy ptá na jídelnu a přihlášení. Enter místo jména vyvolá skrytý vstup pro SID. Převzatou relaci ponech aktivní, novou po testu odhlaš. S `--json` patří odpovědi na stdout a výpis průběhu na stderr. U zápisů ověřuj pouze dostupnost. Nespouštěj lokální soukromý `test.py`. Do Gitu, ukázek ani výpisů nepatří hesla, SID, cookies, osobní údaje nebo soukromé soubory z `outputs/`.

## Jak doplňovat katalog

V `docs/endpoints.js` drž jednu položku na cestu, s přesnou velikostí písmen. Pole `author` měň jen po osobním potvrzení autora. Původní rozsah 2.6 je v `tests/test_docs.py`. V `s4` a `s5` znamená `null` absenci měření. Zaznamenej i chyby a uveď skutečně použitou HTTP metodu v `query`. Odliš volání webu od měření klientem. Uprav datum a zdroj, pokud přibude další měření. Při absenci vzorku popiš pouze pole, která web prokazatelně používá. V `docs/reference.js` doplň význam parametrů a případné zkrácené, anonymizované ukázky.

Po změně dat spusť `node scripts/export-http.js` a přidej vygenerovaný `docs/endpoints.json`. Postup pro klienty v jiných jazycích je v `docs/http.txt`.
