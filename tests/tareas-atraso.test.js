const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, J} = require("./helpers");
const nuevo = () => { const p = abrir({extra: {setInterval, clearInterval}}); p.SB.pintar = () => {}; p.SB.aviso = () => {}; return p; };
const tarea = (p, t, d, extra = {}) => { const h = p.SB.u.ymd(); p.SB.datos("tareas").t.push(Object.assign({id: "t" + p.SB.datos("tareas").t.length + t, t, f: d === null ? "" : p.SB.u.sumar(h, d), p: "", h: 0, c: p.SB.datos("tareas").t.length + 1}, extra)); };
const pantalla = p => { const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; p.SB.mods.tareas.pantalla(el); return el; };
const cambio = (el, dataset, value) => el.onchange({target: {closest: () => ({dataset, value})}});
const pos = (h, s) => { const i = h.indexOf(s); assert.ok(i >= 0, "no está: " + s); return i; };

test("tareas: vence hoy es Urgente; vencida es un nivel más alto, y a los 3 días de atraso pasa a Crítica", () => {
  const p = nuevo(), n = p.SB.mods.tareas.nivel, h = p.SB.u.ymd(), t = d => ({f: p.SB.u.sumar(h, d), h: 0});
  assert.equal(n(t(0), h), "urgente"); assert.equal(n(t(-1), h), "vencida"); assert.equal(n(t(-2), h), "vencida"); assert.equal(n(t(-3), h), "critica"); assert.equal(n(t(-30), h), "critica");
  assert.equal(n(t(1), h), "prioridad"); assert.equal(n(t(5), h), "proxima"); assert.equal(n(t(20), h), "normal", "lo de antes no cambia");
});
test("tareas: la ⭐, una tarea hecha o sin fecha no cambian el atraso", () => {
  const p = nuevo(), n = p.SB.mods.tareas.nivel, h = p.SB.u.ymd(), v = d => p.SB.u.sumar(h, d);
  assert.equal(n({f: v(-5), h: 0, u: 1}, h), "critica"); assert.equal(n({f: v(-5), h: 99}, h), "normal", "hecha: no cuenta"); assert.equal(n({f: "", h: 0}, h), "normal"); assert.equal(n({f: "", h: 0, u: 1}, h), "prioridad");
});
test("tareas: los días de atraso se cuentan bien (y valen 0 si no venció, si está hecha o no tiene fecha)", () => {
  const p = nuevo(), a = p.SB.mods.tareas.atraso, h = p.SB.u.ymd(), v = d => p.SB.u.sumar(h, d);
  assert.equal(a({f: v(-1), h: 0}, h), 1); assert.equal(a({f: v(-12), h: 0}, h), 12); assert.equal(a({f: v(0), h: 0}, h), 0); assert.equal(a({f: v(3), h: 0}, h), 0); assert.equal(a({f: v(-5), h: 7}, h), 0); assert.equal(a({f: "", h: 0}, h), 0);
  assert.equal(a({f: "2026-03-01", h: 0}, "2026-03-31"), 30, "cruza de mes sin errores"); assert.equal(a({f: "2025-12-30", h: 0}, "2026-01-02"), 3, "cruza de año");
});
test("tareas: los días para pasar a Crítica se pueden cambiar; los valores raros vuelven a 3", () => {
  const p = nuevo(), n = p.SB.mods.tareas.nivel, h = p.SB.u.ymd(), t = d => ({f: p.SB.u.sumar(h, d), h: 0});
  p.SB.almacen.poner("sb_tareas_crit", 1); assert.equal(n(t(-1), h), "critica", "con 1, todo lo vencido es crítico"); assert.equal(n(t(0), h), "urgente");
  p.SB.almacen.poner("sb_tareas_crit", 5); assert.equal(n(t(-4), h), "vencida"); assert.equal(n(t(-5), h), "critica");
  [0, -2, 61, 999, "x", null].forEach(x => { p.SB.almacen.poner("sb_tareas_crit", x); assert.equal(n(t(-2), h), "vencida", String(x)); assert.equal(n(t(-3), h), "critica", String(x)); });
});
test("tareas: el ajuste de la pantalla guarda de 1 a 60 y ignora lo demás", () => {
  const p = nuevo(), D = () => p.SB.almacen.leer("sb_tareas_crit", "sin"); let el = pantalla(p); assert.match(el.innerHTML, /data-c="gc"/); assert.match(el.innerHTML, /Pasa a Crítica/);
  cambio(el, {c: "gc"}, "5"); assert.equal(D(), 5); cambio(el, {c: "gc"}, "0"); assert.equal(D(), 5, "0 se ignora"); cambio(el, {c: "gc"}, ""); assert.equal(D(), 5); cambio(el, {c: "gc"}, "61"); assert.equal(D(), 5); cambio(el, {c: "gc"}, "-3"); assert.equal(D(), 5); cambio(el, {c: "gc"}, "abc"); assert.equal(D(), 5);
  cambio(el, {c: "gc"}, "60"); assert.equal(D(), 60); cambio(el, {c: "gc"}, "1"); assert.equal(D(), 1);
});
test("tareas: la lista pone Críticas, Vencidas y Urgentes arriba, en ese orden, y cada una con los días de atraso", () => {
  const p = nuevo(); tarea(p, "Hoy", 0); tarea(p, "Ayer", -1); tarea(p, "Mañana", 1); tarea(p, "Hace cinco", -5); tarea(p, "Hace dos", -2);
  const h = pantalla(p).innerHTML;
  assert.ok(pos(h, "⛔ Críticas") < pos(h, "🚨 Vencidas") && pos(h, "🚨 Vencidas") < pos(h, "🔴 Urgentes") && pos(h, "🔴 Urgentes") < pos(h, "🟠 Prioridad"));
  assert.match(h, /Críticas <small>3 días o más de atraso/); assert.match(h, /Urgentes <small>vencen hoy/);
  assert.match(h, /venció hace 5 días \(\d\d\/\d\d\)/); assert.match(h, /venció hace 1 día \(/); assert.match(h, /venció hace 2 días \(/); assert.ok(!/venció hace 1 días/.test(h), "singular bien");
  assert.match(h, /⛔ Crítica<\/b>/); assert.match(h, /🚨 Vencida<\/b>/); assert.match(h, /🔴 Urgente<\/b>/);
});
test("tareas: dentro de cada nivel la que más días lleva va primero, y si empatan la más antigua; no se pierde ni se repite ninguna", () => {
  const p = nuevo(); tarea(p, "A-diez", -10); tarea(p, "B-cuarenta", -40); tarea(p, "C-cinco", -5); tarea(p, "D-cinco-bis", -5); tarea(p, "E-uno", -1); tarea(p, "F-dos", -2);
  const h = pantalla(p).innerHTML; ["B-cuarenta", "A-diez", "C-cinco", "D-cinco-bis"].reduce((ant, t) => { const i = pos(h, "<span>" + t + "</span>"); assert.ok(i > ant, t + " fuera de orden"); return i; }, -1);
  assert.ok(pos(h, "<span>D-cinco-bis</span>") < pos(h, "<span>F-dos</span>") && pos(h, "<span>F-dos</span>") < pos(h, "<span>E-uno</span>"), "críticas antes que vencidas, y 2 días antes que 1");
  ["A-diez", "B-cuarenta", "C-cinco", "D-cinco-bis", "E-uno", "F-dos"].forEach(t => assert.equal(h.split("<span>" + t + "</span>").length - 1, 1, t + " aparece una sola vez"));
});
test("tareas: el tablero respeta el mismo orden de atraso", () => {
  const p = nuevo(); p.SB.almacen.poner("sb_tareas_vista", "tablero"); tarea(p, "Hoy", 0); tarea(p, "Hace uno", -1); tarea(p, "Hace nueve", -9); tarea(p, "Hace cuatro", -4); tarea(p, "Futura", 6);
  const h = pantalla(p).innerHTML; ["Hace nueve", "Hace cuatro", "Hace uno", "Hoy", "Futura"].reduce((ant, t) => { const i = pos(h, "<span>" + t + "</span>"); assert.ok(i > ant, t); return i; }, -1);
});
test("tareas: Hoy ordena por atraso (la que más lleva primero) y marca las críticas; después vencen hoy y las prioritarias", () => {
  const p = nuevo(); tarea(p, "Prioridad en 2", 2); tarea(p, "Hoy", 0); tarea(p, "Hace uno", -1); tarea(p, "Hace siete", -7); tarea(p, "Hace dos", -2); tarea(p, "Hace tres", -3);
  const o = J(p.SB.mods.tareas.hoy().map(x => x.t + "|" + x.s));
  assert.deepEqual(o, ["Hace siete|⛔ Crítica · venció hace 7 días", "Hace tres|⛔ Crítica · venció hace 3 días", "Hace dos|Venció hace 2 días", "Hace uno|Venció hace 1 día", "Hoy|Vence hoy", "Prioridad en 2|Prioridad · vence en 2 días"]);
});
test("tareas: el número del menú cuenta críticas y vencidas y queda en alerta; las hechas no cuentan", () => {
  const p = nuevo(); tarea(p, "Hecha vieja", -20, {h: 5}); assert.deepEqual(J(p.SB.mods.tareas.insignia()), {n: 0, alerta: false});
  tarea(p, "Crítica", -9); tarea(p, "Vencida", -1); tarea(p, "Hoy", 0); tarea(p, "Lejos", 30); assert.deepEqual(J(p.SB.mods.tareas.insignia()), {n: 3, alerta: true});
});
test("tareas: la revisión semanal cuenta las críticas dentro de las vencidas", () => {
  const p = nuevo(), l = () => p.SB.mods.tareas.semana().find(x => /vencidas sin hacer/.test(x));
  assert.equal(l(), "0 vencidas sin hacer."); tarea(p, "Vencida", -1); assert.equal(l(), "1 vencidas sin hacer."); tarea(p, "Crítica", -8); assert.equal(l(), "2 vencidas sin hacer (1 crítica)."); tarea(p, "Otra crítica", -4); assert.equal(l(), "3 vencidas sin hacer (2 críticas).");
  p.SB.datos("tareas").t.forEach(x => { x.h = 1; }); assert.equal(l(), "0 vencidas sin hacer.", "hechas: no cuentan");
});
test("tareas: al hacer una tarea crítica sale de todas las listas; si se deshace vuelve con su atraso", () => {
  const p = nuevo(); tarea(p, "Vieja", -6); const T = p.SB.mods.tareas; assert.match(T.hoy()[0].s, /Crítica · venció hace 6 días/);
  T.alternar(p.SB.datos("tareas").t[0].id); assert.equal(T.hoy().length, 0); assert.ok(!/Críticas/.test(pantalla(p).innerHTML)); T.alternar(p.SB.datos("tareas").t[0].id); assert.match(T.hoy()[0].s, /venció hace 6 días/);
});
test("tareas: una tarea que se repite y quedó atrasada se ve crítica, y al hacerla la siguiente nace en el futuro", () => {
  const p = nuevo(), h = p.SB.u.ymd(); tarea(p, "Regar", -10, {r: {u: "s", n: 1}}); const T = p.SB.mods.tareas, x = p.SB.datos("tareas").t[0];
  assert.equal(T.nivel(x, h), "critica"); T.alternar(x.id); const sig = p.SB.datos("tareas").t.find(y => y !== x && y.t === "Regar"); assert.ok(sig.f > h, "la siguiente es de hoy en adelante"); assert.notEqual(T.nivel(sig, h), "critica");
});
test("tareas: los nombres y los ids con HTML se escapan en las secciones nuevas", () => {
  const p = nuevo(); tarea(p, "<img src=x onerror=alert(1)>", -9); tarea(p, "<b>x</b>", -1); const h = pantalla(p).innerHTML; assert.ok(!h.includes("<img src=x") && !h.includes("<b>x</b>")); assert.match(h, /&lt;img/);
});
