// Hoy: «Primero esto», listas cortas con «Ver más», hechas plegadas y posponer desde Hoy (1.42.0).
const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, J} = require("./helpers");
const mod = (id, nombre) => ({id, nombre, icono: "x"});
const it = (t, extra) => Object.assign({t, hecho: false, tocar: () => {}}, extra || {});

test("hoy: lo marcado con u sale aparte y arriba, con el nombre del módulo, y no se repite en su tarjeta", () => {
  const {SB} = abrir(), P = SB.hoy.plan;
  const r = P([{m: mod("a", "Alfa"), it: [it("normal"), it("vencida", {u: 1})]}, {m: mod("b", "Beta"), it: [it("atrasado", {u: 1})]}]);
  assert.deepEqual(J(r.urgentes.map(x => x._mn + ":" + x.t)), ["Alfa:vencida", "Beta:atrasado"]);
  assert.deepEqual(J(r.tarjetas.map(t => t.pend.map(x => x.t))), [["normal"], []]);
  assert.equal(r.todos.length, 3, "el conteo del resumen incluye todo");
});
test("hoy: un ítem urgente que ya se hizo no queda en «Primero esto»: va a las hechas de su módulo", () => {
  const {SB} = abrir(), r = SB.hoy.plan([{m: mod("a", "Alfa"), it: [it("listo", {u: 1, hecho: true}), it("falta")]}]);
  assert.equal(r.urgentes.length, 0); assert.deepEqual(J(r.tarjetas[0].hechas.map(x => x.t)), ["listo"]);
});
test("hoy: se muestran 4 pendientes y el resto con «Ver más»; abierto muestra todas; las hechas van aparte", () => {
  const {SB} = abrir(), P = SB.hoy.plan, xs = [1, 2, 3, 4, 5, 6].map(n => it("p" + n)).concat([it("h1", {hecho: true})]), m = mod("a", "Alfa");
  let t = P([{m, it: xs}]).tarjetas[0]; assert.equal(SB.hoy.max, 4); assert.equal(t.pend.length, 4); assert.equal(t.mas, 2); assert.equal(t.plegar, false); assert.deepEqual(J(t.hechas.map(x => x.t)), ["h1"]); assert.equal(t.verHechas, false);
  t = P([{m, it: xs}], {"+a": true, "ha": true}).tarjetas[0]; assert.equal(t.pend.length, 6); assert.equal(t.mas, 0); assert.equal(t.plegar, true); assert.equal(t.verHechas, true);
  t = P([{m, it: xs.slice(0, 3)}], {"+a": true}).tarjetas[0]; assert.equal(t.plegar, false, "con 4 o menos no hace falta «Ver menos»");
});
test("hoy: módulos sin ítems o con ítems rotos no rompen nada", () => {
  const {SB} = abrir(), r = SB.hoy.plan([{m: mod("a", "A"), it: []}, {m: mod("b", "B"), it: null}, {m: mod("c", "C"), it: [null, undefined, it("ok")]}]);
  assert.equal(r.tarjetas.length, 1); assert.equal(r.todos.length, 1);
});
test("tareas: vencidas y de hoy son urgentes y se pueden posponer; las de más adelante no son urgentes", () => {
  const {SB} = abrir(), h = SB.u.ymd(), T = SB.datos("tareas").t;
  T.push({id: "a", t: "Vencida", f: SB.u.sumar(h, -2), p: "", h: 0, c: 1}, {id: "b", t: "De hoy", f: h, p: "", h: 0, c: 1}, {id: "c", t: "En 2 días", f: SB.u.sumar(h, 2), p: "", h: 0, c: 1}, {id: "d", t: "Con estrella", f: "", u: 1, p: "", h: 0, c: 1});
  const o = Object.fromEntries(SB.mods.tareas.hoy().map(x => [x.t, x]));
  assert.ok(o["Vencida"].u && o["De hoy"].u); assert.ok(!o["En 2 días"].u); assert.ok(!o["Con estrella"].u);
  assert.equal(typeof o["Vencida"].posponer, "function"); assert.equal(typeof o["En 2 días"].posponer, "function"); assert.equal(o["Con estrella"].posponer, undefined, "sin fecha no hay qué posponer");
});
test("tareas: posponer 1 día y 1 semana cuentan desde hoy (no desde la fecha vieja), anotan m y dejan de ser urgentes", () => {
  const {SB} = abrir(), h = SB.u.ymd(), T = SB.datos("tareas").t;
  T.push({id: "a", t: "Vieja", f: SB.u.sumar(h, -10), p: "", h: 0, c: 1}, {id: "b", t: "De hoy", f: h, p: "", h: 0, c: 1});
  const por = t => SB.mods.tareas.hoy().find(x => x.t === t);
  por("Vieja").posponer(1); assert.equal(T[0].f, SB.u.sumar(h, 1)); assert.ok(T[0].m > 1); assert.ok(!por("Vieja").u, "ya no es urgente");
  por("De hoy").posponer(7); assert.equal(T[1].f, SB.u.sumar(h, 7)); assert.ok(!por("De hoy"), "a 7 días ya no sale en Hoy");
});
test("tareas: el cambio de fecha hecho desde Hoy gana al juntar con otro dispositivo (la sincronización mira m)", () => {
  const {SB} = abrir(), t = SB.mods.tareas.sync[0].t; assert.equal(t({c: 5, h: 0}), 5); assert.equal(t({c: 5, h: 0, m: 90}), 90); assert.equal(t({c: 5, h: 70, m: 20}), 70);
});
test("finanzas: pagos atrasados o que vencen hoy son urgentes; los de los próximos días no", () => {
  const {SB} = abrir(), h = SB.u.ymd(), d = +h.slice(8), F = SB.datos("finanzas");
  if (d <= 25) F.f.push({id: "x", n: "Hoy", d, a: 1000, v: 0, pag: {}}, {id: "y", n: "Pronto", d: d + 2, a: 1000, v: 0, pag: {}});
  else F.f.push({id: "x", n: "Hoy", d, a: 1000, v: 0, pag: {}});
  const o = Object.fromEntries(SB.mods.finanzas.hoy().map(x => [x.t, x])); assert.ok(o["Hoy"].u);
  if (o["Pronto"]) assert.ok(!o["Pronto"].u);
});
test("pantalla Hoy: arma «Primero esto», «Ver más», hechas plegadas y los botones de posponer; el toque de Mañana cambia la fecha", () => {
  const {SB} = abrir(), h = SB.u.ymd(), T = SB.datos("tareas").t;
  T.push({id: "a", t: "Vencida", f: SB.u.sumar(h, -3), p: "", h: 0, c: 1});
  for (let i = 1; i <= 6; i++) T.push({id: "s" + i, t: "Sin fecha " + i, f: "", p: "", h: 0, c: 1});   // Hoy trae solo las últimas 3 sin fecha: no pasan de 4 pendientes
  const el = {}; SB.hoy.pantalla(el);
  assert.match(el.innerHTML, /Primero esto/); assert.match(el.innerHTML, /Tareas · ⛔ Crítica · venció hace 3 días/); assert.match(el.innerHTML, /data-d="1">Mañana/); assert.match(el.innerHTML, /data-d="7">En 1 semana/);
  assert.ok(el.innerHTML.indexOf("Primero esto") < el.innerHTML.indexOf("<h3>✅") || el.innerHTML.indexOf("Primero esto") < el.innerHTML.indexOf("Tareas</h3>"), "va antes que la tarjeta del módulo");
  assert.doesNotMatch(el.innerHTML.split("Primero esto")[1].split("</section>")[1] || "", /Vencida/, "no se repite en la tarjeta de Tareas");
  el.onclick({target: {closest: () => ({dataset: {a: "pos", i: "0", d: "1"}})}}); assert.equal(T[0].f, SB.u.sumar(h, 1));
  SB.hoy.pantalla(el); assert.doesNotMatch(el.innerHTML, /Primero esto/, "ya no es urgente");
});
test("pantalla Hoy: con más de 4 pendientes aparece «Ver N más» y tocarlo despliega; lo hecho queda plegado con su contador", () => {
  const {SB} = abrir({archivos: [{nombre: "z", codigo: `SB.registrar({id:"z",nombre:"Zeta",icono:"x",esquema:1,inicial:()=>({n:0}),pantalla(){},hoy:()=>[1,2,3,4,5,6].map(n=>({t:"item"+n,hecho:false,tocar(){}})).concat([{t:"ya",hecho:true,tocar(){}}])});`}]});
  const el = {}; SB.hoy.pantalla(el);
  assert.match(el.innerHTML, /Ver 2 más/); assert.doesNotMatch(el.innerHTML, /item5/); assert.match(el.innerHTML, /✓ 1 hecha hoy ▾/); assert.doesNotMatch(el.innerHTML, /<span>ya<\/span>/);
  assert.match(el.innerHTML, /6<\/b><span>cosas por hacer hoy/, "el resumen cuenta también lo plegado");
  el.onclick({target: {closest: () => ({dataset: {a: "mas", k: "+z"}})}}); SB.hoy.pantalla(el); assert.match(el.innerHTML, /item6/); assert.match(el.innerHTML, /Ver menos/);
  el.onclick({target: {closest: () => ({dataset: {a: "mas", k: "hz"}})}}); SB.hoy.pantalla(el); assert.match(el.innerHTML, /<span>ya<\/span>/); assert.match(el.innerHTML, /hecha hoy ▴/);
});
