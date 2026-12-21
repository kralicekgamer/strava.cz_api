"""Dostupnost metod podle verze jídelny a nastavení účtu."""

import re
from functools import wraps

from .action import StravaError


class UnsupportedFeatureError(StravaError):
    """Metodu nelze použít na této jídelně nebo účtu."""


# Společný základ funguje i na S4. Do dalších řad přidáváme jen rozdíly.
S4 = {
    "getVersion", "getInfo", "getUsername", "userInfo", "getJidelna",
    "getJidelnicekToday", "getJidelnicekAll", "getPlatby", "getVydej",
    "getMessages", "getMessagesAmount",
    "logOut",
}
S5 = S4 | {
    "getHistorieKlienta", "getProtokol", "getQrPlatba", "getProdej",
    "getPoctyJidel", "getOrderModalDetails", "postJidlo", "postDen",
    "postOrders", "resetChanges", "zmenDietu", "zmenVydejniMisto",
}
S5_13 = S5 | {"zmenJazyk"}

FLAGS = {
    "getVydej": "vydej", "getPoctyJidel": "pocetJidel",
    "getProdej": "prodej",
}
ORDER_CHANGES = {"postJidlo", "postDen", "postOrders", "postOrdersS4", "zmenDietu", "zmenVydejniMisto"}
MENU = ORDER_CHANGES | {"getJidelnicekAll", "getJidelnicekToday", "getOrderModalDetails"}


def version_number(value):
    # Např. 5.9 < 5.13 a 5.15H patří do řady 5.15.
    match = re.fullmatch(r"(\d+)(?:\.(\d+))?(?:\.\d+)*[a-zA-Z]?", str(value).strip())
    return (int(match[1]), int(match[2] or 0)) if match else (0, 0)


def supported_methods(version, s5url):
    number = version_number(version)
    if number[0] == 4 and not s5url:
        return S4 | {"postOrdersS4"}
    if number >= (5, 0) and s5url:
        return S5_13 if number >= (5, 13) else S5
    return S4


def requires_support(method):
    @wraps(method)
    def checked(self, *args, **kwargs):
        self._require(method.__name__)
        return method(self, *args, **kwargs)

    return checked
