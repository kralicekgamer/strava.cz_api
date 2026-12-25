// Po otevření lokálního docs/index.html v Playwright CLI:
// playwright-cli run-code --filename=tests/docs.browser.js
async page => {
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const home = page.url().split("#")[0];
  const search = page.locator("#search");
  const filter = page.locator("#filter");
  const results = page.locator("#catalog a");
  const focused = selector => page.waitForSelector(selector + ":focus", {timeout: 3000});
  const fits = async () => check(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Obsah přesahuje šířku okna"
  );

  await page.setViewportSize({width: 1360, height: 820});
  await page.goto(home);
  await page.waitForSelector(".intro");
  const tasks = await page.locator(".tasks a").evaluateAll(links =>
    links.map(link => [link.querySelector("span").firstChild.textContent, link.hash])
  );
  await page.locator(".intro a[href='#pruvodce']").click();
  await page.waitForSelector("#prihlaseni");
  const steps = await page.locator(".step .base b").allTextContents();
  check(steps.join(",") === "login,objednavky,logOut", "Postup má začít přímo přihlášením");
  await page.locator("a[href='#pruvodce/python']").click();
  await focused("#python");
  const script = await page.locator(".script pre").textContent();
  check(script.includes("requests.Session()") && !script.includes("jidelnickyPage"),
    "Ukázka objednávek nesmí vyžadovat veřejnou nabídku");
  await page.locator("header a[href='#relace']").click();
  await page.waitForSelector("#sid");
  await page.locator("a[href='#relace/http']").click();
  await focused("#http");
  check((await page.locator(".sessions pre").textContent()).includes("Content-Type"), "HTTP hlavičky");
  await page.locator("header a[href='#prehled']").click();
  await page.waitForSelector("#catalog");
  const total = await results.count();
  check(total > 0 && total === await page.locator("#list a").count(), "Neúplný katalog");
  await page.keyboard.press("/");
  await focused("#search");
  for (const [query, expected] of [...tasks,
    ["moje objednavky", "#objednavky"], ["Jak se přihlásit?", "#login"],
    ["odhlásit", "#logOut"], ["odhlásit oběd", "#pridejJidloS5"],
    ["obědy", "#jidelnickyPage"], ["Jak zjistím zůstatek?", "#platby"], ["HTTP 555", "#qr"],
    ["přihlášení", "#login"], ["jak začít", "#pruvodce"], ["cookies", "#relace"]
  ]) {
    await search.fill(query);
    check(await results.count() > 0 && await results.first().getAttribute("href") === expected,
      "Chybná první shoda pro " + query);
    check(await page.locator("#list a").first().getAttribute("href") === expected, "Rozdílné pořadí výsledků");
  }
  await search.fill("verejny jidelnicek");
  check(await results.first().getAttribute("href") === "#jidelnickyPage", "Hledání bez diakritiky");
  await filter.selectOption("2");
  check(await results.count() === 0, "Filtr má vyloučit cestu dostupnou v Pythonu");
  await page.locator("#reset").click();
  check(await results.count() === total, "Zrušení filtrů neobnovilo katalog");

  await search.fill("https://app.strava.cz/api/messagesGetDetail");
  await filter.selectOption("2");
  check(await results.count() === 1, "Hledání přesné cesty");
  await results.first().click();
  await page.waitForSelector(".ai-warning");
  await page.goBack();
  await focused("#catalog a[href='#messagesGetDetail']");
  check(await results.count() === 1 && await filter.inputValue() === "2", "Návrat k výsledkům");
  await page.locator("#reset").click();

  await page.setViewportSize({width: 320, height: 720});
  await page.goto(home + "#pruvodce/objednane");
  await focused("#objednane");
  await fits();
  await page.goto(home + "#relace/sid");
  await focused("#sid");
  await fits();
  await page.goto(home + "#objednavky");
  await page.waitForSelector(".path");
  check(await page.locator(".path").textContent() === "/api/objednavky", "Přímý odkaz");
  await fits();
  await page.locator("a[href='#objednavky/ukazky']").click();
  await focused("#ukazky");
  const top = await page.locator("#ukazky").boundingBox();
  const header = await page.locator("header").boundingBox();
  check(top.y >= header.y + header.height, "Záhlaví překrývá ukázky");
  await page.locator("#menu").click();
  await focused("#drawer #search");
  await page.keyboard.press("Escape");
  await focused("#menu");
  await page.locator("#menu").click();
  await search.fill("/api/qr");
  await search.press("Enter");
  await page.waitForSelector(".path:text-is('/api/qr')");
  check(!await page.locator("#drawer").isVisible(), "Navigace zůstala otevřená");
  await fits();
  return "Navigace, hledání, filtry, historie a mobilní zobrazení v pořádku.";
}
