import io
import json
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

import requests

import strava_cz_api
import test_api
from strava_cz_api import (
    Api, Auth, BackendError, ChybneSID, Filter, NelzePrihlasit, Public, QrPlatbaError, StravaError,
)
from strava_cz_api.action import ERROR_MAP, merge_cookies, raise_api_error


def response(data, status=200):
    result = requests.Response()
    result.status_code = status
    result._content = json.dumps(data).encode()
    return result


class ClientTests(unittest.TestCase):
    """Klient a HTTP požadavky"""

    def setUp(self):
        # Zastavíme volání ještě před odesláním, včetně zápisů objednávek.
        mock = patch("requests.sessions.Session.request")
        self.request = mock.start()
        self.addCleanup(mock.stop)
        self.api = Api("sid", "url", "0000", cookie="a=1")
        self.request.side_effect = [
            response({"verze": ["5.15"]}),
            response({"vydej": 1, "prodej": 1, "pocetJidel": 1, "hodnoceni": 1}),
        ]
        self.api.getVersion()
        self.api.getInfo()
        self.request.reset_mock(side_effect=True)

    def check_request(self, method, path, **fields):
        kwargs = self.request.call_args.kwargs
        self.assertEqual(kwargs["method"].upper(), method)
        self.assertEqual(kwargs["url"], "https://app.strava.cz/api/" + path)
        self.assertEqual(kwargs["timeout"], (10, 60))
        for key, value in fields.items():
            self.assertEqual(kwargs["json"][key], value)

    def test_login_and_cookie_refresh(self):
        """Auth.login a Auth.init – přihlášení a obnova cookies"""
        data = {"sid": "sid", "s5url": "url"}
        login = response(data)
        login.cookies.set("session", "first")
        info = response({"id": "demo"})
        info.cookies.set("session", "next")
        self.request.side_effect = [login, info]
        api = Auth.init("demo", "demo", "0000", lang="SK", zustat_prihlasen=False)
        self.check_request("POST", "login", cislo="0000", jmeno="demo", heslo="demo",
                           lang="SK", zustatPrihlasen=False)
        self.assertEqual(Auth.getCredentials(json.dumps(data)), ("sid", "url"))
        self.assertEqual(api.getUsername(), "demo")
        self.check_request("GET", "nactiVlastnostiPA", sid="sid", url="url",
                           cislo="0000", lang="SK", resetTables=False)
        self.assertIn("session=first", self.request.call_args.kwargs["headers"]["Cookie"])
        self.assertEqual(api.cookie, "NEXT_LOCALE=cs; session=next")

    def test_public(self):
        """Public – jídelny, verze a veřejná nabídka"""
        self.request.return_value = response({"verze": ["5.15"], "urlwsdl_s": ["url"]})
        self.assertEqual(Public.getVersion("0000"), "5.15")
        self.check_request("GET", "s4Polozky", cislo="0000")
        self.assertEqual(Public.getS5url("0000"), "url")
        self.request.side_effect = [response({}), response([]), response([])]
        self.assertEqual(Public.getJidelnicek("0000", "EN"), [])
        self.check_request("GET", "jidelnicky", cislo="0000", s5url="", lang="EN")
        self.assertEqual(Public.getJidelny(), [])
        self.check_request("GET", "zarAMesta")

    def test_menu(self):
        """Api.getJidelnicekToday a Api.getOrderModalDetails – načtení jídla"""
        meal = {"veta": "42", "cisloJidelnicku": "1", "datum": "01.10.2026", "druh": "OB"}
        menu = {"table0": [meal], "table1": []}
        self.request.side_effect = [response(menu), response({}), response({"detail": 1})]
        self.assertEqual(self.api.getJidelnicekToday(), [meal])
        self.check_request("GET", "objednavky", sid="sid", s5url="url", cislo="0000")
        self.assertEqual(self.api.getJidelnicekToday(), [])
        args = test_api.first_meal({"table0": [{}], "table1": [meal]})
        self.assertEqual(self.api.getOrderModalDetails(*args, fetch_gramaze=False), {"detail": 1})
        self.check_request("GET", "orderModalDetails", **dict(meal, datum="2026-10-01"),
                           fetchGramaze=False, fetchHodnoceni=True)

    def test_account(self):
        """Účet, platby a výdej – adresy a parametry požadavků"""
        for method, name, path, args, fields in [
            ("GET", "userInfo", "userInfo", (), {"s5url": "url"}),
            ("GET", "getJidelna", "jidelnaS5", (), {"url": "url"}),
            ("GET", "getHistorieKlienta", "historieKlienta", ("2026-10-01",), {"datum": "2026-10-01"}),
            ("GET", "getPlatby", "platby", (), {"url": "url"}),
            ("GET", "getProtokol", "getProtokol", (), {"uroven": "KP"}),
            ("GET", "getVydej", "vydej", (), {"s5url": "url"}),
            ("POST", "getQrPlatba", "qr", (), {"url": "url"}),
            ("POST", "getPoctyJidel", "poctyJidel", ("2026-10-01",), {"datum": "2026-10-01", "funkce": "D"}),
            ("POST", "getProdej", "prodej", (), {"s5url": "url"}),
        ]:
            with self.subTest(name=name):
                self.request.return_value = response([])
                self.assertEqual(getattr(self.api, name)(*args), [])
                self.check_request(method, path, cislo="0000", **fields)

    def test_messages(self):
        """Api.getMessages a Api.getMessagesAmount – zprávy"""
        for method, fn, path in [("GET", self.api.getMessages, "messagesGetList"),
                                 ("POST", self.api.getMessagesAmount, "messagesGetAmount")]:
            self.request.side_effect = [response({"id": "demo"}), response({})]
            self.assertEqual(fn(), {})
            self.check_request(method, path, idJ="0000", idU="demo")

    def test_changes_return_only_data_and_refresh_cookie(self):
        """Zápisy S5 – požadavky, vrácená data a cookies"""
        for index, (fn, path, args, fields) in enumerate([
            (self.api.postJidlo, "pridejJidloS5", ("42", 1), {"veta": "42", "pocet": 1}),
            (self.api.postDen, "objednejDenS5", ("2026-10-01", 0), {"datum": "2026-10-01", "pocet": 0}),
            (self.api.zmenVydejniMisto, "zmenVydejniMisto", ("42", "2"), {"veta": "42", "vydejniMisto": "2"}),
            (self.api.zmenDietu, "zmenDietu", ("42", "3"), {"veta": "42", "dieta": "3"}),
            (self.api.postOrders, "saveOrders", (), {"xml": None}),
            (self.api.resetChanges, "nactiVlastnostiPA", (), {"resetTables": True}),
            (self.api.zmenJazyk, "zmenJazyk", ("EN",), {"lang": "EN"}),
            (self.api.logOut, "logOut", (), {"lang": "EN"}),
        ]):
            with self.subTest(path=path):
                result = response(True)
                result.cookies.set("session", str(index))
                self.request.return_value = result
                self.assertIs(fn(*args), True)
                self.check_request("POST", path, sid="sid", cislo="0000", url="url", **fields)
                self.assertEqual(self.api.cookie, f"a=1; session={index}")

    def test_invalid_language(self):
        """Odmítnutí nepodporovaného jazyka"""
        with self.assertRaises(ValueError):
            Auth.login("demo", "demo", "0000", lang="DE")
        with self.assertRaises(ValueError):
            Api("sid", "url", "0000", lang="DE")
        with self.assertRaises(ValueError):
            self.api.zmenJazyk("DE")
        with self.assertRaises(ValueError):
            Public.getJidelnicek("0000", lang="DE")
        self.request.assert_not_called()

    def test_api_error_precedes_http_error(self):
        """Přednost chyby Stravy před HTTP chybou"""
        self.request.return_value = response({"state": "error", "number": "15"}, 403)
        with self.assertRaises(ChybneSID):
            self.api.zmenJazyk("SK")
        self.assertEqual(self.api.lang, "CZ")

    def test_qr_555_is_retryable_on_same_session(self):
        """Api.getQrPlatba – opakování po HTTP 555"""
        error = {"state": "error", "number": 35, "message": "Chybí výpočet částky.",
                 "backend": {"WSOQRPlatbaResult": 35, "QR": None}}
        self.request.side_effect = [response(error, 555), response({"info": {}})]
        with self.assertRaisesRegex(QrPlatbaError, "výpočet částky") as caught:
            self.api.getQrPlatba()
        self.assertIsInstance(caught.exception, NelzePrihlasit)
        self.assertTrue(self.api.supports("getQrPlatba"))
        self.request.assert_called_once()
        self.assertEqual(self.api.getQrPlatba(), {"info": {}})
        self.assertEqual(self.request.call_count, 2)
        self.check_request("POST", "qr", sid="sid")

    def test_code_35_outside_qr_and_other_qr_errors(self):
        """Chyba 35 mimo QR a jiné chyby QR"""
        self.request.side_effect = [response({"state": "error", "number": "35"}, 555),
                                    response({"state": "error", "number": 3002}, 555)]
        with self.assertRaises(NelzePrihlasit) as caught:
            Auth.login("demo", "demo", "0000")
        self.assertIs(type(caught.exception), NelzePrihlasit)
        with self.assertRaises(BackendError):
            self.api.getQrPlatba()

    def test_http_and_json_errors(self):
        """Chyba HTTP, neplatný JSON a vypršení časového limitu"""
        self.request.return_value = response({}, 500)
        with self.assertRaises(requests.HTTPError):
            self.api.getInfo()
        self.request.return_value._content = b"<html>error</html>"
        with self.assertRaises(requests.HTTPError):
            self.api.postOrders()
        self.request.return_value.status_code = 200
        with self.assertRaises(requests.exceptions.JSONDecodeError):
            self.api.getInfo()
        self.request.side_effect = requests.Timeout
        with self.assertRaises(requests.Timeout):
            self.api.getInfo()

    def test_live_script_read_only(self):
        """Živý test bez změn objednávek a nastavení"""
        for username in ("tester", ""):
            with self.subTest(username=username), redirect_stdout(io.StringIO()), \
                    patch("builtins.input", side_effect=["0123", username]), \
                    patch("getpass.getpass", return_value="secret"):
                self.request.reset_mock()
                self.request.return_value = response({"sid": "sid", "s5url": "url", "id": "tester",
                                                      "verze": ["5.15"], "urlwsdl_s": ["url"]})
                self.assertEqual(test_api.main([]), 0)
                paths = [call.kwargs["url"].split("/")[-1] for call in self.request.call_args_list]
                self.assertEqual(paths.count("login"), int(bool(username)))
                self.assertEqual(paths.count("logOut"), int(bool(username)))
                self.assertFalse({"saveOrders", "pridejJidloS5", "objednejDenS5", "zmenJazyk",
                                  "zmenDietu", "zmenVydejniMisto"}.intersection(paths))
                self.assertFalse(any(c.kwargs["json"].get("resetTables") for c in self.request.call_args_list))

    def test_invalid_sid_stops_account_checks(self):
        """Zastavení kontrol účtu při neplatném SID"""
        def reply(method, url, **kwargs):
            if url.endswith("/nactiVlastnostiPA"):
                return response({"state": "error", "number": 15})
            return response({})

        self.request.side_effect = reply
        output = io.StringIO()
        with redirect_stdout(output), patch("builtins.input", side_effect=["0123", ""]), \
                patch("getpass.getpass", return_value="secret"):
            self.assertEqual(test_api.main([]), 1)
        self.assertIn("ChybneSID", output.getvalue())
        self.assertNotIn("secret", output.getvalue())
        self.assertTrue(self.request.call_args.kwargs["url"].endswith("/nactiVlastnostiPA"))


class HelperTests(unittest.TestCase):
    """Pomocné funkce"""

    def test_errors(self):
        """Převod kódů Stravy na výjimky"""
        for number, error in ERROR_MAP.items():
            self.assertIs(getattr(strava_cz_api, error.__name__), error)
            with self.subTest(number=number), self.assertRaises(error):
                raise_api_error({"state": "error", "number": number})
        with self.assertRaisesRegex(StravaError, "123456"):
            raise_api_error({"state": "error", "number": 123456})

    def test_cookie_values(self):
        """Sloučení cookies s rovnítky v hodnotách"""
        self.assertEqual(merge_cookies("a=x==; b=1", {"b": "2"}), "a=x==; b=2")

    def test_filter(self):
        """Filter.filter_json – výběr polí z jídelníčku"""
        data = {"table0": [{"veta": "1", "nazev": "Oběd"}], "version": 5}
        filtered = {"table0": [{"nazev": "Oběd"}], "version": 5}
        self.assertEqual(Filter.filter_json("NAZEV", data), filtered)
        self.assertEqual(json.loads(Filter.filter_json(["nazev"], json.dumps(data))), filtered)
        self.assertEqual(Filter.filter_json([], data), data)
        self.assertEqual(Filter.filter_json("veta", data["table0"]), [{"veta": "1"}])
