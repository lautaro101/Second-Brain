process.env.TZ = "UTC";
const test = require("node:test"), assert = require("node:assert/strict");
const {abrirSW} = require("./helpers");

test("push: el mensaje cifrado se puede descifrar como lo haría el navegador", async () => {
  const {cifrar, b64} = await import("../worker/push.mjs"), S = crypto.subtle, P = {name: "ECDH", namedCurve: "P-256"}, te = new TextEncoder();
  const ua = await S.generateKey(P, true, ["deriveBits"]), pub = Buffer.from(await S.exportKey("raw", ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const m = Buffer.from(await cifrar({keys: {p256dh: b64(pub), auth: b64(auth)}}, "hola")), sal = m.subarray(0, 16), as = m.subarray(21, 86);
  const sec = await S.deriveBits({name: "ECDH", public: await S.importKey("raw", as, P, false, [])}, ua.privateKey, 256);
  const hk = async (salt, ikm, info, n) => S.deriveBits({name: "HKDF", hash: "SHA-256", salt, info}, await S.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8);
  const ikm = await hk(auth, sec, Buffer.concat([Buffer.from("WebPush: info\0"), pub, as]), 32);
  const k = await S.importKey("raw", await hk(sal, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["decrypt"]);
  const claro = Buffer.from(await S.decrypt({name: "AES-GCM", iv: await hk(sal, ikm, te.encode("Content-Encoding: nonce\0"), 12)}, k, m.subarray(86)));
  assert.equal(claro.subarray(0, -1).toString(), "hola");
});
test("push: el Worker elige los mismos avisos que el service worker", async () => {
  const w = await import("../worker/avisos.mjs"), sw = abrirSW(), ahora = new Date("2026-11-19T09:00:00Z");
  const ev = [{f: "2026-11-20", t: "A", k: "1"}, {f: "2026-11-22", t: "B", av: [3, 1], hoy: true}, {f: "2026-11-19", t: "C", solo: true}, {f: "2026-11-19", t: "D", bg: true}];
  assert.deepEqual(w.avisosPendientes(ev, ahora, [], false), JSON.parse(JSON.stringify(sw.avisosPendientes(ev, ahora, [], false))));
});
test("push: la API rechaza pedidos sin la clave", async () => {
  const w = (await import("../worker/index.mjs")).default;
  const r = await w.fetch(new Request("https://x.dev/api/clave"), {CLAVE: "secreta"});
  assert.equal(r.status, 401);
});
