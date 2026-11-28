// Prompt til modellen og en demo-generator, der virker uden API-nøgle.

export const TONER = {
  venlig: "Venlig og jordnær, som en hjælpsom ekspedient. Du-form.",
  kort: "Kort og præcis. Fakta først, ingen pynt.",
  inspirerende: "Let og inspirerende, men uden overdrivelser.",
};

export function buildPrompt(product, tone, styleGuide) {
  const system = `Du skriver produkttekster på dansk til en webshop.
Regler:
- Brug KUN fakta fra produktdata. Opfind aldrig tal, ingredienser, mål eller effekter.
- Ingen floskler som "revolutionerende", "løft din hverdag", "must-have" og ingen tankestreger (—).
- Højst ét udråbstegn i alt.
- Tone: ${TONER[tone] || TONER.venlig}
${styleGuide ? `- Brandets stilguide: ${styleGuide}` : ""}
Svar KUN med JSON i dette format:
{"titel": "max 70 tegn", "kort": "80-300 tegn", "lang": "250-900 tegn", "meta": "70-160 tegn til Google", "alt": "20-125 tegn, beskriv billedet af produktet", "tags": ["3-8 små ord"]}`;
  const user = `Produktdata:\n${JSON.stringify(product, null, 2)}`;
  return { system, user };
}

const pick = (arr, seed) => arr[seed % arr.length];

function hash(s) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

// Laver en troværdig tekst ud fra felterne, så demoen viser hele flowet.
function liste(items) {
  if (items.length <= 1) return items.join("");
  return items.slice(0, -1).join(", ") + " og " + items[items.length - 1];
}

export function demoGenerate(p) {
  const seed = hash(p.navn || "x");
  const egenskaber = (p.egenskaber || "").split(/[|]/).map((s) => s.trim()).filter(Boolean);
  const kat = (p.kategori || "").toLowerCase();
  const maerke = p.maerke || "vores sortiment";
  const str = p.stoerrelse ? ` (${p.stoerrelse})` : "";

  const titel = `${p.maerke ? p.maerke + " " : ""}${p.navn}${str}`.slice(0, 70);
  const kort = pick(
    [
      `${p.navn} fra ${maerke}: ${liste(egenskaber.slice(0, 2))}. Et nemt valg, når du handler ${kat}.`,
      `Her får du ${p.navn.charAt(0).toLowerCase() + p.navn.slice(1)} fra ${maerke}. Kort fortalt: ${liste(egenskaber.slice(0, 2))}.`,
    ],
    seed
  );
  const lang =
    `${p.navn} kommer fra ${maerke} og findes i vores afdeling for ${kat}. ` +
    `Produktet har disse egenskaber: ${liste(egenskaber)}. ` +
    `${p.stoerrelse ? `Pakken indeholder ${p.stoerrelse}. ` : ""}` +
    `Læs altid anvisningen på emballagen før brug. Har du spørgsmål til produktet, er du velkommen til at spørge i butikken.`;
  const meta = `Køb ${p.navn} fra ${maerke}. ${egenskaber[0] ? egenskaber[0].charAt(0).toUpperCase() + egenskaber[0].slice(1) + ". " : ""}Se pris og læs mere her.`.slice(0, 160);
  const alt = `${p.navn} fra ${maerke}, set forfra på hvid baggrund`.slice(0, 125);
  const tags = [...new Set([kat, (p.maerke || "").toLowerCase(), ...egenskaber.map((e) => e.toLowerCase())])]
    .filter(Boolean)
    .slice(0, 6);
  while (tags.length < 3) tags.push(["hverdag", "basis", "tilbud"][tags.length]);
  return { titel, kort, lang, meta, alt, tags };
}
