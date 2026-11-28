import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkText } from "../quality.js";
import { demoGenerate } from "../prompts.js";
import { parseCSV, toCSV } from "../csv.js";
import { extractJSON } from "../llm.js";

const csv = readFileSync(new URL("../eksempel-produkter.csv", import.meta.url), "utf8");
const products = parseCSV(csv);

test("CSV med semikolon indlæses", () => {
  assert.equal(products.length, 6);
  assert.equal(products[0].navn, "Mild shampoo til sart hårbund");
  assert.equal(products[0].pris, "29,95");
});

test("CSV-felter med citationstegn og semikolon overlever en rundtur", () => {
  const rows = [{ a: 'Han sagde "hej"; farvel', b: "x" }];
  assert.deepEqual(parseCSV(toCSV(rows, ["a", "b"])), rows);
});

test("demo-tekster består kvalitetstjekket for alle eksempelprodukter", () => {
  for (const p of products) {
    const r = checkText(p, demoGenerate(p));
    assert.notEqual(r.status, "afvist", `${p.navn}: ${r.issues.map((i) => i.msg).join("; ")}`);
  }
});

test("opfundne tal bliver fanget", () => {
  const p = products[0];
  const out = { ...demoGenerate(p), kort: demoGenerate(p).kort + " Holder i 48 timer." };
  const r = checkText(p, out);
  assert.equal(r.status, "afvist");
  assert.ok(r.issues.some((i) => i.msg.includes("48")));
});

test("floskler og tankestreger giver advarsel", () => {
  const p = products[1];
  const out = { ...demoGenerate(p), lang: demoGenerate(p).lang + " En revolutionerende børste — et must-have." };
  const msgs = checkText(p, out).issues.map((i) => i.msg).join(" ");
  assert.match(msgs, /revolutionerende/);
  assert.match(msgs, /Tankestreg/);
});

test("JSON findes også inde i ```json-blokke", () => {
  assert.deepEqual(extractJSON('Her er svaret:\n```json\n{"a": 1}\n```'), { a: 1 });
});
