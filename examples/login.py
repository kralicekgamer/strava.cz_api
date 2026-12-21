# made by OpiKula
import getpass

from strava_cz_api import Api, Auth, StravaError

username = input("Zadej uživatelské jméno: ")
password = getpass.getpass("Zadej heslo: ")
jidelna = input("Zadej číslo jídelny: ").strip()

# Ruční přihlášení pro případ, že potřebuješ pracovat i s daty z loginu.
try:
    data, cookie = Auth.login(username, password, jidelna, zustat_prihlasen=False)
except StravaError as error:
    raise SystemExit(f"Přihlášení selhalo: {error}")

sid, s5url = Auth.getCredentials(data)
api = Api(sid, s5url, jidelna, cookie=cookie)
try:
    print(api.getJidelnicekToday())
finally:
    api.logOut()
