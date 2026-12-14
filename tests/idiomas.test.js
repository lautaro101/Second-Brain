const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, J} = require("./helpers");
const P = () => { const p = abrir(); p.SB.aviso = () => {}; p.SB.pintar = () => {}; const SB = p.SB, R = SB.mods.idiomas, U = R.util, {ymd, sumar} = SB.u; return {SB, R, U, ymd, sumar, D: () => SB.datos("idiomas")}; };
const montar = p => { const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; p.SB.pintar = () => p.R.pantalla(el); p.R.pantalla(el); return el; };
const clic = (el, dataset) => el.onclick({target: {closest: () => ({dataset, closest: () => null})}});
const envio = (el, f, campos) => el.onsubmit({preventDefault() {}, target: {closest: () => ({dataset: {f}, elements: Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, {value: v}]))})}});

test("idiomas: se registra sin fallos, es del grupo Estudio y arranca vacío", () => {
  const p = P(); assert.deepEqual(J(p.SB.fallos), {}); assert.equal(p.R.grupo, "est"); assert.deepEqual(J(p.D()), {i: [], s: [], p: []});
  assert.deepEqual(J(p.R.hoy()), []); assert.deepEqual(J(p.R.avisos()), []); assert.match(p.R.semana()[0], /Todavía no cargaste/);
});

test("crear y practicar: sin repetir idiomas, minutos acotados y tipo válido", () => {
  const p = P(), i = p.U.crear("  Inglés ", {nv: "B1", meta: 999}); assert.equal(i.n, "Inglés"); assert.equal(i.nv, "B1"); assert.equal(i.meta, 240); assert.equal(p.U.meta(i), 240);
  assert.equal(p.U.crear("inglés").id, i.id, "no repite el idioma"); assert.equal(p.D().i.length, 1); assert.equal(p.U.crear("   "), null); assert.equal(p.U.meta(p.U.crear("Portugués")), 20, "meta por defecto de 20");
  const x = p.U.practicar(i, "25", "h", "  con Ana  "); assert.equal(x.min, 25); assert.equal(x.tp, "h"); assert.equal(x.n, "Hablar 25 min"); assert.equal(x.x, "con Ana"); assert.equal(x.f, p.ymd());
  assert.equal(p.U.practicar(i, 0, "e"), null); assert.equal(p.U.practicar(i, "abc", "e"), null); assert.equal(p.U.practicar(null, 10, "e"), null);
  assert.equal(p.U.practicar(i, 9999, "zzz").min, 600); assert.equal(p.D().s[1].tp, "e", "un tipo desconocido pasa a escuchar"); assert.equal("x" in p.D().s[1], false, "sin nota no guarda el campo");
  assert.equal(p.U.practicar(i, 5, "e", "", p.sumar(p.ymd(), 3)).f, p.ymd(), "no se anota en el futuro"); assert.equal(p.U.practicar(i, 5, "e", "", p.sumar(p.ymd(), -2)).f, p.sumar(p.ymd(), -2));
});

test("minutos, racha y semana", () => {
  const p = P(), i = p.U.crear("Inglés", {meta: 20}), hoy = p.ymd(), d = k => p.sumar(hoy, -k);
  assert.equal(p.U.racha(i), 0); p.U.practicar(i, 10, "e", "", d(1)); p.U.practicar(i, 15, "v", "", d(2)); assert.equal(p.U.racha(i), 2, "si hoy todavía no practicaste, la racha no se corta");
  p.U.practicar(i, 10, "l"); p.U.practicar(i, 5, "l"); assert.equal(p.U.minDia(i, hoy), 15); assert.equal(p.U.racha(i), 3); p.U.practicar(i, 20, "e", "", d(4)); assert.equal(p.U.racha(i), 3, "un día sin practicar corta la racha");
  const s = p.U.semana(i); assert.equal(s.total, 15 + 10 + 15 + 20); assert.equal(s.practicados, 4); assert.equal(s.min.length, 7); assert.equal(s.min[6], 15); assert.deepEqual(J(s.tipos), {l: 15, e: 30, v: 15}); assert.equal(p.U.minutosDelDia(hoy), 15);
  p.U.practicar(i, 30, "e", "", d(10)); assert.equal(p.U.semana(i).total, 60, "la semana son solo los últimos 7 días");
});

test("palabras: sin repetir y mandarlas a Tarjetas una sola vez", () => {
  const p = P(), i = p.U.crear("Inglés"); assert.ok(p.U.palabra(i, "Though", "aunque", "Though it rained, we went")); assert.equal(p.U.palabra(i, " though ", "otra"), false); assert.equal(p.U.palabra(i, "", "x"), null); p.U.palabra(i, "sin significado", "");
  assert.equal(p.U.paraTarjetas(i).length, 1, "las que no tienen significado todavía no se pueden pasar");
  assert.equal(p.U.aTarjetas(i), 1); const T = p.SB.datos("tarjetas"), z = T.z.find(x => x.n === "Vocabulario de Inglés"); assert.ok(z); assert.equal(T.t.length, 1); assert.equal(T.t[0].t, "Though"); assert.equal(T.t[0].a, "aunque\nThough it rained, we went"); assert.equal(T.t[0].z, z.id); assert.equal(T.t[0].tp, "m");
  assert.equal(p.U.aTarjetas(i), 0, "no se vuelve a mandar"); assert.equal(p.D().p[0].z, 1); p.U.palabra(i, "Rely", "confiar"); assert.equal(p.U.aTarjetas(i), 1); assert.equal(T.z.length, 1, "reusa el mismo mazo"); assert.equal(T.t.length, 2);
  p.D().p.push({id: "zz", i: i.id, w: "though", t: "dup", c: 1}); assert.equal(p.U.aTarjetas(i), 0, "si la tarjeta ya existe no la duplica"); assert.equal(T.t.length, 2);
});

test("Hoy, avisos, resumen semanal, búsqueda y captura", () => {
  const p = P(), R = p.R; p.R.captura.guardar("serendipity - suerte de encontrar algo bueno"); const i = p.D().i[0]; assert.equal(i.n, "Inglés", "la captura crea Inglés si no hay idiomas"); assert.equal(p.D().p[0].w, "serendipity"); assert.equal(p.D().p[0].t, "suerte de encontrar algo bueno");
  i.meta = 20; let h = R.hoy(); assert.equal(h.length, 1); assert.match(h[0].t, /Practicar Inglés \(20 min\)/); assert.equal(h[0].hecho, false); assert.equal(h[0].ir, "#/idiomas");
  let a = R.avisos(); assert.equal(a.length, 1); assert.equal(a[0].solo, true); assert.equal(a[0].bg, true); assert.match(a[0].c, /Todavía no completaste Inglés/);
  p.U.practicar(i, 12, "e"); assert.match(R.hoy()[0].s, /Llevás 12 de 20 min/); assert.match(R.avisos()[0].c, /llevás 12 de 20/); p.U.practicar(i, 8, "e"); assert.equal(R.hoy()[0].hecho, true); assert.deepEqual(J(R.avisos()), [], "con la meta cumplida no avisa");
  i.meta = 30; i.av = false; assert.deepEqual(J(R.avisos()), [], "el aviso se puede apagar"); assert.match(R.semana()[0], /Inglés: 20 min en 1 de 7 días \(meta 30 min por día\)/);
  assert.equal(R.buscar("serendip").length, 1); assert.equal(R.buscar("ingles").length, 1); p.U.practicar(i, 5, "l", "un capítulo de Dune"); assert.equal(R.buscar("dune").length, 1); assert.equal(R.buscar("zzzz").length, 0);
});

test("ajustar y borrar un idioma (con la Papelera)", () => {
  const p = P(), i = p.U.crear("Inglés"), o = p.U.crear("Francés"); p.U.practicar(i, 10, "e"); p.U.palabra(i, "hello", "hola"); p.U.practicar(o, 10, "e");
  assert.equal(p.U.ajustar(i, {n: "Francés", meta: 30}), false, "no permite un nombre repetido"); assert.equal(p.U.ajustar(i, {n: ""}), false);
  assert.equal(p.U.ajustar(i, {n: "Inglés técnico", nv: "B2", meta: "45", av: false}), true); assert.equal(i.n, "Inglés técnico"); assert.equal(i.nv, "B2"); assert.equal(i.meta, 45); assert.equal(i.av, false);
  assert.equal(p.U.ajustar(i, {n: "Inglés técnico", nv: "", meta: "x", av: true}), true); assert.equal("nv" in i, false); assert.equal(i.meta, 45, "una meta inválida deja la anterior"); assert.equal("av" in i, false);
  assert.equal(p.U.borrar(i), true); assert.deepEqual(J(p.D().i.map(x => x.n)), ["Francés"]); assert.equal(p.D().s.length, 1); assert.equal(p.D().p.length, 0);
  const x = p.SB.datos("papelera").x; assert.ok(x.length >= 3, "el idioma, su práctica y su palabra quedan en la Papelera"); assert.ok(x.some(e => e.m === "idiomas" && e.k === "s" && e.l === "Escuchar 10 min"), "la práctica se lee bien en la Papelera");
});

test("pantalla: empezar con un idioma, anotar práctica y palabras, pasar a Tarjetas", () => {
  const p = P(), el = montar(p); assert.match(el.innerHTML, /Empezar/); assert.match(el.innerHTML, /value="Inglés"/);
  envio(el, "nuevo", {n: "Inglés"}); assert.equal(p.D().i.length, 1); assert.match(el.innerHTML, /Hoy: <b>0<\/b> de 20 min/); assert.match(el.innerHTML, /Todavía no hay racha/);
  envio(el, "practica", {tp: "v", min: "15", x: "Phrasal verbs"}); assert.equal(p.D().s.length, 1); assert.match(el.innerHTML, /Hoy: <b>15<\/b> de 20 min/); assert.match(el.innerHTML, /Racha: <b>1 día<\/b>/); assert.match(el.innerHTML, /Phrasal verbs/); assert.match(el.innerHTML, /<b>15<\/b> min en 1 de 7 días/);
  envio(el, "practica", {tp: "e", min: "0"}); assert.equal(p.D().s.length, 1, "sin minutos no anota");
  envio(el, "palabra", {w: "Rely", t: "confiar", e: "I rely on you"}); assert.equal(p.D().p.length, 1); assert.match(el.innerHTML, /Pasar 1 a Tarjetas/); envio(el, "palabra", {w: "rely", t: "x"}); assert.equal(p.D().p.length, 1);
  clic(el, {a: "tarjetas"}); assert.equal(p.SB.datos("tarjetas").t.length, 1); assert.equal(el.innerHTML.includes("Pasar 1 a Tarjetas"), false); assert.match(el.innerHTML, /En Tarjetas ✓/);
  envio(el, "nuevo", {n: "Portugués"}); assert.equal(p.U.estado().sel, p.D().i[1].id); assert.match(el.innerHTML, /data-a="sel"/); clic(el, {a: "sel", id: p.D().i[0].id}); assert.match(el.innerHTML, /Rely/);
  clic(el, {a: "del-ses", id: p.D().s[0].id}); assert.equal(p.D().s.length, 0); clic(el, {a: "del-pal", id: p.D().p[0].id}); assert.equal(p.D().p.length, 0);
});

test("Retos: los minutos de Idiomas suman para sugerir Saber", () => {
  const p = abrir(); p.SB.aviso = () => {}; const SB = p.SB, U = SB.mods.retos.util, f = SB.u.ymd(), r = U.crear({ini: f, sab: "m"});
  assert.equal(U.detectado(r, f).s, undefined); const i = SB.mods.idiomas.util.crear("Inglés"); SB.mods.idiomas.util.practicar(i, 12, "v");
  let d = U.detectado(r, f); assert.equal(d.s.v, "m"); assert.match(d.s.t, /12 minutos en Idiomas/); SB.datos("estudio").s.push({id: "e", m: "m", f, min: 10, c: 1});
  d = U.detectado(r, f); assert.equal(d.s.v, "f", "Estudio e Idiomas se suman: 22 minutos alcanzan para los 20 de la semana 1"); assert.match(d.s.t, /22 minutos en Estudio e Idiomas/);
  const l = U.crear.call(null, {}); assert.equal(l, null, "ya hay un reto activo"); r.sab = "l"; assert.equal(U.detectado(r, f).s, undefined, "con Saber solo de lectura no cuentan");
});
