from strava_cz_api import Public
import json

cislo_jidelny = input("Zadej cislo jidelny: ").strip()
lang = (input("Jazyk (CZ/EN/SK) [CZ]: ").strip() or "CZ").upper()

jidelnicek = Public.getJidelnicek(cislo_jidelny, lang)

print(json.dumps(jidelnicek, indent=2, ensure_ascii=False))
