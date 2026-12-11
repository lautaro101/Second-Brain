// Sincronización del menú: reglas del Inbox (con borrados), favoritos y «ordenar solo» viajan entre dispositivos.
const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, J, dormir} = require("./helpers");
const tick = () => dormir(4);
const archivo = d => J(d.SB.sync.empaquetar());
const sinc = (a, b) => b.SB.sync.aplicar(archivo(a));           // lo del dispositivo a llega al b
const ids = d => J(d.SB.reglas.lista().map(r => r.id));
const pals = d => J(d.SB.reglas.lista().map(r => r.p));
const favs = d => J(d.SB.menu.favoritos().map(e => e.id));
const marcar = d => d.SB.sync.marcarTodo();

test("dos dispositivos sin tocar nada no se cambian entre sí", () => {
  const pc = abrir(), celu = abrir(); marcar(pc); marcar(celu); const r = sinc(pc, celu); assert.equal(r.n, 0); assert.deepEqual(ids(celu), ids(pc)); assert.deepEqual(favs(celu), favs(pc));
});
test("una regla creada en la PC aparece en el celu, arriba de las básicas", async () => {
  const pc = abrir(), celu = abrir(); marcar(celu); await tick(); pc.SB.reglas.agregar("e", "soldar, cortar", "tareas"); marcar(pc);
  const r = sinc(pc, celu); assert.ok(r.n >= 1); assert.equal(celu.SB.reglas.lista()[0].p, "soldar, cortar"); assert.equal(celu.SB.reglas.lista().length, 7);
  assert.equal(celu.SB.reglas.regla("Soldar el soporte").d, "tareas");
});
test("al sincronizar, las reglas básicas conservan su orden y las nuevas quedan arriba", async () => {
  const pc = abrir(), celu = abrir(); marcar(celu); await tick(); pc.SB.reglas.agregar("c", "taller", "notas"); await tick(); pc.SB.reglas.agregar("e", "soldar", "tareas"); marcar(pc); sinc(pc, celu);
  assert.deepEqual(pals(celu).slice(0, 2), ["soldar", "taller"]); assert.deepEqual(ids(celu).slice(2), ["a6", "a5", "a4", "a3", "a2", "a1"]);
});
test("una regla borrada en un lado se borra en el otro y no vuelve", async () => {
  const pc = abrir(), celu = abrir(); pc.SB.reglas.agregar("e", "soldar", "tareas"); marcar(pc); sinc(pc, celu); await tick(); const id = celu.SB.reglas.lista()[0].id;
  celu.SB.reglas.borrar(id); marcar(celu); sinc(celu, pc); assert.ok(!ids(pc).includes(id)); sinc(pc, celu); assert.ok(!ids(celu).includes(id), "no vuelve a aparecer");
});
test("una regla básica borrada también se borra en el otro dispositivo", async () => {
  const pc = abrir(), celu = abrir(); marcar(pc); marcar(celu); await tick(); pc.SB.reglas.borrar("a1"); marcar(pc);
  sinc(pc, celu); assert.ok(!ids(celu).includes("a1")); assert.equal(celu.SB.reglas.regla("gasté 500"), null);
});
test("reglas distintas en cada lado se juntan", async () => {
  const pc = abrir(), celu = abrir(); marcar(pc); marcar(celu); await tick(); pc.SB.reglas.agregar("e", "soldar", "tareas"); celu.SB.reglas.agregar("e", "estudiar", "tareas"); marcar(pc); marcar(celu);
  sinc(pc, celu); sinc(celu, pc); assert.deepEqual(J(pals(pc).sort()), J(pals(celu).sort())); assert.ok(pals(pc).includes("soldar") && pals(pc).includes("estudiar"));
});
test("favoritos: el cambio de un lado llega al otro (gana el último), y «ordenar solo» también", async () => {
  const pc = abrir(), celu = abrir(); marcar(pc); marcar(celu); await tick(); pc.SB.menu.alternarFav("diario"); pc.SB.menu.mover("diario", -1); marcar(pc);
  sinc(pc, celu); assert.deepEqual(favs(celu), favs(pc)); assert.equal(favs(celu).includes("diario"), true);
  await tick(); celu.SB.menu.alternarFav("notas"); marcar(celu); sinc(celu, pc); assert.deepEqual(favs(pc), favs(celu)); assert.equal(favs(pc).includes("notas"), false);
});
test("«ordenar solo» apagado en un lado se apaga en el otro", async () => {
  const pc = abrir(), celu = abrir(); marcar(pc); marcar(celu); await tick(); pc.SB.almacen.poner("sb_cfg", {off: [], auto: false}); pc.SB.menuDatos.poner({auto: false}); marcar(pc); sinc(pc, celu); assert.equal(celu.SB.reglas.auto(), false);
});
test("lo que no se comparte entre dispositivos queda como está: los módulos apagados", async () => {
  const pc = abrir(), celu = abrir(); celu.SB.almacen.poner("sb_cfg", {off: ["lectura"]}); marcar(celu); await tick(); pc.SB.reglas.agregar("e", "soldar", "tareas"); marcar(pc); sinc(pc, celu);
  assert.deepEqual(J(celu.SB.almacen.leer("sb_cfg").off), ["lectura"]); assert.equal(celu.SB.reglas.lista()[0].p, "soldar");
});
test("los ids viejos de las reglas básicas (b1…b6) se pasan a los nuevos y no se duplican", () => {
  const d = abrir(); d.SB.almacen.poner("sb_cfg", {off: [], reglas: [{id: "b1", tipo: "e", p: "comprar", d: "tareas"}, {id: "b5", tipo: "c", p: "#diario", d: "diario"}, {id: "propia", tipo: "e", p: "x", d: "notas"}]});
  assert.deepEqual(ids(d), ["a6", "a2", "propia"]);
});
test("seguridad: reglas que llegan en un archivo con forma rara se descartan, no rompen nada", () => {
  const d = abrir(); d.SB.menuDatos.poner({reglas: [{id: "ok", tipo: "e", p: "bien", d: "tareas", extra: "x"}, {id: 5, tipo: "e", p: "mal", d: "tareas"}, {id: "r2", tipo: "z", p: "mal", d: "tareas"}, null, "texto", {id: "r3", tipo: "c", p: null, d: "notas"}], fav: ["tareas", 7, null, "notas"], auto: "no"});
  assert.deepEqual(J(d.SB.reglas.lista()), [{id: "ok", tipo: "e", p: "bien", d: "tareas"}]); assert.deepEqual(favs(d), ["tareas", "notas"]); assert.equal(d.SB.reglas.auto(), true);
  d.SB.menuDatos.poner({reglas: "basura", fav: 3}); assert.equal(d.SB.reglas.lista().length, 1);
});
test("un archivo de una app que no conoce el menú (o con otra forma) no rompe la mezcla", () => {
  const pc = abrir(), celu = abrir(), j = archivo(pc); delete j.mods.menu; assert.doesNotThrow(() => celu.SB.sync.aplicar(j));
  const k = archivo(pc); k.mods.menu.d = "basura"; assert.doesNotThrow(() => celu.SB.sync.aplicar(k)); assert.ok(celu.SB.reglas.lista().length >= 1);
});
test("el archivo de Drive trae la unidad «menu» y conserva lo que otra versión de la app le haya puesto", () => {
  const pc = abrir(), j = archivo(pc); assert.ok(j.mods.menu); assert.deepEqual(J(j.mods.menu.d.fav), ["inbox", "tareas", "habitos", "notas"]); assert.equal(j.mods.menu.d.reglas.length, 6);
});
