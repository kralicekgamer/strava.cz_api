import requests

# Připojení a čekání na data v sekundách. Obnova objednávek může být pomalá.
REQUEST_TIMEOUT = (10, 60)

class StravaError(Exception):
    pass

class JidelnaNenalezenaError(StravaError):
    pass

class ChybneHesloError(StravaError):
    pass

class BackendError(StravaError):
    pass

class ChybneSID(StravaError):
    pass

class ChybnyUzivatel(StravaError):
    pass

class NelzePrihlasit(StravaError):
    pass

class QrPlatbaError(NelzePrihlasit):
    """Server odmítl přípravu QR platby s kódem 35."""

class NelzeVytvoritSID(StravaError):
    pass

class AuthError(StravaError):
    pass

class S5Payload(StravaError):
    pass

class S5AndJidelnaPayload(StravaError):
    pass

class ApiError(StravaError):
    pass

class Timeout(StravaError):
    pass

class LoginTimeout(StravaError):
    pass


def raise_api_error(data):
    if not isinstance(data, dict):
        return
    
    if data.get("state") != "error":
        return

    number = data.get("number")
    if isinstance(number, str) and number.isdecimal():
        number = int(number)
    message = data.get("message", "Neznámá chyba")

    exc = ERROR_MAP.get(number, StravaError)
    error_msg = f"""

---=== Error: #{number} ===---
{message}
    """
    raise exc(error_msg)


ERROR_MAP = {
    6: JidelnaNenalezenaError,
    14: NelzeVytvoritSID,
    15: ChybneSID,
    30: S5AndJidelnaPayload,
    35: NelzePrihlasit,
    998: Timeout,
    3002: BackendError,
    10102: AuthError,
    13201: S5Payload,
    13404: ChybnyUzivatel,
    13405: ChybneHesloError,
    13410: LoginTimeout,
    "99+": ApiError,
}

def merge_cookies(old_cookie, response_cookies):
    cookies = {}
    if old_cookie:
        for part in old_cookie.split(";"):
            if "=" in part:
                k, v = part.strip().split("=", 1)
                cookies[k.strip()] = v.strip()
    if response_cookies:
        for k, v in response_cookies.items():
            cookies[k] = v
    return "; ".join([f"{k}={v}" for k, v in cookies.items()])


def read_response(response, headers):
    try:
        data = response.json()
    except requests.exceptions.JSONDecodeError:
        response.raise_for_status()
        raise

    # I při HTTP chybě může Strava vrátit konkrétní číslo chyby v JSON.
    raise_api_error(data)
    response.raise_for_status()
    return data, merge_cookies(headers.get("Cookie", ""), response.cookies)


class Get:
    @staticmethod
    def call(url, payload, cookie=None, headers=None):
        if headers is None:
            headers = {
                "Content-Type": "text/plain;charset=UTF-8",
                "Referer": "https://app.strava.cz/"
            }
            if cookie:
                headers["Cookie"] = cookie
            else:
                headers["Cookie"] = "NEXT_LOCALE=cs; multiContextSession=%7B%22printOpen%22%3A%7B%22value%22%3Afalse%2C%22expiration%22%3A-1%7D%7D"

        response = requests.get(url, headers=headers, json=payload, timeout=REQUEST_TIMEOUT)
        return read_response(response, headers)


class Post:
    @staticmethod
    def call(url, payload, cookie, headers=None):
        if headers is None:
            headers = {
                "Content-Type": "text/plain;charset=UTF-8",
                "Cookie": cookie,
                "Referer": "https://app.strava.cz/"
            }

        response = requests.post(url, headers=headers, json=payload, timeout=REQUEST_TIMEOUT)
        return read_response(response, headers)
