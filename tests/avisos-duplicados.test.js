process.env.TZ = "UTC";
const test = require("node:test"), assert = require("node:assert/strict");
const {abrirSW, abrir, J} = require("./helpers");

/* Un «caches» y un «Response» de mentira, en memoria. */
const memoria = inicial => { const guardado = Object.assign({}, inicial), Resp = class { constructor(b) { this.b = b; } async json() { return JSON.parse(this.b); } };
  return {guardado, Response: Resp, caches: {open: async () => ({put: async (n, r) => { guardado[n] = JSON.parse(r.b); }, match: async n => n in guardado ? {json: async () => guardado[n]} : undefined}), keys: async () => [], delete: async () => true}}; };
const hoy = () => new Date().toISOString().slice(0, 10);

test("service worker: al recibir los avisos contesta cuáles ya mostró", async () => {
  const m = memoria({"avisados.json": ["a|b|hoy", "c|d|hoy"]}), {oyentes} = abrirSW({caches: m.caches, Response: m.Response}); let respuesta = null, espera;
  oyentes.message({data: {tipo: "avisos", eventos: [{f: "2026-01-01", t: "x"}]}, ports: [{postMessage: r => { respuesta = r; }}], waitUntil: p => { espera = p; }});
  await espera; assert.deepEqual(J(respuesta), {ya: ["a|b|hoy", "c|d|hoy"]}); assert.equal(m.guardado["avisos.json"].length, 1, "guarda la lista de avisos");
});

test("service worker: sin puerto (versiones viejas de la página) sigue andando", async () => {
  const m = memoria({}), {oyentes} = abrirSW({caches: m.caches, Response: m.Response}); let espera;
  oyentes.message({data: {tipo: "avisos", eventos: []}, waitUntil: p => { espera = p; }}); await espera;
});

test("servidor: lo que el teléfono ya mostró se suma a lo ya enviado y no se vuelve a mandar", async () => {
  const w = (await import("../worker/index.mjs")).default, {avisosPendientes} = await import("../worker/avisos.mjs");
  const k = await crypto.subtle.generateKey({name: "ECDSA", namedCurve: "P-256"}, true, ["sign"]), par = await crypto.subtle.generateKey({name: "ECDH", namedCurve: "P-256"}, true, ["deriveBits"]), {b64} = await import("../worker/push.mjs");
  const sub = {endpoint: "https://push.example/1", keys: {p256dh: b64(await crypto.subtle.exportKey("raw", par.publicKey)), auth: b64(crypto.getRandomValues(new Uint8Array(16)))}};
  const datos = {}, env = {CLAVE: "c", VAPID_JWK: JSON.stringify(await crypto.subtle.exportKey("jwk", k.privateKey)), AVISOS: {list: async () => ({keys: Object.keys(datos).map(name => ({name}))}), get: async n => datos[n] || null, put: async (n, v) => { datos[n] = JSON.parse(v); }, delete: async n => { delete datos[n]; }}};
  const ev = [{f: hoy(), t: "Tarea", k: "1"}], clave = avisosPendientes(ev, new Date(), [], false)[0].key, pedido = ya => w.fetch(new Request("https://x.dev/api/push", {method: "POST", headers: {authorization: "Bearer c"}, body: JSON.stringify({sub, eventos: ev, hora: 0, offset: 0, ya})}), env);
  assert.equal((await pedido(["otra"])).status, 200); assert.deepEqual(Object.values(datos)[0].ya, ["otra"]);
  assert.equal((await pedido([clave, 5, {x: 1}])).status, 200); assert.deepEqual(Object.values(datos)[0].ya, ["otra", clave], "se suma, sin repetir ni aceptar lo que no es texto");
  const enviados = [], orig = globalThis.fetch; globalThis.fetch = async u => { enviados.push(u); return {ok: true, status: 201}; };
  try { await w.scheduled({}, env); } finally { globalThis.fetch = orig; }
  assert.deepEqual(enviados, [], "ese aviso ya lo mostró el teléfono: no se manda de nuevo");
});

test("página: espera lo que mostró el service worker y se lo pasa al servidor", async () => {
  const llamadas = [], controller = {postMessage: (msg, puertos) => { assert.equal(msg.tipo, "avisos"); puertos[0].postMessage({ya: ["k1", "k2"]}); }};
  const p = abrir({extra: {navigator: {serviceWorker: {controller}}, MessageChannel}}); p.SB.aviso = () => {}; p.SB.push = {sincronizar: (ev, ya) => llamadas.push({ev, ya})};
  p.SB.guardar("notas"); await new Promise(r => setTimeout(r, 1800));
  assert.equal(llamadas.length, 1); assert.deepEqual(J(llamadas[0].ya), ["k1", "k2"]); assert.ok(Array.isArray(llamadas[0].ev));
});

test("página: sin service worker sincroniza igual, con la lista vacía", async () => {
  const llamadas = [], p = abrir({extra: {navigator: {}, MessageChannel}}); p.SB.aviso = () => {}; p.SB.push = {sincronizar: (ev, ya) => llamadas.push(ya)};
  p.SB.guardar("notas"); await new Promise(r => setTimeout(r, 1800)); assert.deepEqual(J(llamadas), [[]]);
});
