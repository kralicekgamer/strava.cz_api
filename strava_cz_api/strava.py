import json

from .action import Get, NelzePrihlasit, Post, QrPlatbaError
from .compat import (
    FLAGS, MENU, ORDER_CHANGES, S4, S5_13,
    UnsupportedFeatureError, requires_support, supported_methods, version_number,
)
from .orders import iso_date, orders_xml


class Api:
    def __init__(self, sid, s5url, cislo_jidelny, cookie="NEXT_LOCALE=cs; multiContextSession=%7B%22printOpen%22%3A%7B%22value%22%3Afalse%2C%22expiration%22%3A-1%7D%7D", lang="CZ"):
        if lang not in ("CZ", "EN", "SK"):
            raise ValueError("Podporované jazyky: EN, CZ, SK")
        
        self.sid = sid
        self.lang = lang
        self.cislo_jidelny = cislo_jidelny
        self.cookie = cookie
        self.s5url = s5url
        self._features = None

        self.base = "https://app.strava.cz/api"

    def getVersion(self, refresh=False):
        """Načte verzi jednou pro daného klienta. refresh=True obnoví i kontroly účtu."""
        if refresh or not hasattr(self, "_version"):
            self._version = Public.getVersion(self.cislo_jidelny)
            if refresh:
                self._features = None
        return self._version

    def _set_features(self, info):
        keys = (*FLAGS.values(), "hodnoceni", "zakazPrihlaskou", "blokace")
        self._features = {key: info.get(key) for key in keys}

    def _feature(self, key):
        if self._features is None:
            self.getInfo()
        return self._features.get(key)

    def supports(self, method):
        """Ověří název metody bez volání jejího endpointu."""
        if method not in S4:
            if method not in S5_13 and method != "postOrdersS4":
                return False
            if method not in supported_methods(self.getVersion(), self.s5url):
                return False
        if method in MENU and self._feature("zakazPrihlaskou") in (1, "1"):
            return False
        if method in ORDER_CHANGES and self._feature("blokace") in (True, "true", "1"):
            return False
        if method in FLAGS:
            return self._feature(FLAGS[method]) in (1, "1")
        return True

    def _require(self, method):
        if not self.supports(method):
            raise UnsupportedFeatureError(f"{method} není pro tuto verzi jídelny nebo účet dostupná.")

    def _get(self, url, payload):
        data, self.cookie = Get.call(url, payload, cookie=self.cookie)
        return data

    def _post(self, url, payload):
        data, self.cookie = Post.call(url, payload, cookie=self.cookie)
        return data

    def getJidelnicekToday(self):
        """
        Vrátí první tabulku jídelníčku (table0).

        :return: list[dict]
        """
        return self.getJidelnicekAll().get("table0", [])

    @requires_support
    def getJidelnicekAll(self):
        """
        Vrátí celý jídelníček.

        :return: dict
        """
        url = f"{self.base}/objednavky"

        payload = {
            "cislo": self.cislo_jidelny,
            "sid": self.sid,
            "s5url": self.s5url,
            "lang": self.lang,
            "konto": 0,
            "podminka": "",
            "ignoreCert": "false"
        }

        return self._get(url, payload)
    
    def userInfo(self):
        """
        Vrátí podrobné informace o uživateli.
        Vyplatí se používat jen pokud potřebujete něco co není v Api.getInfo().

        :return: dict 
        """

        url = f"{self.base}/userInfo"

        payload = {
            "sid": self.sid,
            "s5url": self.s5url,
            "cislo": self.cislo_jidelny,
            "ignoreCert": "false",
            "lang": self.lang
        }

        return self._get(url, payload)

    def getInfo(self, resetTables=False):
        """
        Vrátí info o uživateli.

        :return: dict
        """
        if resetTables:
            self._require("resetChanges")
        url = f"{self.base}/nactiVlastnostiPA"

        payload = {
            "sid": self.sid,
            "url": self.s5url,
            "cislo": self.cislo_jidelny,
            "ignoreCert": "false",
            "lang": self.lang,
            "getText": True,
            "checkVersion": True,
            "resetTables" : resetTables,
            "frontendFunction": "refreshInformations"
        }

        info = self._get(url, payload)
        self._set_features(info)
        return info

    def getUsername(self):
        """
        Vrátí uživatelské jméno.

        :return: str
        """
        return self.getInfo().get("id")

    def getJidelna(self):
        """
        Získá informaci o jídelně.

        :return: dict
        """
        if not self.s5url or version_number(self.getVersion()) < (5, 0):
            return Public.getJidelna(self.cislo_jidelny)
        url = f"{self.base}/jidelnaS5"

        payload = {
            "cislo": self.cislo_jidelny,
            "url": self.s5url,
            "lang": self.lang,
            "ignoreCert": "false"
        }

        return self._get(url, payload)

    @requires_support
    def getHistorieKlienta(self, date):
        """
        Získá info o historii objednávek.
        
        date = počáteční datum měsíce (např. 2025-01-01).

        :return: dict
        """
        url = f"{self.base}/historieKlienta"

        payload = {
            "sid": self.sid,
            "url": self.s5url,
            "cislo": self.cislo_jidelny,
            "datum": date,
            "lang": self.lang,
            "ignoreCert": "false"
        }

        return self._get(url, payload)

    def getPlatby(self):
        """
        Vrátí platby na účtu.

        :return: dict nebo list
        """
        url = f"{self.base}/platby"

        payload = {
            "sid": self.sid,
            "url": self.s5url,
            "cislo": self.cislo_jidelny,
            "lang": self.lang,
            "ignoreCert": "false"
        }

        return self._get(url, payload)

    def getMessages(self):
        """
        Vrátí zprávy poslané uživatelovi.

        :return: dict
        """
        url = f"{self.base}/messagesGetList"

        payload = {
            "sid": "",
            "idO":"",
            "idJ": self.cislo_jidelny,
            "idU": self.getUsername(),
            "typZpravy": ""
        }

        return self._get(url, payload)

    @requires_support
    def getProtokol(self):
        """
        Vrátí protokol.

        :return: list
        """
        url = f"{self.base}/getProtokol"

        payload = {
            "cislo": self.cislo_jidelny,
            "s5url": self.s5url,
            "sid": self.sid,
            "ignoreCert": "false",
            "lang": self.lang,
            "uroven": "KP",
            "evCislo": 0
        }

        return self._get(url, payload)

    @requires_support
    def getVydej(self):
        """
        Vrátí list vydaných jídel.

        :return: list nebo dict
        """
        url = f"{self.base}/vydej"

        payload = {
            "cislo": self.cislo_jidelny,
            "s5url": self.s5url,
            "sid": self.sid,
            "ignoreCert": "false",
            "lang": self.lang,
        }

        return self._get(url, payload)

    @requires_support
    def postJidlo(self, veta, stav):
        """
        Přihlásí nebo odhlásí jídlo.
        
        veta = číslo políčka/jídla - jde získat např. z getJidelnicekAll()
        stav = 0 odhlásit, 1 přihlásit

        :return: dict
        """
        url = f"{self.base}/pridejJidloS5"

        payload = {
            "cislo": self.cislo_jidelny,
            "sid": self.sid,
            "url": self.s5url,
            "veta": veta, 
            "pocet": stav, # 0 odhlásit, 1 přihlásit
            "lang": self.lang,
            "ignoreCert": "false"
        }

        return self._post(url, payload)

    @requires_support
    def postOrdersS4(self, zmeny):
        """Uloží změny S4 najednou. Každý řádek obsahuje datum, druh a pocet."""
        return self._save_orders(orders_xml(zmeny))

    @requires_support
    def postOrders(self):
        """
        Uloží objednávky.

        :return: dict
        """
        return self._save_orders(None)

    def _save_orders(self, xml):
        url = f"{self.base}/saveOrders"

        payload = {
            "cislo": self.cislo_jidelny,
            "sid": self.sid,
            "url": self.s5url,
            "xml": xml,
            "lang": self.lang,
            "ignoreCert": "false"
        }
        
        return self._post(url, payload)

    @requires_support
    def postDen(self, datum, stav):
        """
        Přihlásí nebo odhlásí celý den.
        
        datum = datum dne jaký chceme odhlásit (např. 2025-12-30)
        stav = 0 odhlásit, 1 přihlásit

        :return: dict
        """
        url = f"{self.base}/objednejDenS5"

        payload = {
            "cislo": self.cislo_jidelny,
            "sid": self.sid,
            "url": self.s5url,
            "datum": datum,
            "pocet": stav,
            "lang": self.lang,
            "ignoreCert": "false"
        }

        return self._post(url, payload)

    @requires_support
    def resetChanges(self):
        """
        Resetuje neuložené změny v komunikaci. Může trvat dlouho!

        :return: dict
        """
        url = f"{self.base}/nactiVlastnostiPA"

        payload = {
            "sid": self.sid,
            "url": self.s5url,
            "cislo": self.cislo_jidelny,
            "ignoreCert": "false",
            "lang": self.lang,
            "getText": True,
            "checkVersion": True,
            "resetTables" : True,
            "frontendFunction": "refreshInformations"
        }

        return self._post(url, payload)

    def zmenJazyk(self, lang):
        """
        Změní jazyk uživatele.

        lang = CZ, EN nebo SK

        :return: dict
        """
        if lang not in ("CZ", "EN", "SK"):
            raise ValueError("Podporované jazyky: EN, CZ, SK")

        self._require("zmenJazyk")
        url = f"{self.base}/zmenJazyk"

        payload = {
            "cislo": self.cislo_jidelny,
            "sid": self.sid,
            "url": self.s5url,
            "lang": lang,
            "ignoreCert": "false"
        }

        data = self._post(url, payload)
        self.lang = lang
        return data

    @requires_support
    def getOrderModalDetails(self, veta, cislo_jidelnicku, datum, druh, fetch_gramaze=True, fetch_hodnoceni=True):
        """
        Vrátí detail jídla (gramáže, hodnocení).

        veta = číslo políčka/jídla - jde získat např. z getJidelnicekAll()
        cislo_jidelnicku, datum, druh = hodnoty jídla z getJidelnicekAll()
        fetch_gramaze = načíst gramáže
        fetch_hodnoceni = načíst hodnocení

        :return: dict
        """
        url = f"{self.base}/orderModalDetails"

        payload = {
            "sid": self.sid,
            "url": self.s5url,
            "cislo": self.cislo_jidelny,
            "veta": veta,
            "ignoreCert": "false",
            "lang": self.lang,
            "cisloJidelnicku": cislo_jidelnicku,
            "datum": iso_date(datum),
            "druh": druh,
            "fetchGramaze": fetch_gramaze,
            "fetchHodnoceni": fetch_hodnoceni and self._feature("hodnoceni") in (1, "1")
        }

        return self._get(url, payload)

    @requires_support
    def zmenVydejniMisto(self, veta, vydejni_misto):
        """
        Změní výdejní místo jídla.

        veta = číslo políčka/jídla - jde získat např. z getJidelnicekAll()
        vydejni_misto = číslo výdejního místa

        :return: dict
        """
        url = f"{self.base}/zmenVydejniMisto"

        payload = {
            "cislo": self.cislo_jidelny,
            "sid": self.sid,
            "url": self.s5url,
            "veta": veta,
            "vydejniMisto": vydejni_misto,
            "lang": self.lang,
            "ignoreCert": "false"
        }

        return self._post(url, payload)

    @requires_support
    def zmenDietu(self, veta, dieta):
        """
        Změní dietu jídla.

        veta = číslo políčka/jídla - jde získat např. z getJidelnicekAll()
        dieta = číslo diety

        :return: dict
        """
        url = f"{self.base}/zmenDietu"

        payload = {
            "cislo": self.cislo_jidelny,
            "sid": self.sid,
            "url": self.s5url,
            "veta": veta,
            "dieta": dieta,
            "lang": self.lang,
            "ignoreCert": "false"
        }

        return self._post(url, payload)

    @requires_support
    def getQrPlatba(self):
        """
        Načte podklady pro QR platbu. Platbu neodesílá.

        :raises QrPlatbaError: Server vrátil kód 35 pro /api/qr.
        :return: dict
        """
        url = f"{self.base}/qr"

        payload = {
            "sid": self.sid,
            "url": self.s5url,
            "cislo": self.cislo_jidelny,
            "lang": self.lang,
            "ignoreCert": "false"
        }

        try:
            return self._post(url, payload)
        except NelzePrihlasit as error:
            raise QrPlatbaError(str(error)) from error

    @requires_support
    def getPoctyJidel(self, datum):
        """
        Vrátí počty objednaných jídel za den.

        datum = datum dne (např. 2025-12-30)

        :return: list
        """
        url = f"{self.base}/poctyJidel"

        payload = {
            "cislo": self.cislo_jidelny,
            "url": self.s5url,
            "sid": self.sid,
            "funkce": "D",
            "datum": datum,
            "ignoreCert": "false",
            "lang": self.lang
        }

        return self._post(url, payload)

    @requires_support
    def getProdej(self):
        """
        Vrátí seznam prodejů (nákupů) uživatele.

        :return: list
        """
        url = f"{self.base}/prodej"

        payload = {
            "cislo": self.cislo_jidelny,
            "s5url": self.s5url,
            "sid": self.sid,
            "ignoreCert": "false",
            "lang": self.lang
        }

        return self._post(url, payload)

    def getMessagesAmount(self):
        """
        Vrátí počet nepřečtených zpráv (JidelnaNeprectene, MarketingNeprectene).

        :return: dict
        """
        url = f"{self.base}/messagesGetAmount"

        payload = {
            "sid": "",
            "idO": "",
            "idJ": self.cislo_jidelny,
            "idU": self.getUsername()
        }

        return self._post(url, payload)

    def logOut(self):
        """
        Odhlásí uživatele.

        :return: bool
        """
        url = f"{self.base}/logOut"

        payload = {
            "sid": self.sid,
            "cislo": self.cislo_jidelny,
            "url": self.s5url,
            "lang": self.lang,
            "ignoreCert": "false"
        }

        return self._post(url, payload)


class Public:
    @staticmethod
    def getJidelnicekPage(cislo_jidelny, lang="CZ"):
        """Veřejná stránka jídelníčku včetně údajů jídelny a rozsahu objednávek."""
        if lang not in ("CZ", "EN", "SK"):
            raise ValueError("Podporované jazyky: EN, CZ, SK")
        data, _ = Post.call("https://app.strava.cz/api/jidelnickyPage", {
            "cislo": cislo_jidelny, "lang": lang
        }, "NEXT_LOCALE=cs")
        return data

    @staticmethod
    def getVersionDetails(cislo_jidelny):
        """Verze Stravného a webových služeb včetně poslední aktualizace (S5)."""
        if version_number(Public.getVersion(cislo_jidelny)) < (5, 0):
            raise UnsupportedFeatureError("getVersionDetails vyžaduje Stravné 5.")
        url = Public.getS5url(cislo_jidelny)
        if not url:
            raise UnsupportedFeatureError("Jídelna nemá s5url.")
        data, _ = Post.call("https://app.strava.cz/api/verzeS5", {
            "cislo": cislo_jidelny, "url": url, "lang": "CZ",
            "ignoreCert": False, "getLastActualization": True
        }, "NEXT_LOCALE=cs")
        return data

    @staticmethod
    def getJidelnicek(cislo_jidelny, lang="CZ"):
        """
        Získání veřejného jídelníčku.

        :return: list
        """
        if lang not in ("CZ", "EN", "SK"):
            raise ValueError("Podporované jazyky: EN, CZ, SK")

        url = "https://app.strava.cz/api/jidelnicky"

        payload = {
            "cislo": cislo_jidelny,
            "s5url": Public.getS5url(cislo_jidelny),
            "lang": lang,
            "ignoreCert": False
        }

        data, _ = Get.call(url, payload)
        return data

    @staticmethod
    def getJidelna(cislo_jidelny):
        """
        Vrátí informaci o jídelně.

        :return: dict
        """
        url = "https://app.strava.cz/api/s4Polozky"

        payload = {
            "cislo": cislo_jidelny,
            "lang": "CZ",
            "polozky": "V_NAZEV,V_ULICE,V_MESTO,V_PSC,V_TELEFON,V_UCET,V_EMAIL,V_URL,DATCAS_AKT,VERZE,URLWSDL_S-URL,GPSDELKA,GPSSIRKA,IGN_CERT,TEXT_ANON,LOGO"
        }

        data, _ = Get.call(url, payload)
        return data

    @staticmethod
    def getVersion(cislo_jidelny):
        """
        Pomocná metoda co vrátí verzi softwaru jídelny.

        :return: str nebo None
        """
        verze = Public.getJidelna(cislo_jidelny).get("verze")
        if isinstance(verze, str):
            return verze or None
        return verze[0] if verze else None

    @staticmethod
    def getS5url(cislo_jidelny):
        """
        Pomocná metoda co vrátí URL jídelny.

        :return: str - s5url jídelny
        """
        urls = Public.getJidelna(cislo_jidelny).get("urlwsdl_s")
        if isinstance(urls, str):
            return urls
        return urls[0] if urls else ""

    @staticmethod
    def getJidelny():
        """
        Vrátí seznam všech jídelen a jejich čísel.

        :return: list
        """
        url = "https://app.strava.cz/api/zarAMesta"
        
        payload = {
            "lang": "CZ"
        }

        data, _ = Get.call(url, payload)
        return data


class Auth:
    @staticmethod
    def init(username, password, cislo_jidelny, lang="CZ", zustat_prihlasen=True, cookie="NEXT_LOCALE=cs"):
        """
        Přihlásí uživatele a vrátí připravený objekt Api.

        :return: Api
        """
        data, session_cookie = Auth.login(
            username,
            password,
            cislo_jidelny,
            lang=lang,
            zustat_prihlasen=zustat_prihlasen,
            cookie=cookie
        )
        sid, s5url = Auth.getCredentials(data)
        api = Api(sid, s5url, cislo_jidelny, cookie=session_cookie, lang=lang)
        if isinstance(data, dict) and isinstance(data.get("uzivatel"), dict):
            api._set_features(data["uzivatel"])
        return api

    @staticmethod
    def login(username, password, cislo_jidelny, lang="CZ", zustat_prihlasen=True, cookie="NEXT_LOCALE=cs"):
        """
        Přihlásí uživatele a vrátí data a session cookies pro další komunikaci.

        :return: tuple[dict, str]
        """
        if lang not in ("CZ", "EN", "SK"):
            raise ValueError("Podporované jazyky: EN, CZ, SK")
        
        url = "https://app.strava.cz/api/login"

        payload = {
            "cislo": cislo_jidelny,
            "jmeno": username,
            "heslo": password,
            "zustatPrihlasen": zustat_prihlasen,
            "environment": "W",
            "lang": lang
        }

        return Post.call(url, payload, cookie)

    @staticmethod
    def getCredentials(data):
        """
        Vyfiltruje SID a s5url z funkce login.

        :return: tuple[str, str]
        """
        parsed_data = json.loads(data) if isinstance(data, str) else data
        sid = parsed_data.get("sid")
        s5url = parsed_data.get("s5url")
        return sid, s5url
