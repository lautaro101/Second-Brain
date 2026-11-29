// Fechas: cobro, cierre, feriados y fechas propias. Todo con fechas fijas (no depende del día en que se corran las pruebas).
const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, J} = require("./helpers");
const f = (a, m, d) => new Date(a, m - 1, d), ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const setup = () => { const {SB} = abrir(), u = SB.mods.fechas.util; return {SB, u, fer: u.mapaFeriados(), o: {n: "4", d1: 19}}; };

test("el módulo Fechas se registra sin fallos", () => { const {SB} = abrir(); assert.deepEqual(J(SB.fallos), {}); assert.ok(SB.mods.fechas); });
test("1ª quincena: el 19; si cae sábado o domingo pasa al lunes", () => {
  const {u, fer} = setup(); assert.equal(ymd(u.cobro1(2026, 10, fer, 19)), "2026-11-19"); assert.equal(ymd(u.cobro1(2026, 11, fer, 19)), "2026-12-21");   // 19/12/2026 es sábado
});
test("1ª quincena: si el 19 es feriado, y el día siguiente también, sigue de largo", () => {
  const {u} = setup(), fer = new Map([["2026-11-19", "x"], ["2026-11-20", "y"], ["2026-11-23", "z"]]); assert.equal(ymd(u.cobro1(2026, 10, fer, 19)), "2026-11-24");
});
test("2ª quincena: el 4º y el 5º día hábil no cuentan fines de semana ni feriados", () => {
  const {u, fer} = setup(); assert.equal(ymd(u.diaHabil(2026, 11, 4, fer)), "2026-12-04"); assert.equal(ymd(u.diaHabil(2026, 11, 5, fer)), "2026-12-09");   // 7 y 8/12 son feriados
});
test("próximos cobros desde el 17/11/2026: primero la 1ª de noviembre (el 19) y después la 2ª, que se cobra en diciembre", () => {
  const {u, fer, o} = setup(), L = u.proximosCobros(f(2026, 11, 17), 3, fer, o);
  assert.deepEqual(J(L.map(x => [x.q, ymd(x.desde)])), [[1, "2026-11-19"], [2, "2026-12-04"], [1, "2026-12-21"]]);
  assert.equal(u.tituloCobro(L[1]), "2ª quincena de noviembre");
});
test("«4º o 5º día hábil» da un rango", () => {
  const {u, fer} = setup(), p = u.proximosCobros(f(2026, 11, 25), 1, fer, {n: "45", d1: 19})[0]; assert.equal(p.q, 2); assert.equal(ymd(p.desde), "2026-12-04"); assert.equal(ymd(p.hasta), "2026-12-09");
});
test("el día de cobro configurable se respeta", () => { const {u, fer} = setup(); assert.equal(ymd(u.proximosCobros(f(2026, 11, 10), 1, fer, {n: "4", d1: 15})[0].desde), "2026-11-16"); });   // el 15/11 es domingo
test("cierre de quincena: el 15 y el último día del mes", () => {
  const {u} = setup(); assert.deepEqual(J(u.proximosCierres(f(2026, 11, 17), 3).map(x => ymd(x.fecha))), ["2026-11-30", "2026-12-15", "2026-12-31"]);
});
test("próximos feriados desde el 17/11/2026, con nombre y días que faltan", () => {
  const {u, fer} = setup(), L = u.proximosFeriados(f(2026, 11, 17), 3, fer);
  assert.deepEqual(J(L.map(x => ymd(x.fecha))), ["2026-11-23", "2026-12-07", "2026-12-08"]); assert.equal(L[0].dias, 6); assert.match(L[0].nombre, /Soberan/);
});
test("feriados cargados a mano se suman (y los inválidos se ignoran); los de internet pisan el nombre", () => {
  const {SB, u} = setup(); SB.datos("fechas").fer = "2026-11-27, 2026-13-40, basura"; SB.datos("fechas").auto = {fecha: "2026-11-01", dias: {"2026-11-23": "Soberanía (oficial)"}};
  const m = u.mapaFeriados(); assert.equal(m.get("2026-11-27"), "Feriado cargado a mano"); assert.equal(m.has("2026-13-40"), false); assert.equal(m.get("2026-11-23"), "Soberanía (oficial)");
  assert.equal(ymd(u.cobro1(2026, 10, new Map([["2026-11-19", "x"]]), 19)), "2026-11-20");
});
test("un feriado cargado a mano cambia el día de cobro", () => {
  const {SB, u, o} = setup(); SB.datos("fechas").fer = "2026-11-19"; assert.equal(ymd(u.proximosCobros(f(2026, 11, 17), 1, u.mapaFeriados(), o)[0].desde), "2026-11-20");
});
test("internet: los optativos no cuentan y los trasladables valen en el día nuevo", () => {
  const {u} = setup(), r = u.parsearFeriados(2027, [{dia: 1, mes: 1, motivo: "Año Nuevo", tipo: "inamovible"}, {dia: 17, mes: 6, motivo: "Güemes", tipo: "trasladable", traslado: 21}, {dia: 5, mes: 4, motivo: "Pascua", opcional: true}, null, {dia: 40, mes: 1}]);
  assert.deepEqual(J(r), {"2027-01-01": "Año Nuevo", "2027-06-21": "Güemes"}); assert.deepEqual(J(u.parsearFeriados(2027, "no es lista")), {});
});
test("cómo se dice cuánto falta para cobrar", () => {
  const {u} = setup(); assert.equal(u.cuandoCobro(5, 5), "Faltan 5 días."); assert.equal(u.cuandoCobro(1, 1), "Es mañana."); assert.equal(u.cuandoCobro(0, 0), "¡Es hoy!"); assert.equal(u.cuandoCobro(0, 1), "Hoy puede ser el día."); assert.equal(u.cuandoCobro(-1, 0), "Puede ser hoy o mañana.");
});
test("fechas propias: se repiten cada año y el 29/2 cae el 28 en años comunes", () => {
  const {u} = setup(); assert.equal(ymd(u.proxOcurrencia({f: "2000-12-05", a: true}, f(2026, 11, 17))), "2026-12-05"); assert.equal(ymd(u.proxOcurrencia({f: "2000-03-01", a: true}, f(2026, 11, 17))), "2027-03-01");
  assert.equal(ymd(u.proxOcurrencia({f: "2000-02-29", a: true}, f(2026, 11, 17))), "2027-02-28"); assert.equal(ymd(u.proxOcurrencia({f: "2028-02-29", a: true}, f(2027, 12, 1))), "2028-02-29");
  assert.equal(u.proxOcurrencia({f: "2026-10-01", a: false}, f(2026, 11, 17)), null); assert.equal(ymd(u.proxOcurrencia({f: "2026-12-24", a: false}, f(2026, 11, 17))), "2026-12-24"); assert.equal(u.proxOcurrencia({f: "basura", a: true}, f(2026, 11, 17)), null);
});
test("Hoy: el 18/11 muestra el cobro de la 1ª quincena (en 1 día) y no inventa otras cosas", () => {
  const {SB} = setup(), t = SB.mods.fechas.hoy(f(2026, 11, 18)); assert.equal(t.length, 1); assert.match(t[0].t, /1ª quincena de noviembre/); assert.equal(t[0].s, "Es mañana.");
});
test("Hoy: el 30/11 avisa que cierra la quincena; el 6/12 que el lunes es feriado; el 7/12 que hoy es feriado", () => {
  const {SB} = setup(), h = SB.mods.fechas; assert.ok(h.hoy(f(2026, 11, 30)).some(x => /Hoy cierra la 2ª quincena de noviembre/.test(x.t)));
  assert.ok(h.hoy(f(2026, 12, 6)).some(x => x.t === "Mañana es feriado" && /Feriado puente/.test(x.s))); assert.ok(h.hoy(f(2026, 12, 7)).some(x => x.t === "Hoy es feriado"));
});
test("Hoy: un día sin nada cerca no muestra nada", () => { const {SB} = setup(); assert.deepEqual(J(SB.mods.fechas.hoy(f(2026, 12, 10))), []); });
test("fechas propias: aparecen en Hoy desde 3 días antes (y el mismo día)", () => {
  const {SB} = setup(); SB.datos("fechas").e.push({id: "a", t: "Cumple de mamá", f: "1960-12-12", a: true, c: 1}, {id: "b", t: "Lejos", f: "2027-05-05", a: false, c: 2});
  const h = SB.mods.fechas; assert.equal(h.hoy(f(2026, 12, 10)).filter(x => x.t === "Cumple de mamá").length, 1); assert.equal(h.hoy(f(2026, 12, 9)).filter(x => x.t === "Cumple de mamá").length, 1); assert.equal(h.hoy(f(2026, 12, 8)).filter(x => x.t === "Cumple de mamá").length, 0); assert.equal(h.hoy(f(2026, 12, 12)).find(x => x.t === "Cumple de mamá").s, "Hoy · cada año");
});
test("avisos: cobro y cierre (hoy y mañana), feriados de lunes a viernes con 7, 3 y 1 día, y fechas propias", () => {
  const {SB} = setup(); SB.datos("fechas").e.push({id: "a", t: "Turno médico", f: "2026-11-25", a: false, c: 1});
  const av = SB.mods.fechas.avisos(f(2026, 11, 17)); assert.ok(av.some(x => x.f === "2026-11-19" && /cobrás la 1ª quincena/.test(x.t) && !x.av));
  assert.ok(av.some(x => x.f === "2026-11-30" && /cierra/.test(x.t))); assert.ok(av.some(x => x.f === "2026-11-23" && x.t === "es feriado" && x.av.join() === "7,3,1"));
  assert.ok(av.some(x => x.f === "2026-11-25" && x.t === "Turno médico" && x.k === "a" && x.hoy));
  assert.equal(new Set(av.filter(x => x.k).map(x => x.f + x.k)).size, av.filter(x => x.k).length, "no se pisan dos avisos del mismo día");
});
test("avisos: los feriados que caen en fin de semana no avisan", () => {
  const {SB} = setup(), av = SB.mods.fechas.avisos(f(2027, 4, 20)); assert.equal(av.filter(x => x.t === "es feriado").every(x => ![0, 6].includes(new Date(x.f + "T12:00:00").getDay())), true);
});
test("búsqueda: «cobro», «feriado», el nombre de un feriado y el título de una fecha propia", () => {
  const {SB} = setup(); SB.datos("fechas").e.push({id: "a", t: "Renovar carnet", f: "2027-02-01", a: false, c: 1}); const b = SB.mods.fechas.buscar;
  assert.ok(b("cobro").some(x => /quincena/.test(x.t))); assert.ok(b("feriado").length >= 3); assert.ok(b("navidad").some(x => x.t === "Navidad")); assert.ok(b("carnet").some(x => x.t === "Renovar carnet"));
});
test("revisión semanal: cobro, cierre y feriados de los próximos 7 días", () => {
  const {SB} = setup(), s = SB.mods.fechas.semana(f(2026, 11, 17)).join(" "); assert.match(s, /Cobrás la 1ª quincena de noviembre/); assert.match(s, /Feriado el lunes 23 de noviembre/);
});
test("sincronización: las fechas propias viajan como colección, la configuración junta entera", () => {
  const {SB} = setup(); assert.equal(SB.mods.fechas.sync[0].k, "e"); assert.equal(SB.mods.fechas.sync[0].t({c: 9}), 9);
});

test("fechas: la Papelera la cubre sola (una fecha propia borrada se puede devolver)", () => {
  const {SB} = abrir(); SB.datos("fechas").e.push({id: "1", t: "Cumple de mamá", f: "1960-12-12", a: true, c: 1}); SB.guardar("fechas"); SB.alArrancar[SB.alArrancar.length - 1]();
  SB.datos("fechas").e = []; SB.guardar("fechas"); assert.equal(SB.datos("papelera").x.length, 1); assert.equal(SB.datos("papelera").x[0].l, "Cumple de mamá");
});
test("fechas: apagar «mostrar el cobro» saca el cobro y el cierre de Hoy, avisos y semana, pero deja feriados y fechas propias", () => {
  const {SB} = setup(), h = SB.mods.fechas; SB.datos("fechas").e.push({id: "a", t: "Turno médico", f: "2026-11-19", a: false, c: 1}); SB.datos("fechas").ac = false;
  assert.deepEqual(J(h.hoy(f(2026, 11, 18)).map(x => x.t)), ["Turno médico"]); const av = h.avisos(f(2026, 11, 17));
  assert.ok(!av.some(x => /cobrás|cierra/.test(x.t))); assert.ok(av.some(x => x.t === "es feriado")); assert.ok(av.some(x => x.t === "Turno médico")); assert.ok(!h.semana(f(2026, 11, 17)).join(" ").includes("Cobrás"));
  assert.ok(h.buscar("cobro").length >= 1, "buscar sigue contestando aunque no avise");
});
test("fechas: por defecto avisa el cobro (también con datos guardados antes de que existiera el interruptor)", () => {
  const {SB} = setup(); assert.equal(SB.datos("fechas").ac, true); delete SB.datos("fechas").ac; assert.equal(SB.mods.fechas.hoy(f(2026, 11, 18)).length, 1);
});
test("fechas: los avisos tienen la forma que entiende el service worker (f, t, c; av/hoy/k opcionales)", () => {
  const {SB} = setup(); SB.datos("fechas").e.push({id: "a", t: "Turno", f: "2026-11-25", a: false, c: 1});
  SB.mods.fechas.avisos(f(2026, 11, 17)).forEach(e => { assert.match(e.f, /^\d{4}-\d{2}-\d{2}$/); assert.equal(typeof e.t, "string"); assert.equal(typeof e.c, "string"); if (e.av) assert.ok(Array.isArray(e.av)); });
});
test("historial en Ajustes: las últimas 3 a la vista y el resto adentro de «ver todo»", () => {
  const {SB} = abrir(), H = [["1.5.0", "e"], ["1.4.0", "d"], ["1.3.0", "c"], ["1.2.0", "b"], ["1.1.0", "a"]], html = SB.historialHtml(H);
  assert.ok(html.indexOf("<details") > html.indexOf("1.3.0")); assert.ok(html.indexOf("<details") < html.indexOf("1.2.0")); assert.match(html, /Ver las 2 versiones anteriores/);
  assert.equal((html.match(/<b>/g) || []).length, 5); assert.ok(!SB.historialHtml(H.slice(0, 3)).includes("<details")); assert.equal(SB.historialHtml(undefined), "");
});
test("historial en Ajustes: el texto de las novedades no puede meter HTML", () => { const {SB} = abrir(); assert.ok(!SB.historialHtml([["1.0.0", "<img src=x onerror=alert(1)>"]]).includes("<img")); });
test("historial: con el historial real de la app se ven 3 versiones y el resto va adentro", () => {
  const {SB, ctx} = abrir(), n = ctx.APP_HISTORIAL.length, html = SB.historialHtml(ctx.APP_HISTORIAL); assert.ok(n > 10); assert.equal((html.match(/<p><b>/g) || []).length, n); assert.match(html, new RegExp("Ver las " + (n - 3) + " versiones anteriores"));
});
