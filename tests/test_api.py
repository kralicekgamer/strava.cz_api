"""Živý test Strava.cz bez změn objednávek a nastavení."""

import argparse
import getpass
import json
import os
import sys
import unittest
from contextlib import redirect_stdout
from datetime import date
from pathlib import Path

# Při spuštění z tests/ testujeme místní knihovnu i bez instalace.
if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from strava_cz_api import Api, Auth, BackendError, Public, UnsupportedFeatureError


if os.name == "nt":
    os.system("")

GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
RESET = "\033[0m"


def color(text, value):
    return f"{value}{text}{RESET}" if sys.stdout.isatty() else text


def section(title):
    print(f"\n{color(f'--- {title} ---', CYAN)}")


def summary(passed, failed, unavailable):
    section("Souhrn")
    print(
        f"{color('✓ PASS', GREEN)}: {passed}  "
        f"{color('✗ FAIL', RED)}: {failed}  "
        f"{color('! NEDOSTUPNÉ', YELLOW)}: {unavailable}"
    )


def offline():
    section("Testy bez sítě")
    suite = unittest.defaultTestLoader.discover(str(Path(__file__).resolve().parent))

    class Results(unittest.TestResult):
        passed = 0
        group = None

        def startTest(self, test):
            super().startTest(test)
            group = type(test).__doc__
            if group and group != self.group:
                section(group)
                self.group = group

        def addSuccess(self, test):
            self.passed += 1
            print(f"{color('✓', GREEN)} {test.shortDescription() or test.id()}")

    result = Results()
    suite.run(result)
    for test, reason in result.skipped:
        print(f"{color('!', YELLOW)} {test} – {reason}")
    errors = result.failures + result.errors
    for test, detail in errors:
        print(f"{color('✗', RED)} {test}\n{detail}")
    summary(result.passed, len(errors), len(result.skipped))
    return int(not result.wasSuccessful())


def first_meal(jidelnicek):
    keys = ("veta", "cisloJidelnicku", "datum", "druh")
    if not isinstance(jidelnicek, dict):
        return None
    for rows in jidelnicek.values():
        if not isinstance(rows, list):
            continue
        for item in rows:
            if isinstance(item, dict) and all(item.get(k) not in (None, "") for k in keys):
                return tuple(item[k] for k in keys)
    return None


def check_account(api, run):
    if run("Api.getInfo", api.getInfo) is None:
        print("Další kontroly účtu přeskočeny, nepodařilo se ověřit relaci.")
        return False

    section("Verze a dostupnost")
    run("Api.getVersion", api.getVersion)
    writes = ("postOrdersS4", "postJidlo", "postDen", "postOrders", "resetChanges",
              "zmenDietu", "zmenVydejniMisto", "zmenJazyk")
    reads = ("getVydej", "getProdej", "getPoctyJidel", "getQrPlatba")
    supported = run("Api.supports", lambda: {name: api.supports(name) for name in reads + writes})
    if supported:
        section("Zápisy – pouze kontrola dostupnosti, nic se neodesílá")
        for name in writes:
            status = color("povoleno", GREEN) if supported[name] else color("nedostupné", YELLOW)
            print(f"  Api.{name} – {status}")

    section("Jídelníček a výdej")
    jidelnicek = run("Api.getJidelnicekAll", api.getJidelnicekAll)
    run("Api.getJidelnicekToday", api.getJidelnicekToday)

    def detail():
        meal = first_meal(jidelnicek)
        if not meal:
            raise UnsupportedFeatureError("Chybí údaje o jídle pro načtení detailu.")
        return api.getOrderModalDetails(*meal)

    run("Api.getOrderModalDetails", detail)
    run("Api.getVydej", api.getVydej)
    run("Api.getPoctyJidel", lambda: api.getPoctyJidel(date.today().isoformat()))

    section("Účet a zprávy")
    run("Api.userInfo", api.userInfo)
    run("Api.getUsername", api.getUsername)
    run("Api.getJidelna", api.getJidelna)
    run("Api.getHistorieKlienta", lambda: api.getHistorieKlienta(date.today().replace(day=1).isoformat()))
    run("Api.getMessages", api.getMessages)
    run("Api.getMessagesAmount", api.getMessagesAmount)
    run("Api.getProtokol", api.getProtokol)

    section("Platby a prodej")
    run("Api.getPlatby", api.getPlatby)
    run("Api.getQrPlatba", api.getQrPlatba)
    run("Api.getProdej", api.getProdej)
    return True


SENSITIVE = {
    "sid", "pasid", "cookie", "cookies", "token", "heslo", "password", "authorization",
    "s5url", "urlwsdl_s", "urlwsdl_s-url", "decoded_url", "ucet", "v_ucet", "cislouctu",
    "vs", "ss", "iban", "qr", "evcislo", "id", "email", "jmeno", "prijmeni", "telefon",
}


def redact(data, secrets):
    if isinstance(data, dict):
        return {k: "[skryto]" if k.lower() in SENSITIVE else redact(v, secrets) for k, v in data.items()}
    if isinstance(data, list):
        return [redact(v, secrets) for v in data]
    if isinstance(data, str):
        for value in secrets:
            if value:
                data = data.replace(value, "[skryto]")
    return data


def live(report=None):
    passed = failed = unavailable = 0
    secrets = []

    def run(name, function):
        nonlocal passed, failed, unavailable
        try:
            result = function()
            if result is None or result is False:
                raise ValueError("Server nevrátil platný výsledek.")
            detail = f" – {result}" if name in ("Public.getVersion", "Api.getVersion") else ""
            print(f"{color('✓', GREEN)} {name}{detail}")
            if report is not None:
                entry = report[name] = {"stav": "OK"}
                if name not in ("Auth.init", "Public.getS5url", "Api.getUsername"):
                    entry["data"] = redact(result, secrets)
            passed += 1
            return result
        except (UnsupportedFeatureError, BackendError) as error:
            status = "PŘESKOČENO" if isinstance(error, UnsupportedFeatureError) else "NEDOSTUPNÉ"
            reason = redact(str(error).strip(), secrets)
            print(f"{color('!', YELLOW)} {name} – {status.lower()} – {reason}")
            unavailable += 1
            if report is not None:
                report[name] = {"stav": status, "důvod": reason}
        except Exception as error:
            reason = redact(str(error).strip(), secrets)
            print(f"{color('✗', RED)} {name} – {type(error).__name__} {reason}")
            failed += 1
            if report is not None:
                report[name] = {"stav": "CHYBA", "chyba": type(error).__name__, "důvod": reason}

    cislo = input("Číslo jídelny: ").strip()
    username = input("Uživatelské jméno (Enter pro přihlášení přes SID): ").strip()
    if username:
        password = getpass.getpass("Heslo: ")
        secrets.append(password)
    else:
        sid = getpass.getpass("SID: ").strip()
        secrets.append(sid)

    section("Veřejné endpointy")
    run("Public.getJidelny", Public.getJidelny)
    run("Public.getJidelnicek", lambda: Public.getJidelnicek(cislo, "CZ"))
    run("Public.getJidelnicekPage", lambda: Public.getJidelnicekPage(cislo))
    run("Public.getJidelna", lambda: Public.getJidelna(cislo))
    run("Public.getVersion", lambda: Public.getVersion(cislo))
    run("Public.getVersionDetails", lambda: Public.getVersionDetails(cislo))
    s5url = run("Public.getS5url", lambda: Public.getS5url(cislo))

    section("Autentizace")
    if username:
        api = run("Auth.init", lambda: Auth.init(username, password, cislo, zustat_prihlasen=False))
        if api is not None:
            secrets.append(api.sid)
    else:
        api = Api(sid, s5url, cislo) if s5url is not None else None

    checked = False
    if api is not None:
        try:
            checked = check_account(api, run)
        finally:
            if username:
                section("Odhlášení")
                run("Api.logOut", api.logOut)

    summary(passed, failed, unavailable)
    return int(bool(failed) or not checked)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--offline", action="store_true", help="Spustit automatické testy bez sítě")
    mode.add_argument("--json", action="store_true", help="Vypsat odpovědi jako JSON na standardní výstup")
    args = parser.parse_args(argv)
    if args.offline:
        return offline()
    if not args.json:
        return live()

    report = {}
    with redirect_stdout(sys.stderr):
        code = live(report)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return code


if __name__ == "__main__":
    sys.exit(main())
