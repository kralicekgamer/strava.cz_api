import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest.mock import patch

import test_api as cli
from strava_cz_api import BackendError, QrPlatbaError, UnsupportedFeatureError


class EndpointScriptTests(unittest.TestCase):
    """Spuštění testů a výpis výsledků"""

    def setUp(self):
        for name in ("Public", "Api", "Auth"):
            mock = patch.object(cli, name)
            setattr(self, name, mock.start())
            self.addCleanup(mock.stop)
        self.Public.getJidelny.return_value = []
        self.Public.getJidelna.return_value = {}
        self.Public.getS5url.return_value = "url"
        self.Public.getVersion.return_value = "4.51"
        self.Public.getJidelnicek.return_value = []
        self.Public.getJidelnicekPage.return_value = {"meals": [], "canteen": {"s5url": "private"}}
        self.Public.getVersionDetails.side_effect = UnsupportedFeatureError("Jen S5")

        self.api = self.Auth.init.return_value = self.Api.return_value
        self.api.sid = "private-session"
        for name in ("getJidelnicekAll", "userInfo", "getJidelna", "getMessages",
                     "getProtokol", "getMessagesAmount", "getHistorieKlienta"):
            getattr(self.api, name).return_value = {}
        for name in ("getJidelnicekToday", "getVydej", "getPoctyJidel", "getPlatby", "getProdej"):
            getattr(self.api, name).return_value = []
        self.api.getInfo.return_value = {"sid": "private-session"}
        self.api.logOut.return_value = True
        self.api.getVersion.return_value = "4.51"
        self.api.supports.return_value = True
        self.api.getQrPlatba.side_effect = UnsupportedFeatureError("Jen S5")

    def invoke(self, username="tester", args=("--json",)):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err), \
                patch("builtins.input", side_effect=["0123", username]) as prompts, \
                patch("getpass.getpass", return_value="private-session") as hidden:
            code = cli.main(list(args))
        self.assertEqual(prompts.call_count, 2)
        hidden.assert_called_once_with("Heslo: " if username else "SID: ")
        self.assertNotIn("private", out.getvalue() + err.getvalue())
        if "--json" in args:
            self.assertIn("Souhrn", err.getvalue())
            return code, json.loads(out.getvalue())
        return code, out.getvalue()

    def test_password_login_and_logout(self):
        """Přihlášení heslem a odhlášení nové relace"""
        code, report = self.invoke()
        self.assertEqual(code, 0)
        self.Auth.init.assert_called_once_with("tester", "private-session", "0123", zustat_prihlasen=False)
        self.assertEqual(report["Public.getVersionDetails"]["stav"], "PŘESKOČENO")
        self.assertEqual(report["Api.getQrPlatba"]["stav"], "PŘESKOČENO")
        self.api.logOut.assert_called_once()

    def test_sid_qr_without_logout(self):
        """Enter místo jména – skrytí SID v JSON a zachování relace"""
        self.api.getQrPlatba.side_effect = None
        self.api.getQrPlatba.return_value = {"info": {"CisloUctu": "private", "VS": "private"}}
        code, report = self.invoke(username="")
        self.assertEqual(code, 0)
        self.Api.assert_called_once_with("private-session", "url", "0123")
        self.Auth.init.assert_not_called()
        self.assertEqual(report["Api.getQrPlatba"]["stav"], "OK")
        self.api.logOut.assert_not_called()

    def test_writes_are_only_reported(self):
        """Dostupné zápisy se pouze vypíšou"""
        _, report = self.invoke()
        for name in ("postOrdersS4", "postJidlo", "postDen", "postOrders", "resetChanges",
                     "zmenDietu", "zmenVydejniMisto", "zmenJazyk"):
            self.assertTrue(report["Api.supports"]["data"][name])
            getattr(self.api, name).assert_not_called()

    def test_summary_after_qr_error(self):
        """Souhrn a odhlášení po chybě QR"""
        self.api.getQrPlatba.side_effect = QrPlatbaError("Chyba 35 private-session")
        code, output = self.invoke(args=())
        self.assertEqual(code, 1)
        self.assertIn("✓ Api.getInfo", output)
        self.assertIn("✗ Api.getQrPlatba", output)
        self.assertIn("✓ Api.logOut", output)
        self.assertIn("✗ FAIL: 1", output)

    def test_unavailable_endpoint_does_not_stop_checks(self):
        """Nedostupná veřejná metoda nezastaví kontroly účtu"""
        self.Public.getVersionDetails.side_effect = BackendError("3002")
        code, report = self.invoke()
        self.assertEqual(code, 0)
        self.assertEqual(report["Public.getVersionDetails"]["stav"], "NEDOSTUPNÉ")
        self.assertEqual(report["Api.getInfo"]["stav"], "OK")
