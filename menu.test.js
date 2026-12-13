// Menú principal: grupos, favoritos con orden propio y números en las tarjetas.
const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, modulo, J} = require("./helpers");
const ids = L => J(L.map(x => x.id));

test("menú: cada módulo activo aparece en un grupo, una sola vez, y están Inbox y Revisión semanal", () => {
  const {SB} = abrir(), M = SB.menu, todos = M.grupos().flatMap(g => g.items.map(e => e.id));
  assert.equal(new Set(todos).size, todos.length); SB.orden.forEach(id => assert.ok(todos.includes(id), id + " no está en ningún grupo")); assert.ok(todos.includes("inbox")); assert.ok(todos.includes("semana"));
});
test("menú: los grupos salen en orden y los vacíos no se muestran", () => {
  const {SB} = abrir(), g = SB.menu.grupos(); assert.deepEqual(J(g.map(x => x.id)), ["dia", "est", "salud", "din", "mas", "sis"]);
  assert.deepEqual(ids(g[0].items), ["inbox", "notas", "tareas", "habitos", "diario"]); assert.ok(g.every(x => x.items.length));
  const {SB: S2} = abrir({archivos: [modulo("a")]}); assert.deepEqual(J(S2.menu.grupos().map(x => x.id)), ["mas", "dia", "sis"].sort((x, y) => ["dia", "est", "salud", "din", "mas", "sis"].indexOf(x) - ["dia", "est", "salud", "din", "mas", "sis"].indexOf(y)));
});
test("menú: un módulo nuevo sin grupo va a «Más herramientas»; si declara grupo, va ahí; un grupo inventado no lo rompe", () => {
  const {SB} = abrir({archivos: [modulo("nuevo"), modulo("sano", "{grupo:'salud'}"), modulo("raro", "{grupo:'inventado'}")]}), g = Object.fromEntries(SB.menu.grupos().map(x => [x.id, ids(x.items)]));
  assert.ok(g.mas.includes("nuevo")); assert.ok(g.salud.includes("sano")); assert.ok(g.mas.includes("raro"));
});
test("favoritos: sin elegir, vienen Inbox, Tareas, Hábitos y Notas; si los vaciás quedan vacíos", () => {
  const {SB} = abrir(), M = SB.menu; assert.deepEqual(ids(M.favoritos()), ["inbox", "tareas", "habitos", "notas"]);
  ["inbox", "tareas", "habitos", "notas"].forEach(id => M.alternarFav(id)); assert.deepEqual(ids(M.favoritos()), []);
});
test("favoritos: fijar suma al final, volver a tocar saca, y se guarda en la configuración del dispositivo", () => {
  const {SB} = abrir(), M = SB.menu; M.alternarFav("diario"); assert.deepEqual(ids(M.favoritos()), ["inbox", "tareas", "habitos", "notas", "diario"]);
  M.alternarFav("tareas"); assert.deepEqual(ids(M.favoritos()), ["inbox", "habitos", "notas", "diario"]); assert.deepEqual(J(SB.almacen.leer("sb_cfg").fav), ["inbox", "habitos", "notas", "diario"]);
});
test("favoritos: mover cambia el orden; en los bordes no hace nada", () => {
  const {SB} = abrir(), M = SB.menu; M.mover("notas", -1); assert.deepEqual(ids(M.favoritos()), ["inbox", "tareas", "notas", "habitos"]);
  M.mover("inbox", -1); M.mover("habitos", 1); assert.deepEqual(ids(M.favoritos()), ["inbox", "tareas", "notas", "habitos"]); M.mover("inexistente", 1); assert.deepEqual(ids(M.favoritos()), ["inbox", "tareas", "notas", "habitos"]);
});
test("favoritos: un módulo apagado o que ya no existe no se ve ni estorba al mover", () => {
  const {SB} = abrir(); SB.almacen.poner("sb_cfg", {off: ["tareas"], fav: ["inbox", "tareas", "fantasma", "habitos", "notas"]}); const M = SB.menu;
  assert.deepEqual(ids(M.favoritos()), ["inbox", "habitos", "notas"]); M.mover("habitos", -1); assert.deepEqual(ids(M.favoritos()), ["habitos", "inbox", "notas"]);
  assert.ok(!M.grupos().flatMap(g => ids(g.items)).includes("tareas"));
});
test("favoritos: una configuración rota (no es lista) vuelve a los de fábrica", () => {
  const {SB} = abrir(); SB.almacen.poner("sb_cfg", {off: [], fav: "basura"}); assert.deepEqual(ids(SB.menu.favoritos()), ["inbox", "tareas", "habitos", "notas"]);
});
test("número del Inbox: cuántas cosas esperan (y nada si está vacío)", () => {
  const {SB} = abrir(), inbox = () => SB.menu.entradas().find(e => e.id === "inbox").ins; assert.equal(inbox(), null);
  SB.inbox.poner([{id: "1", t: "a", f: 1}, {id: "2", t: "b", f: 2}]); assert.equal(inbox().n, 2);
});
test("número de Tareas: las que piden atención, en rojo si hay vencidas", () => {
  const {SB} = abrir(), ayer = SB.u.sumar(SB.u.ymd(), -1), t = () => SB.menu.entradas().find(e => e.id === "tareas").ins;
  assert.equal(t(), null); SB.datos("tareas").t.push({id: "1", t: "Vencida", f: ayer, p: "", h: 0, c: 1}, {id: "2", t: "Hecha", f: ayer, p: "", h: 5, c: 1}, {id: "3", t: "Lejos", f: "2099-01-01", p: "", h: 0, c: 1});
  assert.equal(t().n, 1); assert.equal(t().alerta, true);
});
test("número de los demás módulos: lo que tienen pendiente en Hoy (ítems con hecho: false)", () => {
  const {SB} = abrir(), M = SB.menu; SB.datos("habitos").h.push({id: "h", n: "Inglés", d: [0, 1, 2, 3, 4, 5, 6], h: {}, c: 1});
  const n = id => (M.entradas().find(e => e.id === id).ins || {}).n || 0, antes = n("habitos"); assert.equal(antes, SB.mods.habitos.hoy().filter(x => x.hecho === false).length); assert.ok(antes >= 1);
  SB.mods.habitos.hoy().find(x => x.hecho === false).tocar(); assert.equal(n("habitos"), antes - 1);
});
test("número: un módulo puede poner el suyo, se corta en 99 y un número en cero no se muestra", () => {
  const {SB} = abrir({archivos: [modulo("a", "{insignia:()=>250}"), modulo("b", "{insignia:()=>({n:3,alerta:true})}"), modulo("c", "{insignia:()=>0}")]}), E = Object.fromEntries(SB.menu.entradas().map(e => [e.id, e.ins]));
  assert.equal(E.a.n, 99); assert.deepEqual(J(E.b), {n: 3, alerta: true}); assert.equal(E.c, null);
});
test("número: si el módulo falla al calcularlo, el menú sigue entero", () => {
  const {SB} = abrir({archivos: [modulo("roto", "{insignia(){throw new Error('x')}}"), modulo("sano")]}); const E = SB.menu.entradas(); assert.ok(E.some(e => e.id === "roto") && E.some(e => e.id === "sano"));
});
test("número: Fechas cuenta lo de Hoy (cobro cerca) porque sus ítems marcan hecho: false", () => {
  const {SB} = abrir(), h = SB.mods.fechas.hoy(new Date(2026, 10, 18)); assert.ok(h.length >= 1); assert.ok(h.every(x => x.hecho === false));
});
test("menú: en Módulos los fijados no se repiten en sus grupos (y un grupo que queda vacío desaparece); la lista completa sigue disponible", () => {
  const {SB} = abrir(), M = SB.menu, ver = g => Object.fromEntries(g.map(x => [x.id, ids(x.items)]));
  assert.deepEqual(ver(M.grupos(null, true)).dia, ["diario"]); assert.deepEqual(ver(M.grupos()).dia, ["inbox", "notas", "tareas", "habitos", "diario"]);
  M.alternarFav("diario"); assert.equal(ver(M.grupos(null, true)).dia, undefined, "si todo el grupo está fijado, no queda un título vacío");
  ["inbox", "tareas", "habitos", "notas", "diario"].forEach(id => M.alternarFav(id)); assert.deepEqual(ver(M.grupos(null, true)).dia, ["inbox", "notas", "tareas", "habitos", "diario"]);
});
