process.env.TZ = "UTC";
const test = require("node:test"), assert = require("node:assert/strict");

async function jwkNuevo() { const k = await crypto.subtle.generateKey({name: "ECDSA", namedCurve: "P-256"}, true, ["sign"]); return JSON.stringify(await crypto.subtle.exportKey("jwk", k.privateKey)); }
async function subValida(endpoint) {
  const par = await crypto.subtle.generateKey({name: "ECDH", namedCurve: "P-256"}, true, ["deriveBits"]), {b64} = await import("../worker/push.mjs");
  return {endpoint, keys: {p256dh: b64(await crypto.subtle.exportKey("raw", par.publicKey)), auth: b64(crypto.getRandomValues(new Uint8Array(16)))}};
}
const hoy = () => new Date().toISOString().slice(0, 10);
const kv = datos => ({list: async () => ({keys: Object.keys(datos).map(name => ({name}))}), get: async n => datos[n] || null, put: async (n, v) => { datos[n] = JSON.parse(v); }, delete: async n => { delete datos[n]; }});

test("worker: si un dispositivo falla, los demás igual reciben su aviso", async () => {
  const w = (await import("../worker/index.mjs")).default, enviados = [], fetchOrig = globalThis.fetch;
  globalThis.fetch = async url => { enviados.push(url); return {ok: true, status: 201}; };
  const ev = [{f: hoy(), t: "Tarea", k: "1"}];
  const datos = {
    "d:roto": {sub: {endpoint: "https://roto.example/push", keys: {p256dh: "!!", auth: "!!"}}, eventos: ev, hora: 0, offset: 0, ya: []},
    "d:ok": {sub: await subValida("https://ok.example/push"), eventos: ev, hora: 0, offset: 0, ya: []}
  };
  const log = console.error; console.error = () => {};
  try { await w.scheduled({}, {VAPID_JWK: await jwkNuevo(), AVISOS: kv(datos)}); } finally { console.error = log; globalThis.fetch = fetchOrig; }
  assert.deepEqual(enviados, ["https://ok.example/push"]);
  assert.equal(datos["d:ok"].ya.length, 1);
});

test("worker: sin VAPID_JWK responde un error claro en vez de caerse", async () => {
  const w = (await import("../worker/index.mjs")).default;
  const r = await w.fetch(new Request("https://x.dev/api/clave", {headers: {authorization: "Bearer secreta"}}), {CLAVE: "secreta"});
  assert.equal(r.status, 500);
  assert.match((await r.json()).error, /VAPID_JWK/);
});
