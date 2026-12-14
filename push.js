/* Second Brain · notificaciones con la app cerrada (Web Push). Apagadas hasta que las actives en Ajustes. Manda los títulos de tus avisos a TU Worker. */
(function () {
"use strict";
const SB = window.SB; if (!SB) return;
const K = "sb_push", {esc} = SB.u;
const leer = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
const guardar = c => { try { localStorage.setItem(K, JSON.stringify(c)); } catch (e) {} };
const api = async (ruta, clave, cuerpo, method) => { const r = await fetch("./api/" + ruta, {method: method || (cuerpo ? "POST" : "GET"), headers: {authorization: "Bearer " + clave}, body: cuerpo && JSON.stringify(cuerpo)});
  if (!r.ok) throw new Error(r.status === 401 ? "Clave incorrecta." : "El servidor de avisos no respondió (" + r.status + ")."); return r.json(); };
const suscripcion = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
let ultimos = [], enviado = "", yaLocal = [];
async function sincronizar(ev, ya) {
  if (ev) ultimos = ev;
  if (Array.isArray(ya)) yaLocal = [...new Set(yaLocal.concat(ya.filter(x => typeof x === "string")))].slice(-80);   // avisos que el teléfono ya mostró
  const c = leer(); if (!c.clave) return;
  try { const s = await suscripcion(); if (!s) return;
    const d = {sub: s.toJSON(), eventos: ultimos, ya: yaLocal, hora: c.hora, offset: new Date().getTimezoneOffset()}, t = JSON.stringify(d);
    if (t !== enviado) { await api("push", c.clave, d); enviado = t; }   // solo si cambió algo
    delete SB.fallos["push.js"];   // si andaba mal y ahora anda, la tarjeta «Con problemas» se va sola
  } catch (e) {
    if (navigator.onLine === false || /failed to fetch|load failed|networkerror/i.test(e.message || "")) return;   // sin internet no es un problema de la app: se reintenta en el próximo cambio
    SB.fallos["push.js"] = e.message;
  }
}
async function activar(clave, hora) {
  if (!("PushManager" in window)) throw new Error("Este navegador no lo permite. En iPhone, agregá primero la app a la pantalla de inicio.");
  if (await Notification.requestPermission() !== "granted") throw new Error("Los avisos quedaron bloqueados.");
  const {publica} = await api("clave", clave);
  const bytes = Uint8Array.from(atob(publica.replace(/-/g, "+").replace(/_/g, "/")), x => x.charCodeAt(0));
  const s = await (await navigator.serviceWorker.ready).pushManager.subscribe({userVisibleOnly: true, applicationServerKey: bytes});
  guardar({clave, hora}); enviado = ""; await sincronizar(); await api("probar", clave, {sub: s.toJSON()});
}
async function desactivar() { const c = leer(), s = await suscripcion(); if (s) { await api("push", c.clave, {sub: s.toJSON()}, "DELETE").catch(() => {}); await s.unsubscribe(); } guardar({}); }
SB.push = {sincronizar};
SB.secciones.push(cont => {
  const pintar = () => { const c = leer(); cont.innerHTML = `<section class="card"><h3>🔔 Avisos con la app cerrada${c.clave ? " · activos" : ""}</h3><p class="ayuda">Los títulos de tus avisos se guardan en tu servidor de Cloudflare.</p>
    <form data-f="push"><input name="clave" type="password" placeholder="Clave del servidor" required value="${esc(c.clave || "")}"><label class="fila"><span class="tx">A partir de qué hora</span><input name="hora" type="number" min="0" max="23" value="${c.hora == null ? 8 : c.hora}" style="width:64px;margin:0"></label><button class="pri">${c.clave ? "Guardar y probar" : "Activar"}</button></form>${c.clave ? `<div class="fila-b"><button type="button" data-a="push-no">Desactivar</button></div>` : ""}</section>`; };
  SB.u.eventos(cont, {
    a: a => { if (a === "push-no") desactivar().then(pintar); },
    f: (a, f) => { activar(f.clave.value.trim(), Number(f.hora.value)).then(() => { SB.aviso("Listo: te mandé una prueba"); pintar(); }).catch(e => alert(e.message)); }
  });
  pintar();
});
})();
