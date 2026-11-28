import { parseCSV, toCSV } from "./csv.js";
import { chatJSON, loadSettings, saveSettings } from "./llm.js";
import { buildPrompt, demoGenerate } from "./prompts.js";
import { checkText } from "./quality.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let settings = loadSettings();
let products = [];
const results = new Map(); // sku -> { out, check, approved, error, busy }

const FIELDS = [
  ["titel", "Titel", "input"],
  ["meta", "Meta-beskrivelse (Google)", "input"],
  ["kort", "Kort beskrivelse", "textarea"],
  ["alt", "Alt-tekst til billede", "input"],
  ["lang", "Lang beskrivelse", "textarea full"],
  ["tags", "Tags (kommasepareret)", "input full"],
];

function keyOf(p, i) {
  return p.sku || `row-${i}`;
}

function setProducts(list) {
  products = list.filter((p) => p.navn);
  results.clear();
  $("#data-info").textContent = `${products.length} produkter indlæst`;
  $("#btn-generate").disabled = products.length === 0;
  render();
}

function providerLabel() {
  if (settings.provider === "openrouter") return `OpenRouter · ${settings.openrouterModel}`;
  if (settings.provider === "ollama") return `Ollama · ${settings.ollamaModel}`;
  return "Demo-tilstand";
}

function statusOf(r) {
  if (!r) return "venter";
  if (r.approved) return "godkendt";
  return r.check?.status || "venter";
}

const STATUS_TEXT = { venter: "Venter", klar: "Klar", tjek: "Tjek", afvist: "Afvist", godkendt: "Godkendt" };

function render() {
  $("#provider-badge").textContent = providerLabel();
  const counts = { klar: 0, tjek: 0, afvist: 0, godkendt: 0 };
  products.forEach((p, i) => {
    const s = statusOf(results.get(keyOf(p, i)));
    if (s in counts) counts[s]++;
  });
  $("#summary").innerHTML = results.size
    ? `<span>Godkendt: <b>${counts.godkendt}</b></span><span>Klar: <b>${counts.klar}</b></span><span>Tjek: <b>${counts.tjek}</b></span><span>Afvist: <b>${counts.afvist}</b></span>`
    : "";
  $("#btn-export-csv").disabled = counts.godkendt === 0;
  $("#btn-export-json").disabled = counts.godkendt === 0;

  $("#results").innerHTML = products
    .map((p, i) => {
      const k = keyOf(p, i);
      const r = results.get(k);
      const s = statusOf(r);
      const head = `<div class="card-head">
          <h3>${esc(p.navn)} <span class="muted">· ${esc(p.maerke)} · ${esc(p.sku)}</span></h3>
          <span>${r?.check ? `<span class="muted">Score ${r.check.score}</span> ` : ""}<span class="status ${s}">${r?.busy ? "Skriver..." : STATUS_TEXT[s]}</span></span>
        </div>`;
      if (!r || !r.out) {
        return `<div class="card">${head}${r?.error ? `<p class="error">${esc(r.error)}</p>` : `<p class="muted">${esc(p.egenskaber)}</p>`}</div>`;
      }
      const fields = FIELDS.map(([f, label, kind]) => {
        const val = f === "tags" ? (r.out.tags || []).join(", ") : r.out[f] || "";
        const full = kind.includes("full") ? "full" : "";
        const control = kind.startsWith("textarea")
          ? `<textarea data-k="${esc(k)}" data-f="${f}" rows="${f === "lang" ? 4 : 3}">${esc(val)}</textarea>`
          : `<input type="text" data-k="${esc(k)}" data-f="${f}" value="${esc(val)}" />`;
        return `<label class="${full}"><span>${label} <span class="muted">· ${val.length} tegn</span></span>${control}</label>`;
      }).join("");
      const issues = r.check.issues.length
        ? `<ul class="issues">${r.check.issues.map((x) => `<li class="${x.level}">${esc(x.msg)}</li>`).join("")}</ul>`
        : `<p class="muted">Ingen problemer fundet.</p>`;
      return `<div class="card">${head}<div class="fields">${fields}</div>${issues}
        <div class="card-actions">
          <button data-act="approve" data-k="${esc(k)}" ${r.check.status === "afvist" ? "disabled title='Ret fejlene først'" : ""}>${r.approved ? "Fortryd godkendelse" : "Godkend"}</button>
          <button class="ghost" data-act="regen" data-k="${esc(k)}">Skriv igen</button>
        </div></div>`;
    })
    .join("");
}

async function generateOne(p, i) {
  const k = keyOf(p, i);
  results.set(k, { busy: true });
  render();
  try {
    const { system, user } = buildPrompt(p, $("#tone").value, $("#style").value.trim());
    let out = await chatJSON(settings, { system, user, demoFn: () => demoGenerate(p) });
    let check = checkText(p, out);
    // Selvrettelse: hvis tjekket finder fejl, får modellen én chance til at rette dem.
    if (check.status === "afvist" && settings.provider !== "demo") {
      const fix = `${user}\n\nDin forrige tekst:\n${JSON.stringify(out)}\n\nKvalitetstjekket fandt disse problemer:\n${check.issues
        .map((x) => "- " + x.msg)
        .join("\n")}\nRet problemerne og svar med det samme JSON-format.`;
      out = await chatJSON(settings, { system, user: fix, demoFn: () => out });
      check = checkText(p, out);
    }
    results.set(k, { out, check, approved: false });
  } catch (err) {
    results.set(k, { error: err.message });
  }
  render();
}

async function generateAll() {
  $("#btn-generate").disabled = true;
  const queue = products.map((p, i) => [p, i]);
  const workers = Array.from({ length: settings.provider === "ollama" ? 1 : 3 }, async () => {
    while (queue.length) {
      const [p, i] = queue.shift();
      await generateOne(p, i);
    }
  });
  await Promise.all(workers);
  $("#btn-generate").disabled = false;
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  a.click();
  URL.revokeObjectURL(a.href);
}

function approvedRows() {
  return products
    .map((p, i) => [p, results.get(keyOf(p, i))])
    .filter(([, r]) => r?.approved)
    .map(([p, r]) => ({ sku: p.sku, ...r.out }));
}

// Hændelser
$("#file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (f) setProducts(parseCSV(await f.text()));
});
$("#btn-sample").addEventListener("click", async () => {
  const res = await fetch("eksempel-produkter.csv");
  setProducts(parseCSV(await res.text()));
});
$("#btn-generate").addEventListener("click", generateAll);
$("#btn-export-csv").addEventListener("click", () =>
  download("produkttekster.csv", "﻿" + toCSV(approvedRows(), ["sku", "titel", "kort", "lang", "meta", "alt", "tags"]), "text/csv")
);
$("#btn-export-json").addEventListener("click", () =>
  download("produkttekster.json", JSON.stringify(approvedRows(), null, 2), "application/json")
);

$("#results").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;
  const k = btn.dataset.k;
  const i = products.findIndex((p, idx) => keyOf(p, idx) === k);
  if (btn.dataset.act === "regen") generateOne(products[i], i);
  if (btn.dataset.act === "approve") {
    const r = results.get(k);
    r.approved = !r.approved;
    render();
  }
});

// Redigering tjekkes igen, når feltet forlades, så man kan rette en tekst og se tjekket opdatere.
$("#results").addEventListener("change", (e) => {
  const el = e.target;
  if (!el.dataset.f) return;
  const k = el.dataset.k;
  const i = products.findIndex((p, idx) => keyOf(p, idx) === k);
  const r = results.get(k);
  r.out[el.dataset.f] = el.dataset.f === "tags" ? el.value.split(",").map((t) => t.trim()).filter(Boolean) : el.value;
  r.check = checkText(products[i], r.out);
  r.approved = false;
  render();
});

// Indstillinger
const dlg = $("#settings");
function syncSettingsForm() {
  $("#provider").value = settings.provider;
  $("#or-key").value = settings.openrouterKey;
  $("#or-model").value = settings.openrouterModel;
  $("#ol-url").value = settings.ollamaUrl;
  $("#ol-model").value = settings.ollamaModel;
  dlg.querySelectorAll("[data-for]").forEach((d) => (d.hidden = d.dataset.for !== $("#provider").value));
}
$("#btn-settings").addEventListener("click", () => {
  syncSettingsForm();
  dlg.showModal();
});
$("#provider").addEventListener("change", () =>
  dlg.querySelectorAll("[data-for]").forEach((d) => (d.hidden = d.dataset.for !== $("#provider").value))
);
dlg.addEventListener("close", () => {
  settings = {
    provider: $("#provider").value,
    openrouterKey: $("#or-key").value.trim(),
    openrouterModel: $("#or-model").value.trim() || settings.openrouterModel,
    ollamaUrl: $("#ol-url").value.trim() || settings.ollamaUrl,
    ollamaModel: $("#ol-model").value.trim() || settings.ollamaModel,
  };
  saveSettings(settings);
  render();
});

render();
