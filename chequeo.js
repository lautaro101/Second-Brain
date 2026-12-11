/* Second Brain · Estado de la app (Ajustes → «Estado de la app»).
   Revisa EN ESTE DISPOSITIVO lo que no se puede probar desde afuera: si los datos se guardan bien y el navegador no los va a borrar, si la app anda sin conexión,
   si los avisos están activados, cuándo fue la última copia y la última sincronización y si los feriados están al día. Cada punto dice ✔ / ⚠️ / ❌ con una frase y,
   si hay algo para hacer, un botón. «Copiar informe» arma un texto corto (sin ninguno de tus datos) para mandarlo si algo falla.
   evaluar(env) es una función pura (se prueba sola); recolectar() junta los datos del navegador. No guarda ni manda nada a ningún lado. */
(function () {
"use strict";
const SB = window.SB; if (!SB) return;
try {
const A = SB.almacen, {esc} = SB.u, DIA = 864e5;
const dias = (t, ahora) => Math.max(0, Math.floor((ahora - t) / DIA));
const hace = n => n === 0 ? "hoy" : n === 1 ? "ayer" : "hace " + n + " días";
const fechaCorta = t => new Date(t).toLocaleDateString("es-AR");

/* ---------- la evaluación (pura) ----------
   env: {motor, persistido, version, lista, fallos[], sw, instalada, notif, hayDatos, copia, sync:{ult, mod}, feriados:{fecha}|null, offset, zona} */
function evaluar(e, ahora) {
  e = e || {}; ahora = ahora || Date.now(); const L = [];
  const add = (id, s, t, d, ac) => L.push({id, s, t, d: d || "", ac: ac || null});

  if (e.motor === "indexeddb") add("datos", "ok", "Tus datos se guardan bien en este dispositivo", "Van a la base del navegador (IndexedDB), que aguanta mucho más que el almacenamiento común.");
  else add("datos", "aviso", "Los datos se guardan en un lugar chico", "Este navegador usa el almacenamiento común (unos 5 MB). Sirve, pero con muchas notas podría llenarse: hacé copias seguido.");
  if (e.persistido === true) add("persist", "ok", "El navegador no va a borrar tus datos por falta de espacio");
  else if (e.persistido === false) add("persist", "aviso", "El navegador podría borrar tus datos si le falta espacio", "Pedile que los conserve. En el celu suele aceptarlo solo al instalar la app.", {a: "persistir", t: "Pedir que los conserve"});
  else add("persist", "info", "No se pudo comprobar si el navegador conserva tus datos", "Algunos navegadores no lo informan.");

  if (e.version && e.lista && e.version !== e.lista) add("archivos", "mal", "Los archivos no coinciden", "La app es la " + e.version + " pero modulos/lista.js es la " + e.lista + ". Falta subir al sitio la carpeta modulos (lo que tiene adentro, pisando lo anterior).");
  else if (e.fallos && e.fallos.length) add("archivos", "aviso", e.fallos.length === 1 ? "1 parte tiene problemas" : e.fallos.length + " partes tienen problemas", e.fallos.slice(0, 6).join(", ") + ". Lo demás sigue funcionando.");
  else add("archivos", "ok", "Todo cargó bien (versión " + (e.version || "?") + ")", "Los módulos y los archivos de la app coinciden.");

  if (e.sw === "activo") add("offline", "ok", "Funciona sin conexión", "La app ya está guardada en este dispositivo.");
  else if (e.sw === "no-soporta") add("offline", "aviso", "Este navegador no permite usarla sin conexión");
  else add("offline", "aviso", "Todavía no está lista para usarse sin conexión", "Abrila una vez con internet y recargá: en la primera visita todavía se está guardando.");
  if (e.instalada) add("instalada", "ok", "Está instalada como app");
  else add("instalada", "aviso", "Todavía no está instalada como app", "Los avisos del celu y el uso sin conexión andan mejor con la app instalada (Ajustes → «Instalar la app»).");

  if (e.notif === "granted") add("avisos", "ok", "Los avisos están activados", "", {a: "probar", t: "Probar un aviso ahora"});
  else if (e.notif === "denied") add("avisos", "mal", "Los avisos están bloqueados en el navegador", "Se desbloquean en la configuración del sitio: el candado de la barra de direcciones o, en el celu, Ajustes → Apps → Second Brain → Notificaciones.");
  else if (e.notif === "default") add("avisos", "aviso", "Los avisos todavía no están activados", "Sin ellos no te llegan los recordatorios de tareas, pagos ni fechas.", {a: "activar", t: "Activar avisos"});
  else add("avisos", "aviso", "Este navegador no permite avisos");

  if (!e.hayDatos) add("copia", "info", "Todavía no hay datos para copiar");
  else if (!e.copia) add("copia", "aviso", "Nunca guardaste una copia en un archivo", "Descargá una copia o vinculá el archivo de Drive u OneDrive (Copia de seguridad y Sincronizar, más arriba).");
  else { const n = dias(e.copia, ahora); add("copia", n <= 7 ? "ok" : n <= 30 ? "aviso" : "mal", "Última copia en un archivo: " + hace(n) + " (" + fechaCorta(e.copia) + ")", n <= 7 ? "" : "Conviene guardar una copia: si se pierde el dispositivo, es lo único que queda."); }

  if (!e.sync || !e.sync.ult) add("sync", "info", "Sin sincronizar entre dispositivos", "Es opcional. Si usás la app en la PC y en el celu, mirá «Sincronizar» más arriba.");
  else { const n = dias(e.sync.ult, ahora);
    if (e.sync.mod && n >= 2) add("sync", "aviso", "Hay cambios sin guardar en el archivo de sincronización", "El último guardado fue " + hace(n) + ". Tocá «Sincronizar» (o guardá el archivo) para que el otro dispositivo los vea.");
    else if (n <= 7) add("sync", "ok", "Última sincronización: " + hace(n) + " (" + fechaCorta(e.sync.ult) + ")");
    else add("sync", "aviso", "Hace " + n + " días que no sincronizás", "Si usás otro dispositivo, sus cambios no están acá todavía."); }

  if (e.feriados) {
    const f = e.feriados.fecha ? new Date(e.feriados.fecha + "T12:00:00").getTime() : 0;
    if (!f) add("feriados", "info", "Usa los feriados que trae la app", "Tocá «Actualizar» para traer los más nuevos (necesita internet).", {a: "feriados", t: "Actualizar feriados"});
    else { const n = dias(f, ahora); if (n <= 45) add("feriados", "ok", "Feriados actualizados " + hace(n) + " (" + fechaCorta(f) + ")"); else add("feriados", "aviso", "Los feriados se actualizaron " + hace(n), "Se actualizan solos una vez por mes con internet; también podés hacerlo ahora.", {a: "feriados", t: "Actualizar feriados"}); }
  }
  if (typeof e.offset === "number") {
    if (e.offset === 180) add("hora", "ok", "La hora del dispositivo es la de Argentina (UTC−3)");
    else add("hora", "aviso", "La zona horaria del dispositivo no es la de Argentina" + (e.zona ? " (" + e.zona + ")" : ""), "Los cobros, feriados y avisos se calculan con la hora del dispositivo: si viajás o el reloj está mal, pueden correrse un día.");
  }
  return L;
}
const resumen = L => { const m = L.filter(x => x.s === "mal").length, a = L.filter(x => x.s === "aviso").length;
  return m ? (m === 1 ? "1 cosa para arreglar" : m + " cosas para arreglar") + (a ? " y " + a + " para revisar" : "") : a ? (a === 1 ? "1 cosa para revisar" : a + " cosas para revisar") : "Todo en orden"; };

/* ---------- lo que se junta del navegador ---------- */
async function recolectar() {
  const W = window, N = W.navigator || {}, e = {};
  e.motor = A.motor(); e.version = W.APP_VERSION; e.lista = W.SB_LISTA_VERSION; e.fallos = Object.keys(SB.fallos || {});
  try { e.persistido = N.storage && N.storage.persisted ? await N.storage.persisted() : null; } catch (x) { e.persistido = null; }
  e.sw = !N.serviceWorker ? "no-soporta" : N.serviceWorker.controller ? "activo" : "sin";
  e.notif = W.Notification ? W.Notification.permission : "no";
  try { e.instalada = !!((W.matchMedia && W.matchMedia("(display-mode: standalone)").matches) || N.standalone === true); } catch (x) { e.instalada = false; }
  try { e.hayDatos = Object.keys(A.usuario()).some(k => /^sb_m_/.test(k)); } catch (x) { e.hayDatos = false; }
  try { const v = JSON.parse(W.localStorage.getItem("sb_copia")); e.copia = v && typeof v.t === "number" && (v.c === 1 || v.h) ? v.t : null; } catch (x) { e.copia = null; }   // sin c ni huella es solo el punto de partida del recordatorio (primer día), no una copia
  try { const s = A.leer("sb_sync", null); e.sync = s && typeof s === "object" ? {ult: +s.ult || 0, mod: !!s.mod} : null; } catch (x) { e.sync = null; }
  try { if (SB.menu && SB.mods.fechas && SB.menu.entradas().some(x => x.id === "fechas")) e.feriados = {fecha: (SB.datos("fechas").auto || {}).fecha || null}; else e.feriados = null; } catch (x) { e.feriados = null; }
  try { e.offset = new Date().getTimezoneOffset(); e.zona = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (x) {}
  return e;
}
const ICONO = {ok: "✔️", aviso: "⚠️", mal: "❌", info: "ℹ️"}, ETQ = {ok: "Bien", aviso: "Para revisar", mal: "Hay que arreglarlo", info: "Información"};
function informe(L, ahora) {
  const N = window.navigator || {}, p = window.screen ? window.screen.width + "x" + window.screen.height : "?";
  return ["Second Brain " + (window.APP_VERSION || "?") + " · " + new Date(ahora || Date.now()).toLocaleString("es-AR"), "Navegador: " + (N.userAgent || "?") + " · Pantalla: " + p, resumen(L), ""]
    .concat(L.map(x => (x.s === "ok" ? "[ok] " : x.s === "mal" ? "[MAL] " : x.s === "aviso" ? "[revisar] " : "[info] ") + x.t + (x.d && x.s !== "ok" ? " — " + x.d : ""))).join("\n");
}
SB.chequeo = {evaluar, recolectar, informe, resumen};

/* ---------- la sección de Ajustes ---------- */
SB.secciones.push(cont => {
  let L = [], cargando = true;
  const pintar = () => { cont.innerHTML = `<section class="card" id="chequeo"><h3>🩺 Estado de la app</h3>
    <p class="ayuda">${cargando ? "Revisando…" : esc(resumen(L))}</p>
    <ul class="chq">${L.map(x => `<li class="chq-${x.s}"><span class="chq-i" role="img" aria-label="${ETQ[x.s]}">${ICONO[x.s]}</span><div class="tx"><span>${esc(x.t)}</span>${x.d ? `<small>${esc(x.d)}</small>` : ""}${x.ac ? `<button data-a="ch-${x.ac.a}">${esc(x.ac.t)}</button>` : ""}</div></li>`).join("")}</ul>
    <div class="fila-b"><button data-a="ch-revisar">Revisar de nuevo</button><button data-a="ch-copiar">Copiar informe</button></div>
    <small>Se revisa solo en este dispositivo y no manda nada a ningún lado.</small></section>`; };
  const revisar = () => { cargando = true; pintar(); return recolectar().then(e => { L = evaluar(e); cargando = false; pintar(); }).catch(() => { cargando = false; L = []; pintar(); }); };
  const click = sel => { const b = document.querySelector(sel); if (b) { b.click(); return true; } return false; };   // reutiliza los botones de Avisos que ya existen en Ajustes
  SB.u.eventos(cont, {a: (a, n) => {
    if (a === "ch-revisar") revisar();
    else if (a === "ch-persistir") { try { navigator.storage.persist().then(ok => { SB.aviso(ok ? "Listo: el navegador conservará tus datos" : "El navegador no lo aceptó (en el celu suele aceptarlo al instalar la app)"); revisar(); }); } catch (x) { SB.aviso("Este navegador no lo permite"); } }
    else if (a === "ch-activar") { if (!click('[data-a="avisos"]') && window.Notification) Notification.requestPermission(); setTimeout(revisar, 1200); }
    else if (a === "ch-probar") { if (!click('[data-a="prueba"]')) { const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) c.postMessage({tipo: "prueba"}); } SB.aviso("Si no te llegó el aviso, revisá los permisos del navegador"); }
    else if (a === "ch-feriados") { const m = SB.mods.fechas; if (m && m.actualizarFeriados) Promise.resolve(m.actualizarFeriados()).then(() => setTimeout(revisar, 300)); }
    else if (a === "ch-copiar") { const t = informe(L); const listo = () => SB.aviso("Informe copiado"); try { navigator.clipboard.writeText(t).then(listo, () => alert(t)); } catch (x) { alert(t); } }
  }});
  revisar();
});
} catch (e) { SB.fallos["chequeo.js"] = e.message; }
})();
