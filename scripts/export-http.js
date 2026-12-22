// Spusť z kořene repozitáře. Export používá stejná data a ukázky jako offline web.
const fs = require("node:fs");
const {base, fields, examples, sample, s4OrderSample, notes, errors, webMethod} = require("../docs/reference.js");
const source = fs.readFileSync("docs/endpoints.js", "utf8");
const rows = JSON.parse(source.slice(source.indexOf("=") + 1).trim().replace(/;$/, ""));
const catalog = {
  baseUrl: base,
  observedAt: "2026-12-21",
  guide: "https://strava.kralyk.dev/http.txt",
  caveat: "Modelová těla nejsou zachycené požadavky. Povinnost polí není ověřena. Chybějící měření neznamená nepodporovanou funkci.",
  errors: Object.fromEntries(errors),
  endpoints: rows.map(r => ({
    path: r.path, title: r.title, group: r.group, type: r.type,
    description: r.description, versionHint: r.version,
    implementedInPython: r.implemented, testedByAuthor: r.author,
    webMethod: webMethod(r),
    measurements: [["4.51",r.s4],["5.15",r.s5]].filter(([,result]) => result !== null)
      .map(([version,result]) => ({version,method:r.query,result})),
    parameters: Object.fromEntries(r.params.split(" ").map(key => [key, fields[key]])),
    requestExamples: r.path === "saveOrders" ? {S5:sample(r), S4:s4OrderSample(r)}
      : r.path === "ulozNastaveniKlienta" ? {S5:sample(r)} : {example:sample(r)},
    returns: r.returns,
    responseExample: r.path === "qr" ? {kind:"error",httpStatus:555,body:examples.qr}
      : examples[r.path] ? {kind:"model",body:examples[r.path]} : null,
    notes: notes[r.path] || null
  }))
};
const file = "docs/endpoints.json";
const output = JSON.stringify(catalog, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (fs.readFileSync(file, "utf8") !== output) {
    throw Error("Katalog není aktuální. Spusť node scripts/export-http.js");
  }
} else {
  fs.writeFileSync(file, output);
}
