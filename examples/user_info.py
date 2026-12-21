from strava_cz_api import Auth
import getpass

username = input("Zadej uzivatelske jmeno: ").strip()
password = getpass.getpass("Zadej heslo: ")
cislo_jidelny = input("Zadej cislo jidelny: ").strip()

api = Auth.init(username, password, cislo_jidelny, zustat_prihlasen=False)
try:
    info = api.getInfo()
    print("Verze jídelny", info.get("verze"))
    print("Dostupný výdej", api.supports("getVydej"))
finally:
    api.logOut()
