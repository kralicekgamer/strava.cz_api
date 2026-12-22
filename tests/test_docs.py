"""Kontroly dokumentace bez internetu, Gitu a závislostí prohlížeče."""

import inspect
import json
import re
import unittest
from pathlib import Path

from strava_cz_api import Api, Auth, Filter, Public


ROOT = Path(__file__).resolve().parents[1]
# Autor potvrdil osobní testování cest z verze 2.6 a dvou dalších cest na S5.15.
AUTHOR_TESTED = set("""
    getProtokol historieKlienta jidelnaS5 jidelnicky logOut login
    messagesGetAmount messagesGetList nactiVlastnostiPA objednavky
    objednejDenS5 orderModalDetails platby poctyJidel pridejJidloS5
    prodej qr s4Polozky saveOrders userInfo vydej zarAMesta zmenDietu
    zmenJazyk zmenVydejniMisto jidelnickyPage verzeS5
""".split())


class DocumentationTests(unittest.TestCase):
    """Dokumentace"""

    @classmethod
    def setUpClass(cls):
        cls.readme = (ROOT / "README.md").read_text(encoding="utf-8")
        source = (ROOT / "docs/endpoints.js").read_text(encoding="utf-8")
        cls.rows = json.loads(source.partition("=")[2].strip().rstrip(";"))

    def test_public_methods_documented(self):
        """README – pokrytí všech veřejných metod"""
        for cls in (Api, Auth, Public, Filter):
            for name, _ in inspect.getmembers(cls, inspect.isfunction):
                if not name.startswith("_"):
                    with self.subTest(method=f"{cls.__name__}.{name}"):
                        prefix = "" if cls is Api else cls.__name__ + "."
                        self.assertIn(prefix + name + "(", self.readme)

    def test_client_routes_in_both_references(self):
        """README a HTML – pokrytí všech cest klienta"""
        source = inspect.getsource(inspect.getmodule(Api))
        paths = set(re.findall(r"(?:\{self.base\}|https://app.strava.cz/api)/([a-zA-Z0-9]+)", source))
        self.assertTrue(AUTHOR_TESTED <= paths)
        self.assertEqual(paths, set(re.findall(r"/api/([a-zA-Z0-9]+)", self.readme)))
        self.assertEqual(paths, {row["path"] for row in self.rows if row["implemented"]})

    def test_personal_verification_is_explicit(self):
        """HTML – osobní ověření autorem"""
        self.assertEqual(AUTHOR_TESTED, {row["path"] for row in self.rows if row["author"]})

    def test_catalog_fields_and_measurements(self):
        """HTML – parametry a výsledky měření"""
        script = (ROOT / "docs/reference.js").read_text(encoding="utf-8")
        fields = set(re.findall(r'\b(\w+): "', script.split("};", 1)[0]))
        self.assertEqual(len(self.rows), len({row["path"] for row in self.rows}))
        for row in self.rows:
            with self.subTest(path=row["path"]):
                self.assertRegex(row["path"], r"^[a-zA-Z0-9]+$")
                for name in ("description", "title", "returns", "version", "group"):
                    self.assertTrue(row[name].strip())
                self.assertFalse(set(row["params"].split()) - fields)
                self.assertIn(row["query"], ("GET", "POST"))
                for version in ("s4", "s5"):
                    self.assertIn(row[version], (None, "OK", "část", "35", "3002"))

    def test_agent_signatures(self):
        """llms.txt – veřejné signatury klienta"""
        guide = (ROOT / "docs/llms.txt").read_text(encoding="utf-8")
        expected = []
        for cls in (Public, Auth, Api, Filter):
            if cls is Api:
                signature = inspect.signature(Api)
                params = [p.replace(default=Ellipsis) if p.name == "cookie" else p
                          for p in signature.parameters.values()]
                expected.append("Api" + str(signature.replace(parameters=params)).replace("Ellipsis", "..."))
            for name, method in inspect.getmembers(cls, inspect.isfunction):
                if not name.startswith("_"):
                    signature = inspect.signature(method)
                    params = [p for p in signature.parameters.values() if p.name != "self"]
                    expected.append(f"{cls.__name__}.{name}{signature.replace(parameters=params)}")
        self.assertEqual(expected, guide.split("```text\n")[-1].split("\n```")[0].splitlines())
