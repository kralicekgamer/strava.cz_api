import inspect
import unittest
from html import unescape
from unittest.mock import patch
from xml.etree import ElementTree

from strava_cz_api import Api, Auth, NelzePrihlasit, QrPlatbaError, Public, UnsupportedFeatureError
from strava_cz_api.compat import S4, S5_13


class CompatibilityTests(unittest.TestCase):
    """Kompatibilita S4 a S5"""

    def setUp(self):
        for name in ("Get.call", "Post.call"):
            mock = patch("strava_cz_api.strava." + name, return_value=({}, "cookie"))
            setattr(self, name.split(".")[0].lower(), mock.start())
            self.addCleanup(mock.stop)

    def test_all_methods_have_a_rule(self):
        """Pravidla dostupnosti pro všechny metody"""
        names = {name for name, _ in inspect.getmembers(Api, inspect.isfunction)
                 if not name.startswith("_") and name != "supports"}
        self.assertEqual(names, S5_13 | {"postOrdersS4"})

    def test_s4_blocks_all_s5_calls(self):
        """S4 – blokování metod S5"""
        api = Api("sid", "", "0000")
        self.get.return_value = ({"verze": ["4.51"]}, "")
        self.assertEqual(api.getVersion(), "4.51")
        for method in S5_13 - S4:
            with self.subTest(method=method):
                self.assertFalse(api.supports(method))
                with self.assertRaises(UnsupportedFeatureError):
                    if method == "zmenJazyk":
                        api.zmenJazyk("EN")
                    else:
                        getattr(api, method)()
        with self.assertRaises(UnsupportedFeatureError):
            api.getInfo(resetTables=True)
        self.get.assert_called_once()
        self.post.assert_not_called()
        self.assertEqual(api.lang, "CZ")

    def test_canteen_fallback_and_version_details(self):
        """Api.getJidelna a Public.getVersionDetails – rozlišení S4 a S5"""
        api = Api("sid", "", "0000")
        data = {"verze": ["4.51"], "urlwsdl_s": [""]}
        self.get.return_value = (data, "")
        self.assertEqual(api.getJidelna(), data)
        self.assertTrue(self.get.call_args.args[0].endswith("/s4Polozky"))
        with self.assertRaises(UnsupportedFeatureError):
            Public.getVersionDetails("0000")
        self.post.assert_not_called()
        self.get.return_value = ({"verze": ["5.15"], "urlwsdl_s": ["url"]}, "")
        Public.getVersionDetails("1234")
        self.assertTrue(self.post.call_args.args[0].endswith("/verzeS5"))
        self.assertTrue(self.post.call_args.args[1]["getLastActualization"])
        Public.getJidelnicekPage("0000", "SK")
        self.assertEqual(self.post.call_args.args[1], {"cislo": "0000", "lang": "SK"})

    def test_version_boundaries_and_cache(self):
        """Api.getVersion – porovnání verzí a obnovení uložené verze"""
        for version, s5, lang in [
            (None, False, False), ("unknown", False, False), ("4.65", False, False),
            ("5.9", True, False), ("5.12", True, False), ("5.13", True, True),
            ("5.15H", True, True), ("5.15.1", True, True),
        ]:
            with self.subTest(version=version), patch.object(Public, "getVersion", return_value=version) as lookup:
                api = Api("sid", "url", "1234")
                self.assertTrue(api.supports("getPlatby"))
                self.assertFalse(api.supports("getPlaty"))
                self.assertEqual(api.supports("getProtokol"), s5)
                self.assertEqual(api.supports("zmenJazyk"), lang)
                lookup.assert_called_once_with("1234")
                api.getVersion(refresh=True)
                self.assertEqual(lookup.call_count, 2)
                if not lang:
                    with self.assertRaises(UnsupportedFeatureError):
                        api.zmenJazyk("EN")
        self.post.assert_not_called()

    def test_s4_xml(self):
        """Api.postOrdersS4 – kontrola změn a výsledného XML"""
        api = Api("sid", "", "0000")
        self.get.return_value = ({"verze": ["4.51"]}, "")
        changes = [{"datum": "01.09.2026", "druh": "A", "pocet": 0},
                   {"datum": "2026-09-01", "druh": "B", "pocet": 1}]
        for invalid in [[], changes * 2, [dict(changes[0], druh="OB")],
                        [dict(changes[0], pocet=-1)], [dict(changes[0], datum="31.02.2026")]]:
            with self.assertRaises(ValueError):
                api.postOrdersS4(invalid)
        self.post.assert_not_called()
        api.postOrdersS4(changes)
        url, data = self.post.call_args.args
        self.assertTrue(url.endswith("/saveOrders"))
        self.assertEqual(data["url"], "")
        self.assertIn("&lt;VFPData&gt;", data["xml"])
        doc = ElementTree.fromstring(unescape(data["xml"]))
        self.assertEqual(doc.tag, "VFPData")
        self.assertEqual(doc[0].tag, "{http://www.w3.org/2001/XMLSchema}schema")
        rows = [tuple(field.text for field in row) for row in doc.findall("rozpisobjednavek")]
        self.assertEqual(rows, [("2026-09-01", "A", "0"), ("2026-09-01", "B", "1")])

    def test_s5_does_not_send_s4_orders(self):
        """S5 – zákaz odeslání dávky S4"""
        self.get.return_value = ({"verze": ["5.15"]}, "")
        for url in ("", "url"):
            api = Api("sid", url, "1234")
            with self.assertRaises(UnsupportedFeatureError):
                api.postOrdersS4([])
            self.assertEqual(api.supports("postOrders"), bool(url))
        self.post.assert_not_called()

    def test_permissions_from_login_and_refresh(self):
        """Api.supports – oprávnění z přihlášení a jejich obnova"""
        self.post.return_value = ({"sid": "sid", "s5url": "url",
                                   "uzivatel": {"vydej": 0, "prodej": "0", "pocetJidel": 0}}, "")
        api = Auth.init("demo", "demo", "1234")
        self.post.reset_mock()
        self.get.return_value = ({"verze": ["5.15"]}, "")
        for fn, args in [(api.getVydej, ()), (api.getProdej, ()), (api.getPoctyJidel, ("2026-01-01",))]:
            with self.assertRaises(UnsupportedFeatureError):
                fn(*args)
        self.get.assert_called_once()
        self.post.assert_not_called()
        self.get.return_value = ({"prodej": 1, "vydej": "1", "pocetJidel": "1"}, "")
        api.getInfo()
        for name in ("getVydej", "getProdej", "getPoctyJidel"):
            self.assertTrue(api.supports(name))

    def test_missing_flags_block_calls_until_refreshed(self):
        """Blokování výdeje, prodeje a počtů jídel při chybějících příznacích"""
        api = Api("sid", "url", "1234")
        self.get.side_effect = [
            ({"verze": ["5.15"]}, ""), ({}, ""),
            ({"verze": ["5.15"]}, ""), ({"vydej": 1, "prodej": 1, "pocetJidel": "1"}, ""),
        ]
        methods = [(api.getProdej, ()), (api.getPoctyJidel, ("2026-01-01",)), (api.getVydej, ())]
        for fn, args in methods:
            with self.assertRaises(UnsupportedFeatureError):
                fn(*args)
        self.assertEqual(self.get.call_count, 2)
        self.post.assert_not_called()
        api.getVersion(refresh=True)
        for fn, _ in methods:
            self.assertTrue(api.supports(fn.__name__))
        self.assertEqual(self.get.call_count, 4)

    def test_qr_error_allows_retry(self):
        """QR – zachování dostupnosti po chybě 35"""
        api = Api("sid", "url", "1234")
        self.get.return_value = ({"verze": ["5.15"]}, "")
        self.post.side_effect = [NelzePrihlasit("QR"), ({"info": {}}, "new-cookie")]
        with self.assertRaises(QrPlatbaError) as caught:
            api.getQrPlatba()
        self.assertIsInstance(caught.exception, NelzePrihlasit)
        self.assertTrue(api.supports("getQrPlatba"))
        self.assertEqual(api.getQrPlatba(), {"info": {}})
        self.assertEqual(api.cookie, "new-cookie")
        self.assertEqual(self.post.call_count, 2)

    def test_disabled_orders(self):
        """Blokace jídelníčku a změn objednávek"""
        api = Api("sid", "url", "1234")
        self.get.return_value = ({"verze": "5.15"}, "")
        api.getVersion()
        self.get.return_value = ({"blokace": "true"}, "")
        self.assertTrue(api.supports("getJidelnicekToday"))
        with self.assertRaises(UnsupportedFeatureError):
            api.postJidlo("42", 1)
        self.get.return_value = ({"zakazPrihlaskou": "1"}, "")
        api.getInfo()
        self.get.reset_mock()
        with self.assertRaises(UnsupportedFeatureError):
            api.getJidelnicekToday()
        with self.assertRaises(UnsupportedFeatureError):
            api.postOrders()
        self.get.assert_not_called()
        self.post.assert_not_called()
