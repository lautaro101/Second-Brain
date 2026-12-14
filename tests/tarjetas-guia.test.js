const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, leer} = require("./helpers");
const EXTRA = {setInterval, clearInterval, Blob, Response, DecompressionStream, TextDecoder, fetch, AbortController, URL};
const T = p => p.SB.mods.tarjetas, U = p => T(p).util, D = p => p.SB.datos("tarjetas");
const pantalla = p => { const el = {querySelectorAll: () => [], querySelector: () => null, set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; T(p).pantalla(el); return el; };
const clic = (el, dataset) => el.onclick({target: {closest: () => ({dataset})}});
const MAT = "La mitocondria produce energía en forma de ATP para toda la célula. El ribosoma sintetiza proteínas a partir de aminoácidos en el citoplasma.";
const mazoCon = (p, cartas) => { const z = {id: "z1", n: "Mazo", m: "", c: 1}; D(p).z.push(z); U(p).agregarTarjetas(cartas.map(([t, a]) => ({t, a, tp: "m"})), z.id); return z; };

test("tarjetas y estudio: sin lookbehind (compatibilidad con navegadores viejos) y sin restos de IA local", () => {
  ["modulos/tarjetas.js", "modulos/estudio.js"].forEach(f => { const c = leer(f); assert.ok(!/\(\?<[=!]/.test(c), f); assert.ok(!/SB\.ia\b|Ollama|IA local/.test(c), "resto de IA en " + f); });
  assert.ok(!require("fs").existsSync(require("path").join(__dirname, "..", "ia.js")), "ia.js ya no existe");
});
test("guía de Tarjetas: se abre desde Hoy del módulo, tiene todas las secciones y «Entendido» vuelve", async () => {
  const p = abrir({extra: EXTRA}); p.SB.pintar = () => {}; let el = pantalla(p); assert.match(el.innerHTML, /❓ Guía/); clic(el, {a: "guia"}); el = pantalla(p); const h = el.innerHTML;
  assert.match(h, /Cómo se usa Tarjetas/); ["1. Armar un mazo", "2. Cómo escribir los apuntes", "3. Repasar", "4. Exámenes", "5. Cosas para saber"].forEach(x => assert.ok(h.includes(x), x));
  clic(el, {a: "ir", v: "inicio"}); assert.ok(!/Cómo se usa Tarjetas/.test(pantalla(p).innerHTML));
});
test("guía de Tarjetas: los botones, números y límites que nombra son los de la app", async () => {
  const p = abrir({extra: EXTRA}); p.SB.aviso = () => {}; p.SB.pintar = () => {};
  const guia = (() => { const q = abrir({extra: EXTRA}); q.SB.pintar = () => {}; clic(pantalla(q), {a: "guia"}); return pantalla(q).innerHTML; })(), codigo = leer("modulos/tarjetas.js"), vistas = [];
  const z = mazoCon(p, [["¿Capital de Francia?", "París"], ["¿Capital de Italia?", "Roma"], ["¿Capital de España?", "Madrid"], ["¿Capital de Portugal?", "Lisboa"], ["¿Capital de Alemania?", "Berlín"]]); let el = pantalla(p); vistas.push(el.innerHTML);
  clic(el, {a: "abrir", z: z.id}); el = pantalla(p); vistas.push(el.innerHTML); const enviar = (nombre, campos) => el.onsubmit({preventDefault() {}, target: {closest: () => ({dataset: {f: nombre}, elements: Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, {value: v}]))})}});
  enviar("texto-material", {x: MAT + " " + "relleno ".repeat(40), n: "A"}); vistas.push(pantalla(p).innerHTML);
  clic(pantalla(p), {a: "ir", v: "mazo"}); clic(pantalla(p), {a: "repasar", z: z.id}); vistas.push(pantalla(p).innerHTML); el = pantalla(p); clic(el, {a: "mostrar"}); vistas.push(pantalla(p).innerHTML); clic(pantalla(p), {a: "salir-repaso"});
  clic(pantalla(p), {a: "examen", z: z.id}); el = pantalla(p); vistas.push(el.innerHTML); el.onsubmit({preventDefault() {}, target: {closest: () => ({dataset: {f: "exam-ir"}, elements: {z: {value: z.id}, n: {value: "5"}, tipo: {value: "es"}}})}}); el = pantalla(p); vistas.push(el.innerHTML);
  clic(el, {a: "revelar"}); clic(el, {a: "falle"}); vistas.push(pantalla(p).innerHTML); for (let i = 0; i < 5; i++) { clic(pantalla(p), {a: "revelar"}); clic(pantalla(p), {a: "falle"}); clic(pantalla(p), {a: "siguiente"}); } vistas.push(pantalla(p).innerHTML);
  const todo = vistas.join("\n"); ["Mostrar respuesta", "Otra vez", "Difícil", "Bien", "Fácil", "Acerté", "Fallé", "Copiar el pedido para Claude", "Pegar tarjetas ya hechas", "＋ Mazo", "Repasar", "📝 Examen", "Elegir archivo"].forEach(b => { assert.ok(guia.includes(b) || b === "Elegir archivo", "la guía no nombra: " + b); assert.ok(todo.includes(b), "la app ya no tiene el botón que nombra la guía: " + b); });
  assert.equal(abrir({extra: EXTRA}).SB.mods.tarjetas.inicial().np, 15); assert.match(guia, /hasta 15 tarjetas nuevas/); assert.match(guia, /más de 150 tarjetas/); assert.match(codigo, /grande = ts\.length > 150/); assert.match(guia, /100 mil caracteres/); assert.match(codigo, /MAXTX = 100000/);
  const c = U(p).calificar, t = {}; c(t, 2, "2026-11-01"); assert.equal(t.it, 1); c(t, 2, "2026-11-01"); assert.equal(t.it, 3); assert.match(guia, /1 día, después en 3/); assert.match(guia, /hasta 3 veces/);
  [".txt", ".md", ".docx", ".pdf"].forEach(x => assert.ok(guia.includes(x), x)); assert.match(guia, /Anki/);
});
