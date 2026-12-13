// Ejecutar UNA vez: node worker/claves.mjs  → pegá el resultado en el secreto VAPID_JWK. No lo subas al repositorio.
const k = await crypto.subtle.generateKey({name: "ECDSA", namedCurve: "P-256"}, true, ["sign"]);
console.log(JSON.stringify(await crypto.subtle.exportKey("jwk", k.privateKey)));
