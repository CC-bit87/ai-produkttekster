// Fælles LLM-klient: demo, OpenRouter (cloud) eller Ollama (lokal model).
// Alle kald returnerer et JSON-objekt, så resten af appen kan stole på formatet.

const SETTINGS_KEY = "llm-settings-v1";

export const DEFAULT_SETTINGS = {
  provider: "demo", // "demo" | "openrouter" | "ollama"
  openrouterKey: "",
  openrouterModel: "anthropic/claude-sonnet-4.5",
  ollamaUrl: "http://localhost:11434",
  ollamaModel: "llama3.1",
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* privat vindue: indstillingerne gælder kun denne session */
  }
}

// Finder det første JSON-objekt i et svar, også hvis modellen har pakket det ind i tekst eller ```json.
export function extractJSON(text) {
  if (typeof text !== "string") throw new Error("Tomt svar fra modellen");
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("Svaret indeholdt ikke JSON");
  return JSON.parse(candidate.slice(start, end + 1));
}

async function callOpenRouter(settings, system, user) {
  if (!settings.openrouterKey) throw new Error("Indtast en OpenRouter API-nøgle under Indstillinger");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.openrouterKey}`,
      "X-Title": "AI-produkttekster",
    },
    body: JSON.stringify({
      model: settings.openrouterModel,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter svarede ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return extractJSON(data.choices?.[0]?.message?.content);
}

async function callOllama(settings, system, user) {
  const res = await fetch(`${settings.ollamaUrl.replace(/\/$/, "")}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: settings.ollamaModel,
      stream: false,
      format: "json",
      options: { temperature: 0.4 },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Ollama svarede ${res.status}. Kører Ollama, og er OLLAMA_ORIGINS sat?`);
  const data = await res.json();
  return extractJSON(data.message?.content);
}

// demoFn bruges når provider er "demo", så appen kan prøves uden nøgle.
export async function chatJSON(settings, { system, user, demoFn }) {
  if (settings.provider === "openrouter") return callOpenRouter(settings, system, user);
  if (settings.provider === "ollama") return callOllama(settings, system, user);
  await new Promise((r) => setTimeout(r, 250 + Math.random() * 350));
  return demoFn();
}
