// Kvalitetstjek af genererede produkttekster.
// Reglerne fanger typiske problemer med AI-tekst: forkert længde, floskler,
// manglende fakta og tal, der ikke findes i produktdata (mulig opfundet information).

export const LIMITS = {
  titel: { min: 15, max: 70 },
  kort: { min: 80, max: 300 },
  lang: { min: 250, max: 900 },
  meta: { min: 70, max: 160 },
  alt: { min: 20, max: 125 },
  tags: { min: 3, max: 8 },
};

export const FLOSKLER = [
  "revolutionerende",
  "banebrydende",
  "unik oplevelse",
  "perfekt til alle",
  "et must-have",
  "must have",
  "løft din",
  "tag din",
  "til det næste niveau",
  "i en verden hvor",
  "uanset om du",
  "oplev magien",
  "game changer",
  "game-changer",
  "ultimative",
];

const DANSKE_ORD = ["og", "til", "med", "er", "en", "et", "det", "den", "på", "af", "for", "som", "din", "dit"];

function numbersIn(text) {
  return (String(text).match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(",", "."));
}

function lengthCheck(name, value, { min, max }) {
  const len = (value || "").length;
  if (len === 0) return { level: "fejl", msg: `${name} mangler` };
  if (len < min) return { level: "advarsel", msg: `${name} er kort (${len} tegn, mindst ${min})` };
  if (len > max) return { level: "fejl", msg: `${name} er for lang (${len} tegn, højst ${max})` };
  return null;
}

export function checkText(product, out) {
  const issues = [];
  const add = (x) => x && issues.push(x);

  add(lengthCheck("Titel", out.titel, LIMITS.titel));
  add(lengthCheck("Kort beskrivelse", out.kort, LIMITS.kort));
  add(lengthCheck("Lang beskrivelse", out.lang, LIMITS.lang));
  add(lengthCheck("Meta-beskrivelse", out.meta, LIMITS.meta));
  add(lengthCheck("Alt-tekst", out.alt, LIMITS.alt));

  const tags = Array.isArray(out.tags) ? out.tags : [];
  if (tags.length < LIMITS.tags.min || tags.length > LIMITS.tags.max) {
    add({ level: "advarsel", msg: `Antal tags er ${tags.length} (skal være ${LIMITS.tags.min}-${LIMITS.tags.max})` });
  }

  const allText = [out.titel, out.kort, out.lang, out.meta, out.alt].join(" ");
  const lower = allText.toLowerCase();

  for (const f of FLOSKLER) {
    if (lower.includes(f)) add({ level: "advarsel", msg: `Floskel fundet: "${f}"` });
  }
  if (allText.includes("—")) add({ level: "advarsel", msg: "Tankestreg (—) fundet, typisk AI-tegn" });
  if ((allText.match(/!/g) || []).length > 1) add({ level: "advarsel", msg: "For mange udråbstegn" });

  if (product.navn && !lower.includes(product.navn.toLowerCase().split(" ")[0])) {
    add({ level: "advarsel", msg: "Produktnavnet nævnes ikke" });
  }
  if (product.maerke && !lower.includes(product.maerke.toLowerCase())) {
    add({ level: "advarsel", msg: "Mærket nævnes ikke" });
  }

  // Tal i teksten skal findes i produktdata, ellers kan modellen have opfundet dem.
  const known = new Set(numbersIn(Object.values(product).join(" ")));
  const invented = [...new Set(numbersIn(allText))].filter((n) => !known.has(n));
  if (invented.length) {
    add({ level: "fejl", msg: `Tal der ikke står i produktdata: ${invented.join(", ")}` });
  }

  const words = lower.split(/[^a-zæøå]+/);
  const danishHits = words.filter((w) => DANSKE_ORD.includes(w)).length;
  if (words.length > 20 && danishHits / words.length < 0.05) {
    add({ level: "fejl", msg: "Teksten ser ikke ud til at være på dansk" });
  }

  const fejl = issues.filter((i) => i.level === "fejl").length;
  const adv = issues.filter((i) => i.level === "advarsel").length;
  const score = Math.max(0, 100 - fejl * 25 - adv * 8);
  const status = fejl > 0 ? "afvist" : adv > 0 ? "tjek" : "klar";
  return { score, status, issues };
}
