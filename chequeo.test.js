// Estado de la app: evaluar() es pura (se prueba con distintos dispositivos inventados); recolectar() no puede romper nada.
const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, J} = require("./helpers");
const D = 864e5, AHORA = new Date(2026, 10, 29, 12, 0, 0).getTime();
const bueno = {motor: "indexeddb", persistido: true, version: "1.39.0", lista: "1.39.0", fallos: [], sw: "activo", instalada: true, notif: "granted", hayDatos: true, copia: AHORA - 2 * D, sync: {ult: AHORA - 1 * D, mod: false}, feriados: {fecha: "2026-11-20"}, offset: 180, zona: "America/Argentina/Buenos_Aires"};
const ev = (extra, S) => { const {SB} = S || abrir(); return J(SB.chequeo.evaluar({...bueno, ...extra}, AHORA)); };
const de = (L, id) => L.find(x => x.id === id);

test("un dispositivo sano sale todo en orden, sin botones de arreglo", () => {
  const {SB} = abrir(), L = J(SB.chequeo.evaluar(bueno, AHORA)); assert.ok(L.length >= 10); assert.ok(L.every(x => x.s === "ok"), J(L.filter(x => x.s !== "ok").map(x => x.id)).join()); assert.equal(SB.chequeo.resumen(L), "Todo en orden");
});
test("datos: sin IndexedDB avisa; con IndexedDB está bien", () => { assert.equal(de(ev({motor: "localstorage"}), "datos").s, "aviso"); assert.equal(de(ev({}), "datos").s, "ok"); });
test("persistencia: si no está asegurada ofrece pedirla; si no se puede comprobar, solo informa", () => {
  const f = de(ev({persistido: false}), "persist"); assert.equal(f.s, "aviso"); assert.equal(f.ac.a, "persistir"); assert.equal(de(ev({persistido: null}), "persist").s, "info");
});
test("archivos: versión distinta de la lista de módulos es un error con la solución; módulos con fallas es un aviso", () => {
  const m = de(ev({lista: "1.38.0"}), "archivos"); assert.equal(m.s, "mal"); assert.match(m.d, /carpeta modulos/);
  const a = de(ev({fallos: ["lectura.js", "sync.x"]}), "archivos"); assert.equal(a.s, "aviso"); assert.match(a.t, /2 partes/); assert.match(a.d, /lectura\.js/);
});
test("sin conexión: activo está bien; sin service worker o sin soporte, avisa", () => { assert.equal(de(ev({sw: "sin"}), "offline").s, "aviso"); assert.equal(de(ev({sw: "no-soporta"}), "offline").s, "aviso"); assert.equal(de(ev({instalada: false}), "instalada").s, "aviso"); });
test("avisos: activados → botón de probar; sin activar → botón de activar; bloqueados → error con el camino para desbloquear", () => {
  assert.equal(de(ev({}), "avisos").ac.a, "probar"); const d = de(ev({notif: "default"}), "avisos"); assert.equal(d.s, "aviso"); assert.equal(d.ac.a, "activar");
  const b = de(ev({notif: "denied"}), "avisos"); assert.equal(b.s, "mal"); assert.equal(b.ac, null); assert.match(b.d, /Notificaciones/); assert.equal(de(ev({notif: "no"}), "avisos").s, "aviso");
});
test("copia: hasta 7 días bien, hasta 30 para revisar, más de 30 es un error; nunca guardada avisa; sin datos solo informa", () => {
  const c = (extra) => de(ev(extra), "copia"); assert.equal(c({copia: AHORA - 7 * D}).s, "ok"); assert.equal(c({copia: AHORA - 8 * D}).s, "aviso"); assert.equal(c({copia: AHORA - 31 * D}).s, "mal");
  assert.equal(c({copia: null}).s, "aviso"); assert.equal(c({copia: null, hayDatos: false}).s, "info"); assert.match(c({copia: AHORA}).t, /hoy/); assert.match(c({copia: AHORA - D}).t, /ayer/);
});
test("sincronización: sin usar solo informa; reciente bien; con cambios sin guardar hace 2 días o más avisa; vieja avisa", () => {
  const s = extra => de(ev(extra), "sync"); assert.equal(s({sync: null}).s, "info"); assert.equal(s({sync: {ult: 0, mod: true}}).s, "info"); assert.equal(s({sync: {ult: AHORA - D, mod: true}}).s, "ok");
  assert.equal(s({sync: {ult: AHORA - 3 * D, mod: true}}).s, "aviso"); assert.equal(s({sync: {ult: AHORA - 10 * D, mod: false}}).s, "aviso"); assert.equal(s({sync: {ult: AHORA - 6 * D, mod: false}}).s, "ok");
});
test("feriados: sin actualizar usa los de la app; hasta 45 días bien; más viejos avisan; si Fechas está apagado no aparece", () => {
  const f = extra => de(ev(extra), "feriados"); assert.equal(f({feriados: {fecha: null}}).s, "info"); assert.equal(f({feriados: {fecha: null}}).ac.a, "feriados");
  assert.equal(f({feriados: {fecha: "2026-10-20"}}).s, "ok"); assert.equal(f({feriados: {fecha: "2026-09-01"}}).s, "aviso"); assert.equal(f({feriados: null}), undefined);
});
test("hora: UTC−3 está bien; otra zona avisa y dice cuál es", () => {
  assert.equal(de(ev({}), "hora").s, "ok"); const h = de(ev({offset: 0, zona: "Europe/London"}), "hora"); assert.equal(h.s, "aviso"); assert.match(h.t, /Europe\/London/); assert.equal(de(ev({offset: undefined}), "hora"), undefined);
});
test("resumen: cuenta lo que hay que arreglar y lo que hay que revisar", () => {
  const {SB} = abrir(), r = x => SB.chequeo.resumen([].concat(x).map(s => ({s})));
  assert.equal(r(["ok", "ok"]), "Todo en orden"); assert.equal(r(["ok", "aviso"]), "1 cosa para revisar"); assert.equal(r(["aviso", "aviso", "info"]), "2 cosas para revisar");
  assert.equal(r(["mal", "ok"]), "1 cosa para arreglar"); assert.equal(r(["mal", "mal", "aviso"]), "2 cosas para arreglar y 1 para revisar");
});
test("un entorno vacío o roto no rompe la evaluación", () => { const {SB} = abrir(); assert.doesNotThrow(() => SB.chequeo.evaluar({}, AHORA)); assert.doesNotThrow(() => SB.chequeo.evaluar(null, AHORA)); assert.doesNotThrow(() => SB.chequeo.evaluar({copia: "x", sync: "y", feriados: {fecha: "basura"}}, AHORA)); });
test("el informe es texto corto, con la versión y cada punto, y no incluye datos de las personas", () => {
  const {SB} = abrir(); SB.datos("notas").n.push({id: "1", x: "MI NOTA SECRETA", m: 1}); const L = SB.chequeo.evaluar({...bueno, notif: "denied", copia: null}, AHORA), t = SB.chequeo.informe(L, AHORA);
  assert.match(t, /^Second Brain 1\.\d+\.\d+/); assert.match(t, /\[MAL\] Los avisos están bloqueados/); assert.match(t, /\[revisar\] Nunca guardaste una copia/); assert.ok(!t.includes("SECRETA")); assert.ok(t.split("\n").length < 25);
});
test("recolectar: en un navegador sin las APIs devuelve datos usables (no rompe) y la evaluación los acepta", async () => {
  const {SB} = abrir(), e = await SB.chequeo.recolectar(); assert.equal(e.sw, "no-soporta"); assert.equal(e.notif, "no"); assert.equal(e.persistido, null); assert.ok(["indexeddb", "localstorage"].includes(e.motor));
  assert.equal(e.version, SB.chequeo ? e.version : null); assert.equal(e.hayDatos, false); assert.doesNotThrow(() => SB.chequeo.evaluar(e, AHORA));
});
test("recolectar: sabe si hay datos, lee la última copia y la sincronización guardadas", async () => {
  const d = abrir({datos: {sb_copia: JSON.stringify({t: AHORA - 5 * D, h: "abc123"})}}); d.SB.datos("tareas").t.push({id: "1", t: "x", f: "", p: "", h: 0, c: 1}); d.SB.guardar("tareas");
  d.SB.almacen.poner("sb_sync", {mods: {}, ult: AHORA - D, mod: true, arch: ""}); const e = await d.SB.chequeo.recolectar();
  assert.equal(e.hayDatos, true); assert.equal(e.copia, AHORA - 5 * D); assert.deepEqual(J(e.sync), {ult: AHORA - D, mod: true}); assert.deepEqual(J(e.feriados), {fecha: null});
});
test("recolectar: el punto de partida del recordatorio (primer día, sin huella) NO cuenta como una copia", async () => {
  const d = abrir({datos: {sb_copia: JSON.stringify({t: AHORA, h: ""})}}); d.SB.datos("tareas").t.push({id: "1", t: "x", f: "", p: "", h: 0, c: 1}); d.SB.guardar("tareas");
  const e = await d.SB.chequeo.recolectar(); assert.equal(e.copia, null); assert.equal(J(d.SB.chequeo.evaluar(e, AHORA)).find(x => x.id === "copia").s, "aviso");
});
test("recolectar: una copia de verdad (hecha por la app) sí cuenta, también las de versiones anteriores que ya tenían huella", async () => {
  const d = abrir(); d.SB.datos("tareas").t.push({id: "1", t: "x", f: "", p: "", h: 0, c: 1}); d.SB.guardar("tareas"); d.SB.copiaHecha(); const e = await d.SB.chequeo.recolectar(); assert.ok(e.copia > 0);
  const v = abrir({datos: {sb_copia: JSON.stringify({t: AHORA - D, h: "abc123"})}}); assert.equal((await v.SB.chequeo.recolectar()).copia, AHORA - D);
});
test("recolectar: si Fechas está apagado no pregunta por feriados", async () => { const d = abrir(); d.SB.almacen.poner("sb_cfg", {off: ["fechas"]}); assert.equal((await d.SB.chequeo.recolectar()).feriados, null); });
