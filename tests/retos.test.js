const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, J} = require("./helpers");
const P = () => { const p = abrir(); p.SB.aviso = () => {}; p.SB.pintar = () => {}; const SB = p.SB, R = SB.mods.retos, U = R.util, {ymd, sumar} = SB.u; return {SB, R, U, ymd, sumar, D: () => SB.datos("retos")}; };
const MED = {e: 4, a: 5, q: [2, 3, 2, 3, 2], mov: 10, est: 15};
/* Un reto que empezó hace `n` días (el día de hoy es el n+1). */
const reto = (p, n, o) => { const r = p.U.crear(Object.assign({ini: p.sumar(p.ymd(), -n), base: MED}, o)); return r; };
const hacer = (p, r, f, pilares) => pilares.forEach(k => { r.d[f] = r.d[f] || {c: {}}; r.d[f].c[k] = "f"; });

test("retos: se registra sin fallos, está en el grupo Salud y arranca vacío", () => {
  const p = P(); assert.deepEqual(J(p.SB.fallos), {}); assert.ok(p.SB.mods.retos); assert.equal(p.SB.mods.retos.grupo, "salud"); assert.deepEqual(J(p.D()), {r: []}); assert.equal(p.U.activo(), undefined);
});

test("crear: valores por defecto según la duración, medidas acotadas y un solo reto activo", () => {
  const p = P(), r = p.U.crear({base: {e: 99, a: 0, q: [9, 0, "x"], mov: -5, est: 5000}, tema: "  JavaScript  "});
  assert.equal(r.dur, 30); assert.equal(r.tol, 3); assert.deepEqual(J(r.fz), [1, 3, 5]); assert.deepEqual(J(r.pes), []); assert.equal(r.tema, "JavaScript"); assert.equal(r.est, "a"); assert.equal(r.ini, p.ymd());
  assert.deepEqual(J(r.base), {e: 10, a: 1, q: [5, 1, 3, 3, 3], mov: 0, est: 600}); assert.equal(p.U.auto(r.base), 15);
  assert.equal(p.U.crear({}), null, "no se puede empezar otro mientras hay uno activo");
  const q = P(), c = q.U.crear({dur: 15, fz: [2, 2, 9], pes: ["6"], tol: 99}); assert.equal(c.dur, 15); assert.equal(c.tol, 5); assert.deepEqual(J(c.fz), [2]); assert.deepEqual(J(c.pes), [6]);
  assert.equal(P().U.crear({dur: 15}).tol, 1);
});

test("tareas: fuerza o caminata, progresión por semana y solo la versión mínima en días pesados", () => {
  const p = P(), r = p.U.nuevo({ini: "2026-11-02", fz: [1], pes: [3], tema: "Python"});   // 2026-11-02 es lunes
  const lun = p.U.tareas(r, "2026-11-02"), mar = p.U.tareas(r, "2026-11-03"), mie = p.U.tareas(r, "2026-11-04"), l4 = p.U.tareas(r, "2026-11-23");
  assert.equal(lun.fuerza, true); assert.match(lun.t.c.f, /^Fuerza/); assert.match(lun.t.c.f, /2 series/); assert.equal(mar.fuerza, false); assert.match(mar.t.c.f, /Caminar 20 minutos/);
  assert.equal(mie.pesado, true); assert.equal(mie.fuerza, false); assert.match(mie.t.c.m, /10/); assert.match(lun.t.s.f, /20 minutos de Python/); assert.match(lun.t.s.m, /10 minutos de Python/);
  assert.equal(l4.sem, "Integrar"); assert.match(p.U.tareas(r, "2026-11-09").t.c.f, /3 series/); assert.match(p.U.tareas(r, "2026-11-11").t.c.f, /Caminar 25 minutos/);
  assert.equal(p.U.semana(r, "2026-11-02"), 0); assert.equal(p.U.semana(r, "2026-11-09"), 1); assert.equal(p.U.semana(r, "2026-12-01"), 3, "la semana 4 llega hasta el final");
  assert.match(p.U.tareas(p.U.nuevo({}), ymd0()).t.s.f, /estudio o lectura/);
});
const ymd0 = () => new Date().toISOString().slice(0, 10);

test("marcar: completo o mínimo, 3 de 4 pilares logran el día, se desmarca y rechaza lo inválido", () => {
  const p = P(), r = reto(p, 2), hoy = p.ymd(), ayer = p.sumar(hoy, -1);
  assert.equal(p.U.marcar(r, hoy, "c", "f"), true); assert.equal(p.U.marcar(r, hoy, "a", "m"), true); assert.equal(p.U.logrado(r, hoy), false); assert.equal(p.U.hechos(r, hoy), 2);
  p.U.marcar(r, hoy, "s", "m"); assert.equal(p.U.logrado(r, hoy), true, "una versión mínima también cuenta"); assert.equal(p.U.completo(r, hoy), false);
  p.U.marcar(r, hoy, "s", "m"); assert.equal(p.U.logrado(r, hoy), false, "tocar de nuevo desmarca");
  assert.equal(p.U.marcar(r, p.sumar(hoy, 1), "c", "f"), false, "no se marca el futuro"); assert.equal(p.U.marcar(r, p.sumar(r.ini, -1), "c", "f"), false, "ni antes de empezar");
  assert.equal(p.U.marcar(r, ayer, "x", "f"), false); assert.equal(p.U.marcar(r, ayer, "c", "z"), false); assert.equal(p.U.marcar(r, ayer, "c", "f"), true, "se puede completar un día pasado");
  ["a", "u", "s"].forEach(k => p.U.marcar(r, ayer, k, "f")); assert.equal(p.U.completo(r, ayer), true);
  const q = P(), s = reto(q, 0); q.U.marcar(s, q.ymd(), "c", "f"); q.U.marcar(s, q.ymd(), "c", "f"); assert.deepEqual(J(s.d), {}, "un día sin nada no deja rastro");
});

test("guardarDia: energía, ánimo y textos acotados; lo vacío se borra", () => {
  const p = P(), r = reto(p, 0), f = p.ymd();
  assert.equal(p.U.guardarDia(r, f, {e: "7", a: "99", g: ["a", " b ", ""], p: "Caminar", b: "  ", x: "z".repeat(900)}), true);
  const d = r.d[f]; assert.equal(d.e, 7); assert.equal(d.a, 10); assert.deepEqual(J(d.g), ["a", "b", ""]); assert.equal(d.p, "Caminar"); assert.equal("b" in d, false); assert.equal(d.x.length, 500);
  p.U.guardarDia(r, f, {e: "", a: "", g: ["", "", ""], p: "", b: "", x: ""}); assert.equal(f in r.d, false, "sin pilares ni texto, el día desaparece");
  assert.equal(p.U.guardarDia(r, p.sumar(f, 1), {e: 5}), false);
});

test("faltas, racha, mejor racha y faltas permitidas", () => {
  const p = P(), r = reto(p, 9, {tol: 1}), d = i => p.sumar(r.ini, i);   // día 10 es hoy
  [0, 1, 2, 3].forEach(i => hacer(p, r, d(i), ["c", "a", "u"])); [5, 6, 7, 8].forEach(i => hacer(p, r, d(i), ["a", "u", "s"]));
  assert.equal(p.U.faltas(r), 1, "solo el día 5 faltó; hoy no cuenta mientras no termina"); assert.equal(p.U.racha(r), 4); assert.equal(p.U.mejor(r), 4); assert.equal(p.U.fuera(r), false);
  hacer(p, r, d(9), ["c", "a", "u"]); assert.equal(p.U.racha(r), 5, "hoy logrado suma a la racha"); assert.equal(p.U.logrados(r), 9);
  delete r.d[d(1)]; assert.equal(p.U.faltas(r), 2); assert.equal(p.U.fuera(r), true); assert.equal(p.U.mejor(r), 5, "ahora hay 4 días seguidos desde el 5 al 9 (hoy incluido) y uno suelto");
});

test("etapa, chequeo semanal pendiente y cierre con balance", () => {
  const p = P(), r = reto(p, 7, {dur: 15, tol: 2}), d = i => p.sumar(r.ini, i);
  assert.equal(p.U.etapa(r), "curso"); assert.equal(p.U.semPend(r), 1, "pasó la primera semana"); assert.equal(p.U.chequeo(r, 1, {ok: "caminar", aj: "dormir", r: "x"}), true); assert.equal(p.U.semPend(r), 0); assert.equal(r.sem[1].ok, "caminar"); assert.equal(p.U.chequeo(r, 3, {}), false, "no hay semana 3 en 15 días");
  const q = P(), s = reto(q, 15, {dur: 15, tol: 2}), e = i => q.sumar(s.ini, i); assert.equal(q.U.etapa(s), "cierre");
  for (let i = 0; i < 15; i++) hacer(q, s, e(i), i % 5 === 4 ? ["c"] : ["c", "a", "u", "s"]);
  assert.equal(q.U.cerrar(s, {e: 8, a: 7, q: [4, 4, 3, 4, 4], mov: 40, est: 30, cost: "Madrugar", ayud: "Avisos", cons: "Caminar"}), true, "el cierre funciona en la etapa de cierre");
  assert.equal(s.est, "f"); assert.equal(s.cierre, q.ymd()); const b = q.U.balance(s);
  assert.equal(b.dias, 15); assert.equal(b.logrados, 12); assert.equal(b.pct, 80); assert.equal(b.completos, 12); assert.equal(b.faltas, 3); assert.equal(b.pilar.c, 15); assert.equal(b.pilar.s, 12);
  assert.equal(s.fin.e, 8); assert.equal(q.U.auto(s.fin), 19); assert.equal(q.U.etapa(s), "fin"); assert.equal(q.U.cerrar(s, {}), false, "no se cierra dos veces");
});

test("cerrar no anda antes de terminar; abandonar deja el reto en el historial", () => {
  const p = P(), r = reto(p, 3); assert.equal(p.U.cerrar(r, {}), false); assert.equal(r.est, "a");
  assert.equal(p.U.abandonar(r), true); assert.equal(r.est, "x"); assert.equal(p.U.activo(), undefined); assert.equal(p.U.abandonar(r), false); assert.ok(p.U.crear({}), "después se puede empezar otro");
});

test("reiniciar: cierra el actual como abandonado y empieza otro con las mismas reglas desde hoy", () => {
  const p = P(), r = reto(p, 6, {dur: 15, tema: "Redes", fz: [2, 4], pes: [6], tol: 0}), n = p.U.reiniciar(r);
  assert.equal(r.est, "x"); assert.equal(n.est, "a"); assert.equal(n.ini, p.ymd()); assert.equal(n.dur, 15); assert.equal(n.tema, "Redes"); assert.deepEqual(J(n.fz), [2, 4]); assert.deepEqual(J(n.pes), [6]); assert.equal(n.tol, 0); assert.deepEqual(J(n.base), J(r.base)); assert.equal(n.reinicio, r.id); assert.deepEqual(J(n.d), {});
});

test("convertir en hábitos: crea los de siempre una sola vez y no pisa los que ya tenés", () => {
  const p = P(), H = p.SB.datos("habitos"); H.h.push({id: "x", n: "Caminar 30 minutos", d: [1], h: {}});
  const r = reto(p, 15, {dur: 15, tema: "SQL", pes: [0]}); for (let i = 0; i < 15; i++) hacer(p, r, p.sumar(r.ini, i), ["c", "a", "u", "s"]); assert.equal(p.U.convertir(r), 0, "solo se convierte un reto terminado");
  p.U.cerrar(r, {}); assert.equal(p.U.convertir(r), 3, "Caminar ya existía"); const nombres = H.h.map(h => h.n); assert.ok(nombres.includes("Entrenar fuerza")); assert.ok(nombres.includes("Estudiar SQL (30 min)")); assert.ok(nombres.includes("Anotar 3 cosas buenas del día"));
  const fz = H.h.find(h => h.n === "Entrenar fuerza"); assert.equal(fz.v, 3); assert.deepEqual(J(fz.d), []); assert.deepEqual(J(H.h.find(h => h.n.startsWith("Estudiar")).d), [1, 2, 3, 4, 5, 6], "sin el día pesado"); assert.equal(r.conv, 1); assert.equal(p.U.convertir(r), 0);
});

test("hoy, avisos, búsqueda y resumen semanal", () => {
  const p = P(), R = p.R, f = p.ymd(); assert.deepEqual(J(R.hoy()), []); assert.deepEqual(J(R.avisos()), []); assert.match(R.semana()[0], /No tenés un reto/);
  const r = reto(p, 4, {tema: "Linux"}); let hs = R.hoy(); assert.equal(hs.length, 4, "un ítem por pilar"); assert.match(hs[0].t, /día 5 de 30 · Cuerpo/); assert.equal(hs[0].hecho, false); assert.equal(hs[0].ir, "#/retos"); assert.equal(typeof hs[0].tocar, "function"); assert.equal(R.avisos().length, 1); assert.equal(R.avisos()[0].solo, true); assert.equal(R.avisos()[0].bg, true);
  hs[0].tocar(); hs[1].tocar(); hs[2].tocar(); assert.equal(r.d[f].c.c, "f"); hs = R.hoy(); assert.deepEqual(J(hs.map(x => x.hecho)), [true, true, true, false]); assert.deepEqual(J(R.avisos()), [], "con el día logrado no avisa");
  hs[0].tocar(); assert.equal(r.d[f].c.c, undefined, "tocar de nuevo desmarca"); p.U.marcar(r, f, "c", "m"); R.hoy()[0].tocar(); assert.equal(r.d[f].c.c, undefined, "un pilar en versión mínima también se desmarca con un toque");
  assert.equal(R.buscar("linux").length, 1); assert.match(R.semana()[0], /día 5 de 30/);
});

/* ---------- pantalla ---------- */
const montar = p => { const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; p.SB.pintar = () => p.R.pantalla(el); p.R.pantalla(el); return el; };
const clic = (el, dataset, extra) => el.onclick({target: {closest: () => Object.assign({dataset}, extra || {closest: () => null})}});
const envio = (el, f, campos, extra) => el.onsubmit({preventDefault() {}, target: {closest: () => Object.assign({dataset: Object.assign({f}, extra || {}), elements: Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, {value: v}]))})}});

test("pantalla: sin reto muestra la explicación, el punto de partida y empieza el reto con lo elegido", () => {
  const p = P(), el = montar(p), h = el.innerHTML; assert.match(h, /Reto de 15 o 30 días/); assert.match(h, /Tu punto de partida/); assert.match(h, /no se cambian/); assert.match(h, /Empezar hoy/);
  clic(el, {a: "bor-fz", d: "2"}, {closest: () => null}); clic(el, {a: "bor-pes", d: "6"}); assert.deepEqual(J(p.U.estado().bor.fz), [1, 3, 5, 2]); assert.deepEqual(J(p.U.estado().bor.pes), [6]);
  clic(el, {a: "bor-fz", d: "3"}); assert.deepEqual(J(p.U.estado().bor.fz), [1, 5, 2], "tocar de nuevo lo saca");
  envio(el, "reto-nuevo", {dur: "15", tema: "Algoritmos", tol: "2", e: "6", a: "7", q1: "3", q2: "4", q3: "3", q4: "4", q5: "5", mov: "20", est: "30"});
  const r = p.U.activo(); assert.ok(r); assert.equal(r.dur, 15); assert.equal(r.tema, "Algoritmos"); assert.equal(r.tol, 2); assert.deepEqual(J(r.fz), [1, 5, 2]); assert.deepEqual(J(r.pes), [6]); assert.deepEqual(J(r.base), {e: 6, a: 7, q: [3, 4, 3, 4, 5], mov: 20, est: 30});
  assert.match(el.innerHTML, /Día 1 de 15/); assert.equal(p.U.estado().bor, null);
});

test("pantalla: día de reto con los 4 pilares, marcar, registro del día y navegación entre días", () => {
  const p = P(), r = reto(p, 2, {tema: "Git"}), el = montar(p), f = p.ymd();
  assert.match(el.innerHTML, /Día 3 de 30/); ["Cuerpo", "Ánimo", "Autoestima", "Saber"].forEach(x => assert.ok(el.innerHTML.includes(x), x)); assert.match(el.innerHTML, /Hoy: 0 de 4 pilares/); assert.match(el.innerHTML, /minutos de Git/);
  clic(el, {a: "marca", p: "c", v: "f"}); clic(el, {a: "marca", p: "a", v: "m"}); clic(el, {a: "marca", p: "s", v: "f"}); assert.match(el.innerHTML, /Hoy: 3 de 4 pilares \(día logrado\)/); assert.deepEqual(J(r.d[f].c), {c: "f", a: "m", s: "f"});
  envio(el, "reto-dia", {e: "6", a: "8", g1: "Dormí bien", g2: "", g3: "", p: "Estudiar Git", b: "Cumplí", x: ""}); assert.equal(r.d[f].e, 6); assert.deepEqual(J(r.d[f].g), ["Dormí bien", "", ""]); assert.match(el.innerHTML, /value="Dormí bien"/);
  clic(el, {a: "dia-ant"}); assert.equal(p.U.estado().ver, p.sumar(f, -1)); assert.match(el.innerHTML, /Día 2 de 30/); clic(el, {a: "marca", p: "u", v: "f"}); assert.equal(r.d[p.sumar(f, -1)].c.u, "f", "se marca el día que se está mirando");
  clic(el, {a: "dia-sig"}); assert.equal(p.U.estado().ver, ""); assert.match(el.innerHTML, /Día 3 de 30/);
  clic(el, {a: "dia-ant"}); clic(el, {a: "dia-ant"}); clic(el, {a: "dia-ant"}); assert.equal(p.U.estado().ver, r.ini, "no se puede ir antes del día 1");
});

test("pantalla: en un día de turno pesado se pide solo la versión mínima", () => {
  const p = P(), hoyDow = new Date().getDay(), r = reto(p, 0, {pes: [hoyDow], fz: [hoyDow]}), el = montar(p);
  assert.match(el.innerHTML, /Día de turno pesado: alcanza con esto/); assert.ok(!/Hice la versión mínima/.test(el.innerHTML)); clic(el, {a: "marca", p: "c", v: "m"}); assert.equal(r.d[p.ymd()].c.c, "m");
});

test("pantalla: superar las faltas permitidas ofrece seguir igual o reiniciar", () => {
  const p = P(), r = reto(p, 6, {tol: 0}), el = montar(p); assert.match(el.innerHTML, /Superaste las faltas permitidas/); clic(el, {a: "seguir"}); assert.ok(!/Superaste las faltas permitidas/.test(el.innerHTML)); assert.equal(r.seg, 1);
  const q = P(), s = reto(q, 6, {tol: 0}), el2 = montar(q); clic(el2, {a: "reiniciar"}); assert.equal(s.est, "x"); assert.match(el2.innerHTML, /Día 1 de 30/); assert.match(el2.innerHTML, /Retos anteriores/);
});

test("pantalla: chequeo semanal, cierre, balance y convertir en hábitos", () => {
  const p = P(), r = reto(p, 8, {dur: 15}), el = montar(p); assert.match(el.innerHTML, /Chequeo de la semana 1/);
  envio(el, "reto-sem", {ok: "Caminar", aj: "Dormir", r: "El martes"}, {w: "1"}); assert.equal(r.sem[1].r, "El martes"); assert.ok(!/Chequeo de la semana/.test(el.innerHTML));
  const q = P(), s = reto(q, 15, {dur: 15}); for (let i = 0; i < 15; i++) hacer(q, s, q.sumar(s.ini, i), ["c", "a", "u", "s"]); const e2 = montar(q);
  assert.match(e2.innerHTML, /Terminaste los 15 días/); assert.match(e2.innerHTML, /15 de 15/);
  envio(e2, "reto-cierre", {e: "9", a: "9", q1: "5", q2: "5", q3: "4", q4: "5", q5: "5", mov: "45", est: "40", cost: "Los lunes", ayud: "Los avisos", cons: "Caminar"}); assert.equal(s.est, "f");
  assert.match(e2.innerHTML, /Balance:/); assert.match(e2.innerHTML, /15 de 15<\/b> días logrados \(100 %\)/); assert.match(e2.innerHTML, /Energía: 4 → 9 \(\+5\)/); assert.match(e2.innerHTML, /Convertir en hábitos/); assert.match(e2.innerHTML, /profesional/); assert.match(e2.innerHTML, /Los lunes/);
  clic(e2, {a: "convertir", id: s.id}); assert.equal(s.conv, 1); assert.ok(q.SB.datos("habitos").h.length >= 3); assert.match(e2.innerHTML, /Ya se convirtió en hábitos/);
  clic(e2, {a: "bal-volver"}); assert.match(e2.innerHTML, /Reto de 15 o 30 días/); assert.match(e2.innerHTML, /Retos anteriores/); clic(e2, {a: "ver-bal", id: s.id}); assert.match(e2.innerHTML, /Balance:/);
});

test("pantalla: abandonar pide confirmación y muestra el balance; el texto del usuario se escapa", () => {
  const p = P(), r = reto(p, 1, {tema: '<img src=x onerror=alert(1)>'}), el = montar(p); assert.ok(!el.innerHTML.includes("<img src=x"), "el tema se escapa");
  p.U.guardarDia(r, p.ymd(), {p: '"><script>x</script>'}); const el2 = montar(p); assert.ok(!el2.innerHTML.includes("<script>x"), "la promesa se escapa");
  clic(el2, {a: "abandonar"}); assert.equal(r.est, "x"); assert.match(el2.innerHTML, /abandonado/);
});

test("sin restos de IA ni de otros servicios en el módulo, y sin lookbehind", () => {
  const c = require("fs").readFileSync(require("path").join(__dirname, "..", "modulos", "retos.js"), "utf8"); assert.ok(!/SB\.ia\b|Ollama|fetch\(|localStorage/.test(c)); assert.ok(!/\(\?<[=!]/.test(c));
});

/* ---------- 1.46.0: Saber con lectura, detección desde otros módulos, gráficos ---------- */
test("Saber: estudio, lectura (con el libro de Lectura) o cualquiera de los dos", () => {
  const p = P(); p.SB.datos("lectura").l.push({id: "b1", t: "El Principito", st: "l"}, {id: "b2", t: "Ya leído", st: "t"});
  const f = "2026-11-02", e = p.U.nuevo({sab: "e", tema: "Redes"}), l = p.U.nuevo({sab: "l", lib: "b1"}), l2 = p.U.nuevo({sab: "l", lib: "b1", tema: "Novela"}), m = p.U.nuevo({}), raro = p.U.nuevo({sab: "zzz", lib: "b1"});
  assert.match(p.U.tareas(e, f).t.s.f, /^20 minutos de Redes\.$/); assert.match(p.U.tareas(p.U.nuevo({sab: "e"}), f).t.s.f, /de estudio\./); assert.equal(e.lib, "", "con estudio no se guarda libro");
  assert.equal(p.U.tareas(l, f).t.s.f, "20 minutos de lectura de «El Principito»."); assert.equal(p.U.tareas(l, f).t.s.m, "10 minutos de lectura de «El Principito».");
  assert.equal(p.U.tareas(l2, f).t.s.f, "20 minutos de lectura de «El Principito» (Novela)."); assert.equal(p.U.tareas(p.U.nuevo({sab: "l"}), f).t.s.f, "20 minutos de lectura.");
  assert.equal(p.U.tareas(m, f).t.s.f, "20 minutos de estudio o lectura."); assert.equal(raro.sab, "m");
  assert.equal(p.U.tareas(p.U.nuevo({sab: "l", lib: "no-existe"}), f).t.s.f, "20 minutos de lectura.", "un libro que ya no está no rompe nada");
});

test("detección: sugiere pilares según Entrenamiento, Diario, Estudio y Lectura, y no pisa lo ya marcado", () => {
  const p = P(), r = reto(p, 1), f = p.ymd(), ayer = p.sumar(f, -1);
  assert.deepEqual(J(p.U.detectado(r, f)), {}, "sin datos no sugiere nada");
  p.SB.datos("entrenamiento").ses.push({id: "s1", n: "Torso A", f, fin: 123, ej: []}, {id: "s2", n: "En curso", f: ayer, fin: 0, ej: []});
  p.SB.datos("diario").e[f] = {x: "", a: 0, g: "Salí a caminar"}; p.SB.datos("diario").e[ayer] = {x: "texto", a: 3, g: ""};
  p.SB.datos("estudio").s.push({id: "e1", m: "m", f, min: 15, c: 1}, {id: "e2", m: "m", f, min: 12, c: 2});
  let d = p.U.detectado(r, f); assert.equal(d.c.v, "f"); assert.match(d.c.t, /Entrenamiento/); assert.equal(d.a.v, "m"); assert.match(d.a.t, /Diario/); assert.equal(d.s.v, "f", "27 minutos alcanzan para la versión completa de 20"); assert.match(d.s.t, /27 minutos/); assert.equal(d.u, undefined);
  const a = p.U.detectado(r, ayer); assert.equal(a.c, undefined, "una sesión sin terminar no cuenta"); assert.equal(a.a, undefined, "sin «algo bueno» el Diario no alcanza");
  p.SB.datos("estudio").s.length = 0; p.SB.datos("estudio").s.push({id: "e3", m: "m", f, min: 11, c: 3}); assert.equal(p.U.detectado(r, f).s.v, "m"); p.SB.datos("estudio").s[0].min = 5; assert.equal(p.U.detectado(r, f).s, undefined, "5 minutos no alcanzan");
  p.SB.datos("lectura").h.push({id: "h1", l: "b1", pg: 30, f, c: 1}); assert.equal(p.U.detectado(r, f).s.v, "m"); assert.match(p.U.detectado(r, f).s.t, /Lectura/);
  const e = reto(P(), 0, {sab: "e"}); e.d = {}; const q = P(); q.SB.datos("lectura").h.push({id: "h", l: "b", pg: 1, f: q.ymd(), c: 1}); const re = reto(q, 0, {sab: "e"}); assert.equal(q.U.detectado(re, q.ymd()).s, undefined, "con «solo estudio» la lectura no cuenta");
  const q2 = P(); q2.SB.datos("estudio").s.push({id: "e", m: "m", f: q2.ymd(), min: 40, c: 1}); const rl = reto(q2, 0, {sab: "l"}); assert.equal(q2.U.detectado(rl, q2.ymd()).s, undefined, "con «solo lectura» el estudio no cuenta");
  const q3 = P(); q3.SB.datos("lectura").h.push({id: "h", l: "otro", pg: 1, f: q3.ymd(), c: 1}); const rb = reto(q3, 0, {sab: "l", lib: "mio"}); assert.equal(q3.U.detectado(rb, q3.ymd()).s, undefined, "avance de otro libro no cuenta si elegiste uno");
  p.U.marcar(r, f, "c", "m"); assert.equal(p.U.detectado(r, f).c, undefined, "lo ya marcado no se sugiere");
});

test("pantalla: la sugerencia aparece como botón, no marca sola y al tocarla marca el pilar", () => {
  const p = P(), r = reto(p, 0), f = p.ymd(); p.SB.datos("entrenamiento").ses.push({id: "s1", n: "Piernas", f, fin: 5, ej: []});
  const el = montar(p); assert.match(el.innerHTML, /Detectado: terminaste una sesión en Entrenamiento\. Tocá para marcarlo/); assert.equal(p.U.hechos(r, f), 0, "no se marcó solo");
  clic(el, {a: "marca", p: "c", v: "f"}); assert.equal(r.d[f].c.c, "f"); assert.ok(!/Detectado: terminaste una sesión/.test(el.innerHTML));
});

test("pantalla: el formulario permite elegir Saber y el libro, y el borrador no se pierde al tocar otros botones", () => {
  const p = P(); p.SB.datos("lectura").l.push({id: "b1", t: "Cien años de soledad", st: "l"}, {id: "b2", t: "Terminado", st: "t"}); const el = montar(p);
  assert.match(el.innerHTML, /Qué va en Saber/); assert.match(el.innerHTML, /Cien años de soledad/); assert.ok(!/Terminado<\/option>/.test(el.innerHTML), "solo los libros que estás leyendo");
  const form = {elements: {tema: {value: "Novelas"}, sab: {value: "l"}, lib: {value: "b1"}, tol: {value: "2"}, e: {value: "7"}, a: {value: "6"}, q1: {value: "4"}, q2: {value: "4"}, q3: {value: "4"}, q4: {value: "4"}, q5: {value: "4"}, mov: {value: "15"}, est: {value: "0"}}};
  clic(el, {a: "bor-fz", d: "2"}, {closest: () => form}); const b = p.U.estado().bor; assert.equal(b.tema, "Novelas"); assert.equal(b.sab, "l"); assert.equal(b.lib, "b1"); assert.equal(b.tol, 2); assert.equal(b.m.e, 7);
  assert.match(el.innerHTML, /value="Novelas"/); assert.match(el.innerHTML, /<option value="l" selected>Lectura/);
  envio(el, "reto-nuevo", {dur: "30", tema: "Novelas", sab: "l", lib: "b1", tol: "2", e: "7", a: "6", q1: "4", q2: "4", q3: "4", q4: "4", q5: "4", mov: "15", est: "0"});
  const r = p.U.activo(); assert.equal(r.sab, "l"); assert.equal(r.lib, "b1"); assert.match(el.innerHTML, /minutos de lectura de «Cien años de soledad» \(Novelas\)/);
  const n = p.U.reiniciar(r); assert.equal(n.sab, "l"); assert.equal(n.lib, "b1");
});

test("balance: gráficos de energía y ánimo día a día y lo que terminaste cada semana", () => {
  const p = P(), r = reto(p, 15, {dur: 15}); for (let i = 0; i < 15; i++) { const f = p.sumar(r.ini, i); hacer(p, r, f, ["c", "a", "u", "s"]); if (i % 2 === 0) { r.d[f].e = 3 + (i % 7); r.d[f].a = 5; } }
  r.sem = {1: {ok: "", aj: "", r: "", mp: "Resumen de redes"}, 2: {ok: "x", aj: "", r: "", mp: ""}}; p.U.cerrar(r, {}); const el = montar(p); clic(el, {a: "ver-bal", id: r.id});
  assert.match(el.innerHTML, /Energía día a día/); assert.match(el.innerHTML, /Ánimo día a día/); assert.equal((el.innerHTML.match(/<i title=/g) || []).length, 30, "una barra por día en cada gráfico"); assert.match(el.innerHTML, /Terminé en la semana 1:<\/small> Resumen de redes/); assert.ok(!/Terminé en la semana 2/.test(el.innerHTML));
  const q = P(), s = reto(q, 15, {dur: 15}); hacer(q, s, s.ini, ["c", "a", "u"]); q.U.cerrar(s, {}); const e2 = montar(q); clic(e2, {a: "ver-bal", id: s.id}); assert.match(e2.innerHTML, /Balance:/); assert.ok(!/día a día/.test(e2.innerHTML), "con menos de 3 datos no se dibuja nada");
});

test("chequeo semanal: guarda también lo que terminaste", () => {
  const p = P(), r = reto(p, 8, {dur: 15}), el = montar(p); assert.match(el.innerHTML, /Algo chico que terminaste/);
  envio(el, "reto-sem", {ok: "a", aj: "b", r: "c", mp: "  Un ejercicio de SQL  "}, {w: "1"}); assert.equal(r.sem[1].mp, "Un ejercicio de SQL");
});

test("1.47.0: Hoy marca pilares, avisa del chequeo semanal pendiente y del cierre", () => {
  const p = P(), R = p.R, f = p.ymd();
  const r = reto(p, 7, {}); let hs = R.hoy(); assert.equal(hs.length, 5); assert.match(hs[0].t, /chequeo de la semana 1/); assert.equal(hs[0].tocar, undefined); assert.equal(hs[0].u, undefined);
  assert.ok(R.semana().some(x => /chequeo de la semana 1/.test(x)));
  p.U.chequeo(r, 1, {ok: "a"}); assert.equal(R.hoy().length, 4); assert.equal(R.semana().length, 1);
  const q = P(), c = reto(q, 30, {}); [1, 2, 3, 4].forEach(w => q.U.chequeo(c, w, {ok: "x"})); assert.equal(q.U.etapa(c), "cierre");
  const h2 = q.R.hoy(); assert.equal(h2.length, 1); assert.match(h2[0].t, /cerrá tus 30 días/); assert.equal(h2[0].u, 1); assert.equal(h2[0].hecho, false);
  const a2 = q.R.avisos(); assert.equal(a2.length, 1); assert.match(a2[0].c, /cierre/); assert.equal(a2[0].solo, true); assert.ok(q.R.semana().some(x => /falta el cierre/.test(x)));
  q.U.cerrar(c, {}); assert.deepEqual(J(q.R.hoy()), []); assert.deepEqual(J(q.R.avisos()), []);
});

test("1.47.0: Cuerpo sugiere un hábito de caminar marcado ese día", () => {
  const p = P(), f = p.ymd(), r = reto(p, 0, {pes: []}), H = p.SB.datos("habitos");
  H.h.push({id: "h1", n: "Leer", d: [0, 1, 2, 3, 4, 5, 6], h: {[f]: 1}}); assert.equal(p.U.detectado(r, f).c, undefined, "un hábito que no es de caminar no cuenta");
  H.h.push({id: "h2", n: "Caminar 30 minutos", d: [0, 1, 2, 3, 4, 5, 6], h: {}}); assert.equal(p.U.detectado(r, f).c, undefined, "sin marcar ese día no cuenta");
  H.h[1].h[f] = 1; let d = p.U.detectado(r, f); assert.equal(d.c.v, "f"); assert.match(d.c.t, /Caminar 30 minutos/); assert.match(d.c.t, /Hábitos/);
  p.U.marcar(r, f, "c", "f"); assert.equal(p.U.detectado(r, f).c, undefined, "lo ya marcado no se sugiere");
  const q = P(), rq = reto(q, 0, {pes: [0, 1, 2, 3, 4, 5, 6]}); q.SB.datos("habitos").h.push({id: "h", n: "Caminata diaria", d: [], h: {[q.ymd()]: 1}}); assert.equal(q.U.detectado(rq, q.ymd()).c.v, "m", "en un día de turno pesado sugiere la versión mínima");
  const e = P(), re = reto(e, 0, {}); e.SB.datos("habitos").h.push({id: "h", n: "Caminar", d: [], h: {[e.ymd()]: 1}}); e.SB.datos("entrenamiento").ses.push({id: "s", f: e.ymd(), fin: 1}); assert.match(e.U.detectado(re, e.ymd()).c.t, /Entrenamiento/, "Entrenamiento tiene prioridad");
});

test("1.48.0: pilares a elección, con un pilar propio y mínimo de dos", () => {
  const p = P(), r = p.U.crear({pil: ["c", "o"], on: "  Dormir bien ", of: "Acostarme antes de las 23", om: "", ini: p.ymd(), base: MED}), f = p.ymd();
  assert.deepEqual(J(r.pil), ["c", "o"]); assert.equal(r.on, "Dormir bien"); assert.equal(r.om, "Acostarme antes de las 23", "sin versión mínima usa la completa");
  assert.deepEqual(J(p.U.pils(r).map(x => x[1])), ["Cuerpo", "Dormir bien"]); assert.equal(p.U.nec(r), 2);
  assert.equal(p.U.tareas(r, f).t.o.f, "Acostarme antes de las 23");
  p.U.marcar(r, f, "c", "f"); assert.equal(p.U.logrado(r, f), false, "con 2 pilares hacen falta los dos"); assert.equal(p.U.marcar(r, f, "a", "f"), false, "un pilar que no es del reto no se marca");
  p.U.marcar(r, f, "o", "f"); assert.equal(p.U.logrado(r, f), true); assert.equal(p.U.completo(r, f), true); assert.deepEqual(J(p.U.balance(r).pilar), {c: 1, o: 1});
  const hs = p.R.hoy(); assert.equal(hs.length, 2); assert.match(hs[1].t, /Dormir bien/); assert.equal(hs[1].hecho, true);
  [[2, 2], [3, 2], [4, 3], [5, 4]].forEach(([n, v]) => assert.equal(p.U.nec({pil: ["c", "a", "u", "s", "o"].slice(0, n), on: "x"}), v));
  const q = P(); assert.deepEqual(J(q.U.crear({pil: ["c"]}).pil), ["c", "a", "u", "s"], "con menos de 2 vuelve a los cuatro"); const q2 = P(); assert.deepEqual(J(q2.U.crear({pil: ["c", "o"], on: " "}).pil), ["c", "a", "u", "s"], "un pilar propio sin nombre no cuenta");
  const v = P(), viejo = v.U.crear({}); delete viejo.pil; assert.equal(v.U.pils(viejo).length, 4, "un reto viejo sin pil tiene los cuatro"); assert.equal(v.U.nec(viejo), 3);
});

test("1.48.0: sin Saber o sin Cuerpo no se detecta ni se arma ese hábito", () => {
  const p = P(), f = p.ymd(), r = reto(p, 0, {pil: ["a", "u"]}); p.SB.datos("estudio").s.push({id: "e", m: "m", f, min: 40, c: 1}); p.SB.datos("entrenamiento").ses.push({id: "s", f, fin: 1}); p.SB.datos("diario").e[f] = {x: "", a: 0, g: "algo"};
  assert.deepEqual(Object.keys(J(p.U.detectado(r, f))), ["a"], "solo detecta pilares del reto");
  r.est = "f"; r.cierre = f; const H = p.SB.datos("habitos"); assert.equal(p.U.convertir(r), 1); assert.deepEqual(J(H.h.map(x => x.n)), ["Anotar 3 cosas buenas del día"]);
  const q = P(), c = reto(q, 0, {pil: ["c", "o"], on: "Programar"}); c.est = "f"; c.cierre = q.ymd(); assert.equal(q.U.convertir(c), 3); assert.ok(q.SB.datos("habitos").h.some(x => x.n === "Programar"));
});

test("1.48.0: cambiar las reglas vale desde hoy y lo anterior queda como estaba", () => {
  const p = P(), r = reto(p, 3, {tema: "Git", fz: [1], pes: [], sab: "m"}), hoy = p.ymd(), ayer = p.sumar(hoy, -1), dow = f => new Date(f + "T12:00:00").getDay();
  assert.equal(p.U.editarReglas(r, {tema: "Git", fz: [1], pes: []}), false, "sin cambios no hace nada");
  assert.equal(p.U.editarReglas(r, {tema: "Docker", pes: [dow(ayer), dow(hoy)], sab: "l", lib: "b1"}), true);
  assert.equal(r.tema, "Docker"); assert.equal(r.sab, "l"); assert.equal(r.lib, "b1"); assert.equal(r.cam, 1); assert.equal(r.ant.length, 1); assert.equal(r.ant[0].hasta, ayer);
  assert.equal(p.U.tareas(r, ayer).pesado, false, "ayer sigue como estaba"); assert.match(p.U.tareas(r, ayer).t.s.f, /Git/); assert.equal(p.U.tareas(r, hoy).pesado, true, "hoy ya cuenta el turno pesado"); assert.match(p.U.tareas(r, hoy).t.s.f, /lectura/);
  p.U.editarReglas(r, {tema: "Redes", sab: "e"}); assert.equal(r.ant.length, 1, "otro cambio el mismo día no duplica el pasado"); assert.equal(r.lib, "", "con solo estudio se saca el libro"); assert.equal(r.cam, 2); assert.equal(p.U.balance(r).cam, 2);
  const q = P(), n = reto(q, 0, {}); q.U.editarReglas(n, {fz: [2]}); assert.equal((n.ant || []).length, 0, "en el primer día no hay pasado que guardar"); assert.deepEqual(J(n.fz), [2]);
  assert.equal(q.U.editarReglas(Object.assign({}, n, {est: "f"}), {fz: [3]}), false, "un reto terminado no se edita"); assert.equal(q.U.editarReglas(n, {fz: [3]}), true); assert.equal(n.tol, 3, "las faltas permitidas no cambian");
});

test("1.48.0: comparar retos y ver el cambio contra el anterior", () => {
  const p = P(); assert.deepEqual(J(p.U.comparar()), []);
  const a = reto(p, 40, {dur: 15}); a.ini = p.sumar(p.ymd(), -40); for (let i = 0; i < 15; i++) { const f = p.sumar(a.ini, i); if (i < 9) hacer(p, a, f, ["c", "a", "u"]); } a.est = "f"; a.cierre = p.sumar(a.ini, 15); a.fin = Object.assign({}, MED, {e: 7, a: 8, q: [4, 4, 4, 4, 4]});
  const b = p.U.nuevo({dur: 15, ini: p.sumar(p.ymd(), -20), base: MED}); b.est = "x"; b.cierre = p.sumar(b.ini, 5); p.D().r.push(b);
  const c = p.D().r.slice(); const t = p.U.comparar(); assert.equal(t.length, 2); assert.equal(t[0].id, a.id, "de más viejo a más nuevo"); assert.equal(t[0].logrados, 9); assert.equal(t[0].dE, 3); assert.equal(t[0].dA, 3); assert.equal(t[0].dQ, 20 - 12); assert.equal(t[1].dE, null, "un reto abandonado no tiene cierre");
  assert.equal(p.U.anterior(b).id, a.id); assert.equal(p.U.anterior(a), undefined);
  const el = montar(p); assert.match(el.innerHTML, /Comparar retos/); assert.match(el.innerHTML, /\(abandonado\)/); assert.match(el.innerHTML, /puntos menos de días logrados/);
  clic(el, {a: "ver-bal", id: b.id}); assert.match(el.innerHTML, /Frente al reto anterior/); assert.match(el.innerHTML, /% → /);
  const q = P(); reto(q, 0, {}); assert.equal(montar(q).innerHTML.includes("Comparar retos"), false, "con menos de dos terminados no se muestra");
});

test("1.48.0: pantalla: elegir pilares al empezar y ajustar las reglas durante el reto", () => {
  const p = P(), el = montar(p); assert.match(el.innerHTML, /3 de los 4 pilares/);
  clic(el, {a: "bor-pil", k: "u"}, {closest: () => null}); clic(el, {a: "bor-pil", k: "s"}); assert.deepEqual(J(p.U.estado().bor.pil), ["c", "a"]); assert.match(el.innerHTML, /2 de los 2 pilares/); assert.equal(el.innerHTML.includes('name="tema"'), false, "sin Saber no se pide el tema");
  clic(el, {a: "bor-pil", k: "a"}); assert.deepEqual(J(p.U.estado().bor.pil), ["c", "a"], "no deja bajar de dos pilares");
  clic(el, {a: "bor-pil", k: "o"}); assert.match(el.innerHTML, /name="on"/); assert.match(el.innerHTML, /2 de los 3 pilares/);
  envio(el, "reto-nuevo", {dur: "30", e: "5", a: "5", q1: "3", q2: "3", q3: "3", q4: "3", q5: "3", mov: "0", est: "0"}); assert.equal(p.U.activo(), undefined, "un pilar propio sin nombre no empieza el reto");
  envio(el, "reto-nuevo", {dur: "30", on: "Programar", of: "30 minutos de código", om: "10 minutos", e: "5", a: "5", q1: "3", q2: "3", q3: "3", q4: "3", q5: "3", mov: "0", est: "0"});
  const r = p.U.activo(); assert.ok(r); assert.deepEqual(J(r.pil), ["c", "a", "o"]); assert.equal(r.on, "Programar"); assert.equal(r.om, "10 minutos"); assert.match(el.innerHTML, /Hoy: 0 de 3 pilares \(hacen falta 2\)/); assert.match(el.innerHTML, /30 minutos de código/);
  assert.match(el.innerHTML, /Ajustar tema y días/); assert.equal(el.innerHTML.includes("Ajustar las reglas"), false);
  clic(el, {a: "reg-editar"}); assert.match(el.innerHTML, /Ajustar las reglas/); assert.equal(el.innerHTML.includes('name="tema"'), false, "sin Saber no hay tema para ajustar");
  clic(el, {a: "reg-pes", d: "6"}); clic(el, {a: "reg-fz", d: "2"}); assert.deepEqual(J(p.U.estado().ed.pes), [6]); assert.deepEqual(J(p.U.estado().ed.fz), [1, 3, 5, 2]);
  clic(el, {a: "reg-cancelar"}); assert.equal(p.U.estado().ed, null); assert.deepEqual(J(r.pes), [], "cancelar no cambia nada");
  clic(el, {a: "reg-editar"}); clic(el, {a: "reg-pes", d: "6"}); envio(el, "reto-reglas", {}); assert.deepEqual(J(r.pes), [6]); assert.equal(r.cam, 1); assert.equal(p.U.estado().ed, null); assert.match(el.innerHTML, /Turno pesado: S/);
});
