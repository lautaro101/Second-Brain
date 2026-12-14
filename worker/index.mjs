import {avisosPendientes} from "./avisos.mjs";
import {enviar, publica} from "./push.mjs";
const resp = (o, status = 200) => Response.json(o, {status});
const id = async e => "d:" + [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(e)))].map(x => x.toString(16).padStart(2, "0")).join("");
const contacto = env => env.CONTACTO || "mailto:avisos@example.com";

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!u.pathname.startsWith("/api/")) return env.ASSETS ? env.ASSETS.fetch(req) : resp({}, 404);
    if (!env.CLAVE || req.headers.get("authorization") !== "Bearer " + env.CLAVE) return resp({error: "Clave incorrecta"}, 401);
    let jwk; try { jwk = JSON.parse(env.VAPID_JWK); } catch (e) { return resp({error: "Falta el secreto VAPID_JWK en el servidor"}, 500); }
    if (u.pathname === "/api/clave") return resp({publica: publica(jwk)});
    const d = await req.json().catch(() => null), ep = d && d.sub && d.sub.endpoint;
    if (typeof ep !== "string" || !ep.startsWith("https://")) return resp({error: "Pedido inválido"}, 400);
    const k = await id(ep);
    if (req.method === "DELETE") { await env.AVISOS.delete(k); return resp({ok: 1}); }
    if (u.pathname === "/api/probar") { const r = await enviar(d.sub, {titulo: "Second Brain", cuerpo: "Las notificaciones funcionan.", key: "prueba"}, jwk, contacto(env)); return resp({ok: r.ok, estado: r.status}, r.ok ? 200 : 502); }
    const antes = (await env.AVISOS.get(k, "json")) || {};
    await env.AVISOS.put(k, JSON.stringify({sub: d.sub, eventos: (Array.isArray(d.eventos) ? d.eventos : []).slice(0, 200), hora: Number(d.hora) || 0, offset: Number(d.offset) || 0, ya: [...new Set((antes.ya || []).concat((Array.isArray(d.ya) ? d.ya : []).filter(x => typeof x === "string")))].slice(-80)}));
    return resp({ok: 1});
  },
  async scheduled(_, env) {
    const jwk = JSON.parse(env.VAPID_JWK);
    for (const {name} of (await env.AVISOS.list({prefix: "d:"})).keys) {
      try {   // si un dispositivo falla (red, suscripción rota), los demás igual reciben sus avisos
        const d = await env.AVISOS.get(name, "json"); if (!d) continue;
        const local = new Date(Date.now() - d.offset * 60000);   // el Worker corre en UTC
        if (local.getHours() < d.hora) continue;
        let cambio = false;
        for (const a of avisosPendientes(d.eventos, local, d.ya, false).slice(0, 10)) {
          const r = await enviar(d.sub, a, jwk, contacto(env));
          if (r.status === 404 || r.status === 410) { await env.AVISOS.delete(name); cambio = false; break; }
          if (r.ok) { d.ya.push(a.key); cambio = true; }
        }
        if (cambio) { d.ya = d.ya.slice(-80); await env.AVISOS.put(name, JSON.stringify(d)); }
      } catch (e) { console.error("aviso falló", name, e && e.message); }
    }
  }
};
