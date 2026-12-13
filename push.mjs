// Web Push sin librerías: VAPID (RFC 8292) y cifrado aes128gcm (RFC 8291).
const te = new TextEncoder(), S = crypto.subtle;
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const deb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const unir = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await S.deriveBits({name: "HKDF", hash: "SHA-256", salt, info}, await S.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
export const publica = jwk => b64(unir(new Uint8Array([4]), deb64(jwk.x), deb64(jwk.y)));

export async function cifrar(sub, texto) {
  const ua = deb64(sub.keys.p256dh), auth = deb64(sub.keys.auth), P = {name: "ECDH", namedCurve: "P-256"};
  const par = await S.generateKey(P, true, ["deriveBits"]), as = new Uint8Array(await S.exportKey("raw", par.publicKey));
  const secreto = new Uint8Array(await S.deriveBits({name: "ECDH", public: await S.importKey("raw", ua, P, false, [])}, par.privateKey, 256));
  const ikm = await hkdf(auth, secreto, unir(te.encode("WebPush: info\0"), ua, as), 32), sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), iv = await hkdf(sal, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const k = await S.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await S.encrypt({name: "AES-GCM", iv}, k, unir(te.encode(texto), new Uint8Array([2]))));
  return unir(sal, new Uint8Array([0, 0, 16, 0, 65]), as, ct);
}
export async function enviar(sub, aviso, jwk, contacto) {
  const j = o => b64(te.encode(JSON.stringify(o)));
  const base = j({typ: "JWT", alg: "ES256"}) + "." + j({aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: contacto});
  const k = await S.importKey("jwk", jwk, {name: "ECDSA", namedCurve: "P-256"}, false, ["sign"]);
  const firma = b64(await S.sign({name: "ECDSA", hash: "SHA-256"}, k, te.encode(base)));
  return fetch(sub.endpoint, {method: "POST", body: await cifrar(sub, JSON.stringify(aviso)),
    headers: {authorization: `vapid t=${base}.${firma}, k=${publica(jwk)}`, "content-encoding": "aes128gcm", ttl: "43200"}});
}
