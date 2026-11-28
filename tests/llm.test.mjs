import { test } from "node:test";
import assert from "node:assert/strict";
import { chatJSON, DEFAULT_SETTINGS } from "../llm.js";

test("OpenRouter-kald sender nøgle og model og læser JSON-svaret", async () => {
  let sent;
  globalThis.fetch = async (url, opts) => {
    sent = { url, opts };
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"ok": true}' } }] }) };
  };
  const out = await chatJSON({ ...DEFAULT_SETTINGS, provider: "openrouter", openrouterKey: "test-key" }, { system: "s", user: "u" });
  assert.deepEqual(out, { ok: true });
  assert.match(sent.url, /openrouter\.ai/);
  assert.equal(sent.opts.headers.Authorization, "Bearer test-key");
  assert.equal(JSON.parse(sent.opts.body).model, DEFAULT_SETTINGS.openrouterModel);
});

test("Ollama-kald bruger JSON-format og lokal adresse", async () => {
  let sent;
  globalThis.fetch = async (url, opts) => {
    sent = { url, opts };
    return { ok: true, json: async () => ({ message: { content: '{"a": 2}' } }) };
  };
  const out = await chatJSON({ ...DEFAULT_SETTINGS, provider: "ollama" }, { system: "s", user: "u" });
  assert.deepEqual(out, { a: 2 });
  assert.equal(sent.url, "http://localhost:11434/api/chat");
  assert.equal(JSON.parse(sent.opts.body).format, "json");
});

test("manglende nøgle giver en forståelig fejl", async () => {
  await assert.rejects(chatJSON({ ...DEFAULT_SETTINGS, provider: "openrouter" }, { system: "s", user: "u" }), /API-nøgle/);
});
