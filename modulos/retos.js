/* Módulo Retos (1.45.0; mejoras en 1.46.0, 1.47.0 y 1.48.0). Un reto serio de 15 o 30 días con cuatro pilares: Cuerpo, Ánimo, Autoestima y Saber.
   Un reto: {id, n nombre, dur 15|30, ini AAAA-MM-DD, tema (qué querés aprender), sab qué va en Saber («e» estudio, «l» lectura, «m» cualquiera de los dos), lib libro de Lectura (opcional), fz días de fuerza (0=dom…6=sáb), pes días de turno pesado (solo versión mínima),
   tol faltas permitidas, base {e energía 1-10, a ánimo 1-10, q [5 respuestas 1-5], mov min de movimiento, est min de estudio} (línea de base del día 0),
   est "a" activo | "f" terminado | "x" abandonado, cierre fecha en que se cerró, fin {…mismas medidas al terminar, cost, ayud, cons},
   d {AAAA-MM-DD: {c {c|a|u|s: "f" completo | "m" mínimo}, e, a, g [3 cosas buenas], p promesa, b lo que hice bien, x nota}},
   sem {número de semana: {ok, aj, r, mp algo que terminaste}} chequeo semanal, conv: ya se convirtió en hábitos}.
   Reglas: un día queda «logrado» con 3 de 4 pilares hechos (completos o en versión mínima). Las reglas no se editan una vez empezado el reto.
   Un solo reto activo por vez; los terminados quedan en el historial con su balance.
   Detección (1.46.0): si ese día terminaste una sesión en Entrenamiento, escribiste algo bueno en el Diario, estudiaste en Estudio o anotaste avance en Lectura, el pilar muestra una sugerencia
   para marcarlo con un toque; nunca se marca solo. Desde 1.47.0 Cuerpo también sugiere un hábito de caminar marcado ese día (Hábitos).
   Desde 1.49.0 los minutos practicados en Idiomas suman a los de Estudio para sugerir Saber (salvo que Saber sea solo lectura).
   Desde 1.48.0: pil pilares elegidos (c, a, u, s y «o» = pilar propio con on nombre, of texto completo, om texto mínimo; por defecto los cuatro; mínimo 2). Un día queda logrado con 2 de 3, 3 de 4 o 4 de 5 (con 2 pilares, los dos).
   Las reglas de tema, Saber, fuerza y turno pesado se pueden cambiar durante el reto y valen desde hoy: lo que había hasta ayer queda en ant [{hasta, fz, pes, tema, sab, lib}] y cam cuenta los cambios. Duración, faltas permitidas y pilares no se cambian.
   Hoy (1.47.0): un ítem por pilar que se tilda desde ahí, el aviso del chequeo semanal pendiente y, al terminar los días, un recordatorio de cerrar el reto. */
(function () {
const {esc, norm, ymd, uid, sumar, dias, dmy, eventos} = SB.u, D = () => SB.datos("retos");
const NOMD = ["D", "L", "M", "M", "J", "V", "S"], ORDEN = [1, 2, 3, 4, 5, 6, 0];
const PIL = [["c", "Cuerpo"], ["a", "Ánimo"], ["u", "Autoestima"], ["s", "Saber"]], TODOS = ["c", "a", "u", "s"];
const pils = r => { const k = Array.isArray(r.pil) && r.pil.length ? r.pil : TODOS, base = PIL.filter(p => k.includes(p[0])); return k.includes("o") ? base.concat([["o", r.on || "Pilar propio"]]) : base; };   // pilares de ese reto (los retos viejos no traen pil: son los cuatro)
const necesarios = n => n >= 5 ? 4 : n === 4 ? 3 : n === 3 ? 2 : n;   // cuántos pilares hacen falta para que el día quede logrado
const nec = r => necesarios(pils(r).length);
const dsem = a => Array.isArray(a) ? [...new Set(a.map(Number).filter(x => x >= 0 && x <= 6))] : [];
const reglas = (r, f) => (r.ant || []).find(x => f <= x.hasta) || r;   // las reglas que valían ese día (tema, sab, lib, fz, pes)
const SEM = [
  {t: "Base", cam: 20, fz: "2 series de sentadillas, flexiones (apoyadas en una pared o en las rodillas si hace falta) y 20 segundos de plancha", est: 20},
  {t: "Subir un escalón", cam: 25, fz: "3 series de sentadillas, flexiones y 30 segundos de plancha", est: 25},
  {t: "Consolidar", cam: 30, fz: "3 series de sentadillas, flexiones y plancha, sumando un ejercicio nuevo (por ejemplo zancadas)", est: 30},
  {t: "Integrar", cam: 30, fz: "3 series tratando de superar tu mejor marca", est: 30}];
const PREG_AUTO = ["Estoy conforme con cómo manejo mi día a día.", "Cumplo lo que me propongo.", "Me trato con respeto cuando me equivoco.", "Confío en que puedo aprender lo que me propongo.", "Hay algo que hice esta semana de lo que estoy orgulloso."];
const REFL = ["¿Qué día te resultó más fácil y por qué?", "¿Qué excusa apareció más seguido y cómo la manejaste?", "¿Qué podés hacer hoy que hace tres semanas no hacías?", "¿Qué te gustaría conservar cuando termine el reto?"];
const clamp = (v, a, b, def) => { const n = Math.round(Number(v)); return v != null && Number.isFinite(n) && String(v).trim() !== "" ? Math.min(b, Math.max(a, n)) : def; };
const medidas = o => { o = o || {}; return {e: clamp(o.e, 1, 10, 5), a: clamp(o.a, 1, 10, 5), q: [0, 1, 2, 3, 4].map(i => clamp((o.q || [])[i], 1, 5, 3)), mov: clamp(o.mov, 0, 600, 0), est: clamp(o.est, 0, 600, 0)}; };
const auto = m => m.q.reduce((s, x) => s + x, 0);
const dow = f => new Date(f + "T12:00:00").getDay();
const activo = () => D().r.find(r => r.est === "a");
const dia = (r, f) => dias(f, r.ini) + 1;
const ultimo = r => sumar(r.ini, r.dur - 1);
const semana = (r, f) => Math.min(3, Math.max(0, Math.floor((dia(r, f) - 1) / 7)));
const tolPorDefecto = dur => dur === 15 ? 1 : 3;
const nuevo = o => { o = o || {}; const dur = o.dur === 15 ? 15 : 30, dd = dsem;
  let pil = Array.isArray(o.pil) ? [...TODOS, "o"].filter(k => o.pil.includes(k)) : TODOS.slice(); if (pil.includes("o") && !String(o.on || "").trim()) pil = pil.filter(k => k !== "o"); if (pil.length < 2) pil = TODOS.slice();
  const propio = pil.includes("o") ? {on: String(o.on).trim().slice(0, 30), of: String(o.of || o.on).trim().slice(0, 120), om: String(o.om || o.of || o.on).trim().slice(0, 120)} : {};
  return Object.assign({id: uid(), n: dur + " días: cuerpo, ánimo, autoestima y saber", dur, ini: o.ini || ymd(), tema: String(o.tema || "").trim().slice(0, 60), sab: ["e", "l"].includes(o.sab) ? o.sab : "m", lib: o.sab === "e" ? "" : String(o.lib || "").slice(0, 60), fz: o.fz ? dd(o.fz) : [1, 3, 5], pes: dd(o.pes),
    tol: clamp(o.tol, 0, 5, tolPorDefecto(dur)), base: medidas(o.base), est: "a", d: {}, sem: {}, pil}, propio); };
/* Lo que toca hacer ese día. En un día de turno pesado solo se pide la versión mínima. */
const librosLeyendo = () => { const L = SB.datos("lectura"); return L && Array.isArray(L.l) ? L.l.filter(x => x && x.st === "l") : []; };
const libroTit = id => { const L = SB.datos("lectura"), b = id && L && Array.isArray(L.l) ? L.l.find(x => x.id === id) : null; return b ? b.t : ""; };
const saber = (r, min) => r.sab === "l" ? min + " minutos de lectura" + (libroTit(r.lib) ? " de «" + libroTit(r.lib) + "»" : "") + (r.tema ? " (" + r.tema + ")" : "") + "." : min + " minutos de " + (r.tema || (r.sab === "e" ? "estudio" : "estudio o lectura")) + ".";
const tareas = (r, f) => { const q = reglas(r, f), S = SEM[semana(r, f)], d = dow(f), pesado = q.pes.includes(d), fuerza = !pesado && q.fz.includes(d);
  return {pesado, fuerza, sem: S.t, t: {
    c: fuerza ? {f: "Fuerza (30 min): " + S.fz + ".", m: "10 minutos de ejercicios suaves o una caminata de 10 minutos."} : {f: "Caminar " + S.cam + " minutos a paso ligero, mejor al aire libre.", m: "Caminar 10 minutos."},
    a: {f: "Anotar 3 cosas buenas del día y tener un rato con alguien (mensaje, llamada o salida) o con algo que disfrutes, sin culpa.", m: "Anotar 1 cosa buena del día."},
    u: {f: "Cumplir la promesa chica que te hiciste hoy y anotar qué hiciste bien.", m: "Anotar una cosa que hiciste bien hoy."},
    s: {f: saber(q, S.est), m: saber(q, 10)},
    o: {f: r.of || r.on || "", m: r.om || r.of || r.on || ""}}}; };
const leer = (r, f) => r.d[f] || {c: {}};
/* Lo que otros módulos ya saben de ese día. Solo sugiere: el pilar se marca cuando vos tocás el botón. */
const detectado = (r, f) => { const out = {}, c = leer(r, f).c, S = SEM[semana(r, f)], q = reglas(r, f);
  const E = SB.datos("entrenamiento"); if (!c.c && E && Array.isArray(E.ses)) { const x = E.ses.find(y => y && y.f === f && y.fin); if (x) out.c = {v: "f", t: "terminaste una sesión en Entrenamiento"}; }
  if (!c.c && !out.c) { const H = SB.datos("habitos"), x = H && Array.isArray(H.h) ? H.h.find(y => y && y.h && y.h[f] && /camin/.test(norm(y.n || ""))) : null; if (x) out.c = {v: tareas(r, f).pesado ? "m" : "f", t: "marcaste «" + x.n + "» en Hábitos"}; }
  const Di = SB.datos("diario"); if (!c.a && Di && Di.e && Di.e[f] && Di.e[f].g) out.a = {v: "m", t: "anotaste algo bueno en el Diario"};
  if (!c.s) { const Es = SB.datos("estudio"), L = SB.datos("lectura");
    const mEs = q.sab !== "l" && Es && Array.isArray(Es.s) ? Es.s.filter(x => x && x.f === f).reduce((t, x) => t + (+x.min || 0), 0) : 0, Id = SB.datos("idiomas");
    const mId = q.sab !== "l" && Id && Array.isArray(Id.s) ? Id.s.filter(x => x && x.f === f).reduce((t, x) => t + (+x.min || 0), 0) : 0, min = mEs + mId, dnd = [mEs ? "Estudio" : "", mId ? "Idiomas" : ""].filter(Boolean).join(" e ");
    const lec = q.sab !== "e" && L && Array.isArray(L.h) ? L.h.filter(x => x && x.f === f && (!q.lib || q.sab !== "l" || x.l === q.lib)).length : 0;
    if (min >= S.est) out.s = {v: "f", t: "estudiaste " + min + " minutos en " + dnd}; else if (min >= 10) out.s = {v: "m", t: "estudiaste " + min + " minutos en " + dnd}; else if (lec) out.s = {v: "m", t: "anotaste avance de lectura en Lectura"}; }
  const ks = pils(r).map(p => p[0]); Object.keys(out).forEach(k => { if (!ks.includes(k)) delete out[k]; });
  return out; };
const hechos = (r, f) => pils(r).filter(p => leer(r, f).c[p[0]]).length;
const logrado = (r, f) => hechos(r, f) >= nec(r);
const completo = (r, f) => pils(r).every(p => leer(r, f).c[p[0]] === "f");
const hasta = r => { const h = sumar(r.cierre || ymd(), -1), u = ultimo(r); return h < u ? h : u; };   // último día que ya terminó
const rango = (r, fin) => { const out = []; for (let f = r.ini, i = 0; f <= fin && i < 40; f = sumar(f, 1), i++) out.push(f); return out; };
const faltas = r => rango(r, hasta(r)).filter(f => !logrado(r, f)).length;
const logrados = r => { const top = ymd() < ultimo(r) ? ymd() : ultimo(r); return rango(r, r.est === "a" ? top : hasta(r)).filter(f => logrado(r, f)).length; };
const racha = r => { const hoy = ymd(), top = hoy < ultimo(r) ? hoy : ultimo(r); let f = top > hasta(r) && !logrado(r, top) ? sumar(top, -1) : top, n = 0; for (; f >= r.ini && logrado(r, f); f = sumar(f, -1)) n++; return n; };
const mejor = r => { let b = 0, n = 0; rango(r, r.est === "a" ? (ymd() < ultimo(r) ? ymd() : ultimo(r)) : hasta(r)).forEach(f => { if (logrado(r, f)) { n++; b = Math.max(b, n); } else n = 0; }); return b; };
const fuera = r => faltas(r) > r.tol;
const etapa = r => r.est !== "a" ? "fin" : ymd() > ultimo(r) ? "cierre" : "curso";
const semPend = r => { for (let w = 0; (w + 1) * 7 <= r.dur; w++) if (dia(r, ymd()) > (w + 1) * 7 && !r.sem[w + 1]) return w + 1; return 0; };   // número de semana (1…) con chequeo pendiente
const limpiar = (r, f) => { const x = r.d[f]; if (x && !Object.keys(x.c).length && !x.e && !x.a && !(x.g || []).some(Boolean) && !x.p && !x.b && !x.x) delete r.d[f]; };
const marcar = (r, f, p, v) => { if (r.est !== "a" || f < r.ini || f > ymd() || f > ultimo(r) || !pils(r).some(x => x[0] === p) || !["f", "m"].includes(v)) return false;
  const x = r.d[f] || (r.d[f] = {c: {}}); if (x.c[p] === v) delete x.c[p]; else x.c[p] = v; limpiar(r, f); SB.guardar("retos"); return true; };
const guardarDia = (r, f, o) => { if (r.est !== "a" || f < r.ini || f > ymd() || f > ultimo(r)) return false; const x = r.d[f] || (r.d[f] = {c: {}});
  const t = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
  x.e = clamp(o.e, 1, 10, 0) || undefined; x.a = clamp(o.a, 1, 10, 0) || undefined; x.g = [0, 1, 2].map(i => t((o.g || [])[i], 200)); x.p = t(o.p, 200) || undefined; x.b = t(o.b, 300) || undefined; x.x = t(o.x, 500) || undefined;
  if (x.e === undefined) delete x.e; if (x.a === undefined) delete x.a; if (x.p === undefined) delete x.p; if (x.b === undefined) delete x.b; if (x.x === undefined) delete x.x; if (!x.g.some(Boolean)) delete x.g;
  limpiar(r, f); SB.guardar("retos"); return true; };
const promedio = (r, k, desde, hastaF) => { const v = rango(r, hastaF).filter(f => f >= desde).map(f => (r.d[f] || {})[k]).filter(Boolean); return v.length >= 3 ? Math.round(10 * v.reduce((s, x) => s + x, 0) / v.length) / 10 : null; };
const balance = r => { const fin = r.est === "a" ? (ymd() < ultimo(r) ? ymd() : ultimo(r)) : hasta(r), dd = rango(r, fin), n = dd.length, lg = dd.filter(f => logrado(r, f)).length;
  const prim = sumar(r.ini, 6), ult = sumar(ultimo(r), -6);
  return {dias: n, logrados: lg, pct: n ? Math.round(100 * lg / n) : 0, completos: dd.filter(f => completo(r, f)).length, mejor: mejor(r), faltas: dd.filter(f => !logrado(r, f)).length, tol: r.tol,
    cam: r.cam || 0, pilar: Object.fromEntries(pils(r).map(p => [p[0], dd.filter(f => leer(r, f).c[p[0]]).length])),
    e1: promedio(r, "e", r.ini, prim), e2: promedio(r, "e", ult, fin), a1: promedio(r, "a", r.ini, prim), a2: promedio(r, "a", ult, fin)}; };
const editarReglas = (r, o) => { if (!r || r.est !== "a") return false; o = o || {};
  const nv = {fz: Array.isArray(o.fz) ? dsem(o.fz) : r.fz, pes: Array.isArray(o.pes) ? dsem(o.pes) : r.pes, tema: o.tema == null ? r.tema : String(o.tema).trim().slice(0, 60), sab: o.sab == null ? r.sab : ["e", "l"].includes(o.sab) ? o.sab : "m"};
  nv.lib = nv.sab === "e" ? "" : o.lib == null ? r.lib : String(o.lib).slice(0, 60);
  const srt = a => JSON.stringify(a.slice().sort()); if (srt(nv.fz) === srt(r.fz) && srt(nv.pes) === srt(r.pes) && nv.tema === r.tema && nv.sab === r.sab && nv.lib === r.lib) return false;
  const ayer = sumar(ymd(), -1); r.ant = r.ant || [];
  if (ayer >= r.ini && !r.ant.some(x => x.hasta === ayer)) r.ant.push({hasta: ayer, fz: r.fz.slice(), pes: r.pes.slice(), tema: r.tema, sab: r.sab, lib: r.lib});   // lo de antes de hoy queda como estaba
  Object.assign(r, nv); r.cam = (r.cam || 0) + 1; SB.guardar("retos"); return true; };
const terminados = () => D().r.filter(r => r.est !== "a").sort((a, b) => a.ini < b.ini ? -1 : 1);
const comparar = () => terminados().map(r => { const b = balance(r), m0 = r.base, m1 = r.fin; return {id: r.id, ini: r.ini, dur: r.dur, est: r.est, pil: pils(r).length, pct: b.pct, logrados: b.logrados, dias: b.dias, completos: b.completos, mejor: b.mejor, faltas: b.faltas, dE: m1 ? m1.e - m0.e : null, dA: m1 ? m1.a - m0.a : null, dQ: m1 ? auto(m1) - auto(m0) : null}; });
const anterior = r => terminados().filter(x => x.ini < r.ini && x.id !== r.id).pop();
const crear = o => { if (activo()) return null; const r = nuevo(o); D().r.push(r); SB.guardar("retos"); return r; };
const cerrar = (r, o) => { if (r.est !== "a" || etapa(r) !== "cierre") return false; const t = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
  r.fin = Object.assign(medidas(o), {cost: t(o.cost, 500), ayud: t(o.ayud, 500), cons: t(o.cons, 500)}); r.est = "f"; r.cierre = ymd(); SB.guardar("retos"); return true; };
const abandonar = r => { if (r.est !== "a") return false; r.est = "x"; r.cierre = ymd(); SB.guardar("retos"); return true; };
const chequeo = (r, w, o) => { if (r.est !== "a" || !(w >= 1 && w * 7 <= r.dur)) return false; const t = (v, n) => String(v == null ? "" : v).trim().slice(0, n); r.sem[w] = {ok: t(o.ok, 500), aj: t(o.aj, 500), r: t(o.r, 500), mp: t(o.mp, 300)}; SB.guardar("retos"); return true; };
const reiniciar = r => { if (r.est !== "a") return null; r.est = "x"; r.cierre = ymd(); const n = nuevo({dur: r.dur, tema: r.tema, sab: r.sab, lib: r.lib, fz: r.fz, pes: r.pes, tol: r.tol, base: r.base, pil: r.pil, on: r.on, of: r.of, om: r.om}); n.reinicio = r.id; D().r.push(n); SB.guardar("retos"); return n; };
const convertir = r => { const H = SB.mods.habitos && SB.datos("habitos"); if (!H || r.conv || r.est !== "f") return 0; const todos = [0, 1, 2, 3, 4, 5, 6], libres = todos.filter(x => !r.pes.includes(x)), d = libres.length ? libres : todos;
  const P = pils(r).map(p => p[0]), lista = [P.includes("c") ? {n: "Caminar 30 minutos", d} : null, P.includes("c") && r.fz.length ? {n: "Entrenar fuerza", d: [], v: Math.min(7, r.fz.length)} : null, P.includes("s") ? {n: r.sab === "l" ? "Leer (30 min)" : "Estudiar " + (r.tema || "o leer") + " (30 min)", d} : null, P.includes("a") ? {n: "Anotar 3 cosas buenas del día", d: todos} : null, P.includes("o") ? {n: r.on, d} : null].filter(Boolean);
  let c = 0; lista.forEach(h => { if (H.h.some(x => norm(x.n) === norm(h.n))) return; H.h.push(Object.assign({id: uid(), h: {}}, h)); c++; });
  r.conv = 1; SB.guardar("retos"); if (c) SB.guardar("habitos"); return c; };
const unidades = (n, s, p) => n + " " + (n === 1 ? s : p);

/* ---------- pantalla ---------- */
let ver = "", bal = "", bor = null, ed = null;   // ver: día que se está mirando (vacío = hoy) · bal: reto cuyo balance se ve · bor: borrador del reto nuevo · ed: borrador al cambiar las reglas (en memoria)
const borrador = () => bor || (bor = {dur: 30, fz: [1, 3, 5], pes: [], tol: 3, tema: "", sab: "m", lib: "", pil: TODOS.slice(), on: "", of: "", om: "", m: null});
const leerBor = e => { const b = borrador(); if (!e) return; if (e.tema) b.tema = e.tema.value; if (e.sab) b.sab = ["e", "l"].includes(e.sab.value) ? e.sab.value : "m"; if (e.lib) b.lib = e.lib.value; if (e.on) b.on = e.on.value; if (e.of) b.of = e.of.value; if (e.om) b.om = e.om.value; if (e.tol) b.tol = clamp(e.tol.value, 0, 5, b.tol); if (e.e) b.m = leerMedidas(e); };   // así tocar un día o la duración no borra lo ya escrito
const sel = (n, desde, hasta, v, vacio) => `<select name="${n}" aria-label="${esc(n)}">${vacio ? `<option value="">-</option>` : ""}${Array.from({length: hasta - desde + 1}, (_, i) => desde + i).map(x => `<option value="${x}"${x === v ? " selected" : ""}>${x}</option>`).join("")}</select>`;
const medidasHtml = m => `<div class="fila-b"><label class="tx"><span>Energía hoy (1 a 10)</span></label>${sel("e", 1, 10, m.e)}</div>
  <div class="fila-b"><label class="tx"><span>Ánimo hoy (1 a 10)</span></label>${sel("a", 1, 10, m.a)}</div>
  <p class="ayuda">Autoestima: del 1 (nada) al 5 (mucho), cómo te sentís con cada frase.</p>
  ${PREG_AUTO.map((t, i) => `<div class="fila-b"><label class="tx"><span>${esc(t)}</span></label>${sel("q" + (i + 1), 1, 5, m.q[i])}</div>`).join("")}
  <div class="fila-b"><input type="number" name="mov" min="0" max="600" inputmode="numeric" placeholder="Minutos por día que te movés hoy" value="${m.mov || ""}" aria-label="Minutos de movimiento por día"><input type="number" name="est" min="0" max="600" inputmode="numeric" placeholder="Minutos por día que estudiás o leés hoy" value="${m.est || ""}" aria-label="Minutos de estudio por día"></div>`;
const leerMedidas = e => medidas({e: e.e && e.e.value, a: e.a && e.a.value, q: [1, 2, 3, 4, 5].map(i => e["q" + i] && e["q" + i].value), mov: e.mov && e.mov.value, est: e.est && e.est.value});
const grafico = (r, k, nom) => { const dd = rango(r, r.est === "a" ? ultimo(r) : hasta(r)), v = dd.map(f => (r.d[f] || {})[k] || 0); if (v.filter(Boolean).length < 3) return "";
  return `<p class="ayuda">${esc(nom)} día a día (1 a 10)</p><div style="display:flex;align-items:flex-end;gap:2px;height:60px" role="img" aria-label="${esc(nom)} día a día">${v.map((x, i) => `<i title="${esc(dmy(dd[i]))}: ${x || "sin dato"}" style="flex:1;height:${x ? x * 5 + 8 : 3}px;border-radius:2px;background:${x ? "#1c3556" : "rgba(128,128,128,.3)"}"></i>`).join("")}</div>`; };
const barra = p => `<div style="height:8px;border-radius:4px;background:rgba(128,128,128,.25)"><i style="display:block;height:8px;border-radius:4px;background:#1c3556;width:${p}%"></i></div>`;
const fechaL = f => new Date(f + "T12:00:00").toLocaleDateString("es-AR", {weekday: "long", day: "numeric", month: "long"});
const NOTA = `<p class="ayuda">Esto no reemplaza a un profesional. Si notás que el ánimo bajo no se te va, hablalo con alguien de confianza o con un profesional de la salud.</p>`;

function nuevoHtml() {
  const b = borrador(), chips = (k, a) => ORDEN.map(d => `<button type="button" class="chip${b[k].includes(d) ? " on" : ""}" data-a="bor-${k}" data-d="${d}">${NOMD[d]}</button>`).join("");
  return `<section class="card"><h3>Reto de 15 o 30 días</h3>
    <p class="ayuda">Un programa con principio y fin para acomodar tu vida: <b>cuerpo</b> (caminata y fuerza), <b>ánimo</b> (3 cosas buenas y gente), <b>autoestima</b> (cumplirte promesas chicas) y <b>saber</b> (estudio o lectura diaria). Más o menos 40 minutos por día; en los días pesados alcanza con una versión mínima de unos 15. Podés dejar de lado alguno de esos pilares o sumar uno propio.</p>
    <p class="ayuda"><b>Reglas:</b> un día cuenta como logrado con ${necesarios(b.pil.length)} de los ${b.pil.length} pilares. La duración, los pilares y las faltas permitidas se eligen ahora y no se cambian; el tema y los días de fuerza y de turno pesado sí los podés ajustar durante el reto (valen desde ese día). Hay faltas permitidas: si te pasás, podés seguir igual o reiniciar. Al empezar medís cómo estás y al terminar se vuelve a medir.</p>
    <form data-f="reto-nuevo"><div class="fila-b"><label class="tx"><span>Duración</span></label><select name="dur" data-c="bor-dur" aria-label="Duración"><option value="30"${b.dur === 30 ? " selected" : ""}>30 días</option><option value="15"${b.dur === 15 ? " selected" : ""}>15 días</option></select></div>
      <p class="ayuda">Pilares (mínimo 2):</p><div class="chips">${[...PIL, ["o", "+ Pilar propio"]].map(p => `<button type="button" class="chip${b.pil.includes(p[0]) ? " on" : ""}" data-a="bor-pil" data-k="${p[0]}">${esc(p[1])}</button>`).join("")}</div>
      ${b.pil.includes("o") ? `<input name="on" maxlength="30" value="${esc(b.on)}" placeholder="Nombre de tu pilar (ej: Dormir bien, Programar)" autocomplete="off" aria-label="Nombre del pilar propio"><input name="of" maxlength="120" value="${esc(b.of)}" placeholder="Qué hacés en la versión completa (ej: Acostarme antes de las 23)" autocomplete="off" aria-label="Pilar propio, versión completa"><input name="om" maxlength="120" value="${esc(b.om)}" placeholder="Y en la versión mínima (opcional)" autocomplete="off" aria-label="Pilar propio, versión mínima">` : ""}
      ${b.pil.includes("s") ? `<input name="tema" maxlength="60" value="${esc(b.tema)}" placeholder="¿Qué querés aprender o estudiar estos días? (ej: JavaScript, Estructuras de datos)" autocomplete="off" aria-label="Tema de estudio">`  : ""}
      ${b.pil.includes("s") ? `<div class="fila-b"><label class="tx"><span>Qué va en Saber</span></label><select name="sab" aria-label="Qué va en Saber"><option value="m"${b.sab === "m" ? " selected" : ""}>Estudio o lectura</option><option value="e"${b.sab === "e" ? " selected" : ""}>Estudio</option><option value="l"${b.sab === "l" ? " selected" : ""}>Lectura</option></select></div>` : ""}
      ${b.pil.includes("s") && librosLeyendo().length ? `<div class="fila-b"><label class="tx"><span>Libro (para lectura)</span></label><select name="lib" aria-label="Libro de Lectura"><option value="">Cualquiera</option>${librosLeyendo().map(l => `<option value="${esc(l.id)}"${b.lib === l.id ? " selected" : ""}>${esc(l.t)}</option>`).join("")}</select></div>` : ""}
      ${b.pil.includes("c") ? `<p class="ayuda">Días de <b>fuerza</b> (3 por semana es lo ideal):</p><div class="chips">${chips("fz")}</div>` : ""}
      <p class="ayuda">Días de <b>turno pesado</b> (solo se pide la versión mínima):</p><div class="chips">${chips("pes")}</div>
      <div class="fila-b"><label class="tx"><span>Días que podés fallar</span><small>Un día falla si hacés menos de ${necesarios(b.pil.length)} pilares.</small></label>${sel("tol", 0, 5, b.tol)}</div>
      <h3>Tu punto de partida (día 0)</h3>${medidasHtml(b.m || medidas({}))}
      <button class="pri">Empezar hoy</button></form></section>`;
}
const dl = (n, u) => n == null ? "-" : (n > 0 ? "+" : "") + n + (u || "");
function compararHtml() {
  const c = comparar(); if (c.length < 2) return "";
  const u = c[c.length - 1], a = c[c.length - 2], d = u.pct - a.pct, ult = c.slice(-6), td = "padding:4px 6px;text-align:right;white-space:nowrap";
  return `<section class="card"><h3>Comparar retos</h3><p class="ayuda">${d === 0 ? "El último reto tuvo el mismo porcentaje de días logrados que el anterior." : "El último reto tuvo " + Math.abs(d) + " puntos " + (d > 0 ? "más" : "menos") + " de días logrados que el anterior."} Los cambios de energía, ánimo y autoestima son entre el día 0 y el cierre (los retos abandonados no tienen cierre).</p>
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em"><thead><tr><th style="padding:4px 6px;text-align:left">Reto</th><th style="${td}">Logrados</th><th style="${td}">Completos</th><th style="${td}">Racha</th><th style="${td}">Energía</th><th style="${td}">Ánimo</th><th style="${td}">Autoest.</th></tr></thead><tbody>
    ${ult.map(x => `<tr><td style="padding:4px 6px;text-align:left"><button class="link" data-a="ver-bal" data-id="${x.id}">${esc(dmy(x.ini))} · ${x.dur} d${x.pil !== 4 ? " · " + x.pil + " pil." : ""}${x.est === "x" ? " (abandonado)" : ""}</button></td><td style="${td}">${x.pct} %</td><td style="${td}">${x.completos}</td><td style="${td}">${x.mejor}</td><td style="${td}">${dl(x.dE)}</td><td style="${td}">${dl(x.dA)}</td><td style="${td}">${dl(x.dQ)}</td></tr>`).join("")}</tbody></table></div></section>`;
}
function historialHtml() {
  const c = D().r.filter(r => r.est !== "a").sort((a, b) => a.ini < b.ini ? 1 : -1);
  return compararHtml() + (c.length ? `<section class="card"><h3>Retos anteriores</h3>${c.map(r => { const b = balance(r); return `<div class="fila"><div class="tx"><span>${esc(r.n)}</span><small>${dmy(r.ini)} · ${r.est === "f" ? "terminado" : "abandonado"} · ${b.logrados}/${b.dias} días logrados (${b.pct} %)</small></div><button data-a="ver-bal" data-id="${r.id}">Ver balance</button></div>`; }).join("")}</section>` : "");
}
function balanceHtml(r) {
  const b = balance(r), m0 = r.base, m1 = r.fin, delta = (a, c, u) => a == null || c == null ? "" : ` (${c - a > 0 ? "+" : ""}${Math.round(10 * (c - a)) / 10}${u || ""})`;
  return `<section class="card"><h3>Balance: ${esc(r.n)}</h3><p class="ayuda">Del ${dmy(r.ini)} · ${r.est === "f" ? "terminado" : "abandonado"}. Es lo que registraste vos: tomalo como una referencia tuya, no como un puntaje.</p>
    <p><b>${b.logrados} de ${b.dias}</b> días logrados (${b.pct} %), <b>${b.completos}</b> completos con los 4 pilares. Mejor racha: <b>${unidades(b.mejor, "día", "días")}</b>. Faltas: ${b.faltas} (permitidas: ${b.tol})${b.faltas > b.tol ? ". Superaste las permitidas." : "."}</p>
    ${(() => { const q = anterior(r); if (!q) return ""; const bq = balance(q), d = b.pct - bq.pct; return `<p class="ayuda">Frente al reto anterior (${esc(dmy(q.ini))}): ${bq.pct} % → ${b.pct} % de días logrados${d ? " (" + dl(d) + " puntos)" : ""}.</p>`; })()}
    ${b.cam ? `<p class="ayuda">Cambiaste las reglas ${unidades(b.cam, "vez", "veces")} durante el reto.</p>` : ""}
    <p class="ayuda">Días con cada pilar: ${pils(r).map(p => esc(p[1]) + " " + b.pilar[p[0]]).join(" · ")}.</p>
    ${m1 ? `<p>Energía: ${m0.e} → ${m1.e}${delta(m0.e, m1.e)} · Ánimo: ${m0.a} → ${m1.a}${delta(m0.a, m1.a)} · Autoestima: ${auto(m0)} → ${auto(m1)} de 25${delta(auto(m0), auto(m1))}</p>
      <p class="ayuda">Movimiento por día: ${m0.mov} → ${m1.mov} min · Estudio por día: ${m0.est} → ${m1.est} min.</p>` : ""}
    ${b.e1 != null && b.e2 != null ? `<p class="ayuda">Energía anotada día a día: primera semana ${b.e1}, última semana ${b.e2}.${b.a1 != null && b.a2 != null ? " Ánimo: " + b.a1 + " → " + b.a2 + "." : ""}</p>` : ""}
    ${grafico(r, "e", "Energía")}${grafico(r, "a", "Ánimo")}
    ${Object.keys(r.sem).sort().filter(w => r.sem[w].mp).map(w => `<p><small>Terminé en la semana ${esc(w)}:</small> ${esc(r.sem[w].mp)}</p>`).join("")}
    ${r.fin && r.fin.cost ? `<p><small>Lo que más me costó:</small><br>${esc(r.fin.cost)}</p>` : ""}${r.fin && r.fin.ayud ? `<p><small>Lo que más me ayudó:</small><br>${esc(r.fin.ayud)}</p>` : ""}${r.fin && r.fin.cons ? `<p><small>Lo que quiero conservar:</small><br>${esc(r.fin.cons)}</p>` : ""}
    <div class="fila-b">${r.est === "f" && !r.conv && SB.mods.habitos ? `<button class="pri" data-a="convertir" data-id="${r.id}">Convertir en hábitos</button>` : r.conv ? `<small>Ya se convirtió en hábitos.</small>` : ""}<button data-a="bal-volver">Volver</button></div>${NOTA}</section>`;
}
const chequeoHtml = w => w ? `<section class="card"><h3>Chequeo de la semana ${w}</h3><form data-f="reto-sem" data-w="${w}"><textarea name="ok" rows="2" maxlength="500" placeholder="¿Qué funcionó esta semana?" aria-label="Qué funcionó"></textarea><textarea name="aj" rows="2" maxlength="500" placeholder="¿Qué vas a ajustar?" aria-label="Qué ajustar"></textarea><textarea name="r" rows="2" maxlength="500" placeholder="${esc(REFL[w - 1] || REFL[3])}" aria-label="Reflexión"></textarea><input name="mp" maxlength="300" placeholder="Algo chico que terminaste esta semana (opcional)" autocomplete="off" aria-label="Algo que terminaste"><button class="pri">Guardar el chequeo</button></form></section>` : "";
function cierreHtml(r) {
  const b = balance(r), w = semPend(r);
  return `${chequeoHtml(w)}<section class="card"><h3>Terminaste los ${r.dur} días</h3><p>Lograste <b>${b.logrados} de ${b.dias}</b> días (${b.pct} %). Falta el cierre: medite de nuevo como en el día 0 para ver qué cambió.</p>
    <form data-f="reto-cierre">${medidasHtml(r.base)}<textarea name="cost" rows="2" maxlength="500" placeholder="¿Qué fue lo que más te costó?" aria-label="Lo que más me costó"></textarea><textarea name="ayud" rows="2" maxlength="500" placeholder="¿Qué fue lo que más te ayudó?" aria-label="Lo que más me ayudó"></textarea><textarea name="cons" rows="2" maxlength="500" placeholder="¿Qué querés conservar?" aria-label="Lo que quiero conservar"></textarea><button class="pri">Cerrar el reto y ver el balance</button></form></section>`;
}
const diasTxt = a => a.length ? ORDEN.filter(d => a.includes(d)).map(d => NOMD[d]).join(" ") : "ninguno";
const leerEd = e => { if (!ed || !e) return; if (e.tema) ed.tema = e.tema.value; if (e.sab) ed.sab = ["e", "l"].includes(e.sab.value) ? e.sab.value : "m"; if (e.lib) ed.lib = e.lib.value; };
function reglasHtml(r) {
  const ks = pils(r).map(p => p[0]);
  if (!ed) return `<section class="card"><h3>Reglas del reto</h3><p class="ayuda">Pilares: ${pils(r).map(p => esc(p[1])).join(", ")} (hacen falta ${nec(r)} por día). ${ks.includes("s") ? "Saber: " + (r.sab === "e" ? "estudio" : r.sab === "l" ? "lectura" : "estudio o lectura") + (r.tema ? " (" + esc(r.tema) + ")" : "") + ". " : ""}${ks.includes("c") ? "Fuerza: " + diasTxt(r.fz) + ". " : ""}Turno pesado: ${diasTxt(r.pes)}. Faltas permitidas: ${r.tol}.</p>
    <p class="ayuda">El tema y los días se pueden ajustar y valen desde hoy: los días anteriores quedan como estaban. La duración, los pilares y las faltas permitidas no se cambian.</p><button data-a="reg-editar">Ajustar tema y días</button></section>`;
  const chipsE = k => ORDEN.map(d => `<button type="button" class="chip${ed[k].includes(d) ? " on" : ""}" data-a="reg-${k}" data-d="${d}">${NOMD[d]}</button>`).join(""), libros = librosLeyendo().slice();
  if (ed.lib && !libros.some(l => l.id === ed.lib) && libroTit(ed.lib)) libros.push({id: ed.lib, t: libroTit(ed.lib)});
  return `<section class="card"><h3>Ajustar las reglas</h3><p class="ayuda">Lo que cambies vale desde hoy.</p><form data-f="reto-reglas">
    ${ks.includes("s") ? `<input name="tema" maxlength="60" value="${esc(ed.tema)}" placeholder="Tema de estudio" autocomplete="off" aria-label="Tema de estudio"><div class="fila-b"><label class="tx"><span>Qué va en Saber</span></label><select name="sab" aria-label="Qué va en Saber"><option value="m"${ed.sab === "m" ? " selected" : ""}>Estudio o lectura</option><option value="e"${ed.sab === "e" ? " selected" : ""}>Estudio</option><option value="l"${ed.sab === "l" ? " selected" : ""}>Lectura</option></select></div>
    ${libros.length ? `<div class="fila-b"><label class="tx"><span>Libro (para lectura)</span></label><select name="lib" aria-label="Libro de Lectura"><option value="">Cualquiera</option>${libros.map(l => `<option value="${esc(l.id)}"${ed.lib === l.id ? " selected" : ""}>${esc(l.t)}</option>`).join("")}</select></div>` : ""}` : ""}
    ${ks.includes("c") ? `<p class="ayuda">Días de <b>fuerza</b>:</p><div class="chips">${chipsE("fz")}</div>` : ""}
    <p class="ayuda">Días de <b>turno pesado</b> (solo se pide la versión mínima):</p><div class="chips">${chipsE("pes")}</div>
    <div class="fila-b"><button class="pri">Guardar desde hoy</button><button type="button" data-a="reg-cancelar">Cancelar</button></div></form></section>`;
}
function cursoHtml(r) {
  const hoy = ymd(), f = ver && ver >= r.ini && ver <= hoy && ver <= ultimo(r) ? ver : (hoy < ultimo(r) ? hoy : ultimo(r)), T = tareas(r, f), x = leer(r, f), n = hechos(r, f), pc = Math.round(100 * Math.max(0, Math.min(r.dur, dia(r, hoy))) / r.dur);
  const det = detectado(r, f), fila = p => { const [k, nom] = p, e = x.c[k], t = T.t[k], dk = det[k]; return `<div class="fila"><button class="chk${e ? " on" : ""}" data-a="marca" data-p="${k}" data-v="${T.pesado ? "m" : "f"}" aria-label="Hecho: ${esc(nom)}">${e ? "✓" : ""}</button><div class="tx${e ? " hecha" : ""}"><span><b>${esc(nom)}</b> · ${esc(T.pesado ? t.m : t.f)}</span>${T.pesado ? "<small>Día de turno pesado: alcanza con esto.</small>" : `<small>Versión mínima: ${esc(t.m)}</small>`}</div></div>${T.pesado ? "" : `<div class="fila-b"><button type="button" class="chip${e === "m" ? " on" : ""}" data-a="marca" data-p="${k}" data-v="m">Hice la versión mínima</button></div>`}${dk && !e ? `<div class="fila-b"><button type="button" class="chip" data-a="marca" data-p="${k}" data-v="${dk.v}">Detectado: ${esc(dk.t)}. Tocá para marcarlo</button></div>` : ""}`; };
  const puntos = rango(r, ultimo(r)).map(d => `<i class="${logrado(r, d) ? "si" : d < hoy ? "no" : "na"}" title="${d}"${d === f ? ' style="outline:2px solid currentColor"' : ""}></i>`).join("");
  const w = semPend(r), g = x.g || [];
  return `${fuera(r) && !r.seg ? `<section class="card"><p class="sy-err">Superaste las faltas permitidas (${faltas(r)} de ${r.tol}). Podés seguir igual, sabiendo que el balance lo va a marcar, o reiniciar el reto desde hoy.</p><div class="fila-b"><button data-a="seguir">Seguir igual</button><button data-a="reiniciar">Reiniciar desde hoy</button></div></section>` : ""}
  <section class="card"><div class="fila-b"><button type="button" data-a="dia-ant" aria-label="Día anterior"${f <= r.ini ? " disabled" : ""}>‹</button><b style="flex:1;text-align:center">Día ${dia(r, f)} de ${r.dur} · ${esc(fechaL(f))}</b><button type="button" data-a="dia-sig" aria-label="Día siguiente"${f >= hoy || f >= ultimo(r) ? " disabled" : ""}>›</button></div>
    ${barra(pc)}<p class="ayuda">Semana ${semana(r, f) + 1}: ${esc(T.sem)}${T.fuerza ? " · hoy toca fuerza" : ""} · Racha: <b>${unidades(racha(r), "día", "días")}</b> · Faltas: <b>${faltas(r)}</b> de ${r.tol} permitidas</p>
    <div class="puntos">${puntos}</div>
    <h3>Hoy: ${n} de ${pils(r).length} pilares${n >= nec(r) ? " (día logrado)" : " (hacen falta " + nec(r) + ")"}</h3>${pils(r).map(fila).join("")}
    <div class="fila-b"><a class="btn" href="#/entrenamiento">Entrenamiento</a><a class="btn" href="#/tarjetas">Tarjetas</a><a class="btn" href="#/estudio">Estudio</a></div></section>
  <section class="card"><h3>Registro del día</h3><form data-f="reto-dia"><div class="fila-b"><label class="tx"><span>Energía</span></label>${sel("e", 1, 10, x.e || 0, true)}<label class="tx"><span>Ánimo</span></label>${sel("a", 1, 10, x.a || 0, true)}</div>
    ${[0, 1, 2].map(i => `<input name="g${i + 1}" maxlength="200" value="${esc(g[i] || "")}" placeholder="Cosa buena ${i + 1}" autocomplete="off" aria-label="Cosa buena ${i + 1}">`).join("")}
    <input name="p" maxlength="200" value="${esc(x.p || "")}" placeholder="Mi promesa chica de hoy" autocomplete="off" aria-label="Mi promesa de hoy"><input name="b" maxlength="300" value="${esc(x.b || "")}" placeholder="Algo que hice bien hoy" autocomplete="off" aria-label="Algo que hice bien"><textarea name="x" rows="2" maxlength="500" placeholder="Nota del día (opcional)" aria-label="Nota del día">${esc(x.x || "")}</textarea><button class="pri">Guardar el registro</button></form></section>
  ${chequeoHtml(w)}
  ${reglasHtml(r)}
  <section class="card"><button class="link" data-a="abandonar">Abandonar el reto</button>${NOTA}</section>`;
}

SB.registrar({
  id: "retos", nombre: "Retos", icono: "🎯", esquema: 1, grupo: "salud",
  inicial: () => ({r: []}), migraciones: {}, sync: [{k: "r", orden: "desc", t: x => Date.parse(x.ini) || 0}],
  util: {nuevo, tareas, detectado, medidas, auto, dia, semana, hechos, logrado, completo, faltas, logrados, racha, mejor, fuera, etapa, semPend, marcar, guardarDia, balance, crear, cerrar, editarReglas, comparar, anterior, reglas, pils, nec, abandonar, chequeo, reiniciar, convertir, activo, estado: () => ({ver, bal, bor, ed})},
  hoy() { const r = activo(); if (!r) return []; const e = etapa(r), f = ymd(), w = semPend(r), out = [];
    if (e === "cierre") out.push({t: "Reto: cerrá tus " + r.dur + " días", s: "Terminó el reto: falta el cierre y el balance", hecho: false, u: 1, ir: "#/retos"});
    if (w) out.push({t: "Reto: chequeo de la semana " + w, s: "Dos preguntas cortas para ajustar lo que sigue", hecho: false, ir: "#/retos"});
    if (e !== "curso") return out;
    const T = tareas(r, f), det = detectado(r, f), c = leer(r, f).c;
    pils(r).forEach(([k, nom]) => { const v = det[k] ? det[k].v : T.pesado ? "m" : "f";
      out.push({t: "Reto día " + dia(r, f) + " de " + r.dur + " · " + nom, s: (T.pesado ? T.t[k].m : T.t[k].f) + (det[k] && !c[k] ? " · Detectado: " + det[k].t : ""), hecho: !!c[k], ir: "#/retos", tocar: () => marcar(r, f, k, leer(r, f).c[k] || v)}); });
    return out; },
  buscar: q => { const n = norm(q); return D().r.filter(r => norm(r.n + " " + r.tema).includes(n)).map(r => ({t: r.n, s: r.est === "a" ? "reto en curso" : r.est === "f" ? "reto terminado" : "reto abandonado"})); },
  avisos: () => { const r = activo(); if (!r) return []; const f = ymd(), e = etapa(r);
    if (e === "cierre") return [{f, t: "Reto", c: "Terminaste los " + r.dur + " días: falta el cierre y el balance", k: r.id + "-cierre", solo: true, bg: true}];
    return e !== "curso" || logrado(r, f) ? [] : [{f, t: "Reto", c: "Día " + dia(r, f) + " de " + r.dur + ": te faltan pilares de hoy", k: r.id, solo: true, bg: true}]; },
  semana() { const r = activo(); if (!r) return ["No tenés un reto en curso."]; const f = ymd() < ultimo(r) ? ymd() : ultimo(r), w = semPend(r);
    return ["Reto: " + logrados(r) + " días logrados, día " + dia(r, f) + " de " + r.dur + ", racha " + racha(r) + "."].concat(etapa(r) === "cierre" ? ["Terminó el reto: falta el cierre y el balance."] : [], w ? ["Falta el chequeo de la semana " + w + " del reto."] : []); },
  pantalla(el) {
    const r = activo(); if (!r) ed = null; const vb = bal && D().r.find(x => x.id === bal);
    el.innerHTML = vb ? balanceHtml(vb) : r ? (etapa(r) === "cierre" ? cierreHtml(r) : cursoHtml(r)) + historialHtml() : nuevoHtml() + historialHtml();
    eventos(el, {
      f: (a, fm) => { const e = fm.elements || {}, v = k => e[k] && e[k].value;
        if (a === "reto-nuevo") { const b = borrador(); leerBor(e); if (b.pil.includes("o") && !b.on.trim()) { SB.aviso("Poné un nombre a tu pilar propio"); return; }
          const c = crear({dur: +v("dur") === 15 ? 15 : 30, tema: b.tema, sab: b.sab, lib: b.lib, fz: b.fz, pes: b.pes, tol: b.tol, base: leerMedidas(e), pil: b.pil, on: b.on, of: b.of, om: b.om}); if (c) { bor = null; ver = ""; bal = ""; SB.aviso("Reto empezado: día 1"); } return SB.pintar(); }
        const r = activo(); if (!r) return;
        if (a === "reto-reglas") { if (ed) { leerEd(e); const ok = editarReglas(r, ed); ed = null; SB.aviso(ok ? "Reglas ajustadas desde hoy" : "No cambió nada"); } return SB.pintar(); }
        if (a === "reto-dia") { guardarDia(r, ver && ver >= r.ini ? ver : ymd(), {e: v("e"), a: v("a"), g: [v("g1"), v("g2"), v("g3")], p: v("p"), b: v("b"), x: v("x")}); SB.aviso("Registro guardado"); return SB.pintar(); }
        if (a === "reto-sem") { chequeo(r, +fm.dataset.w, {ok: v("ok"), aj: v("aj"), r: v("r"), mp: v("mp")}); return SB.pintar(); }
        if (a === "reto-cierre") { const o = Object.assign(leerMedidas(e), {cost: v("cost"), ayud: v("ayud"), cons: v("cons")}); if (cerrar(r, o)) bal = r.id; return SB.pintar(); } },
      c: (a, n) => { if (a === "bor-dur") { const fm = n.closest ? n.closest("form") : null; if (fm) leerBor(fm.elements); const b = borrador(); b.dur = +n.value === 15 ? 15 : 30; b.tol = tolPorDefecto(b.dur); SB.pintar(); } },
      a: (a, b) => {
        if (a === "bor-fz" || a === "bor-pes") { const fm = b.closest ? b.closest("form") : null; if (fm) leerBor(fm.elements); const k = a.slice(4), d = +b.dataset.d, bo = borrador(), i = bo[k].indexOf(d); if (i >= 0) bo[k].splice(i, 1); else bo[k].push(d); return SB.pintar(); }
        if (a === "bor-pil") { const fm = b.closest ? b.closest("form") : null; if (fm) leerBor(fm.elements); const k = b.dataset.k, bo = borrador(), i = bo.pil.indexOf(k); if (i >= 0) { if (bo.pil.length > 2) bo.pil.splice(i, 1); else SB.aviso("Hacen falta al menos 2 pilares"); } else bo.pil.push(k); return SB.pintar(); }
        if (a === "ver-bal") { bal = b.dataset.id; return SB.pintar(); }
        if (a === "bal-volver") { bal = ""; return SB.pintar(); }
        const r = activo();
        if (a === "convertir") { const x = D().r.find(y => y.id === b.dataset.id); if (x) { const n = convertir(x); SB.aviso(n ? "Se crearon " + unidades(n, "hábito", "hábitos") : "Esos hábitos ya existían"); } return SB.pintar(); }
        if (!r) return;
        if (a === "reg-editar") { ed = {fz: r.fz.slice(), pes: r.pes.slice(), tema: r.tema, sab: r.sab, lib: r.lib}; return SB.pintar(); }
        if (a === "reg-cancelar") { ed = null; return SB.pintar(); }
        if ((a === "reg-fz" || a === "reg-pes") && ed) { const fm = b.closest ? b.closest("form") : null; if (fm) leerEd(fm.elements); const k = a.slice(4), d = +b.dataset.d, i = ed[k].indexOf(d); if (i >= 0) ed[k].splice(i, 1); else ed[k].push(d); return SB.pintar(); }
        if (a === "marca") { marcar(r, ver && ver >= r.ini ? ver : ymd(), b.dataset.p, b.dataset.v); return SB.pintar(); }
        if (a === "dia-ant") { const f = ver || ymd(); if (f > r.ini) ver = sumar(f, -1); return SB.pintar(); }
        if (a === "dia-sig") { const f = ver || ymd(); ver = sumar(f, 1) >= ymd() ? "" : sumar(f, 1); return SB.pintar(); }
        if (a === "seguir") { r.seg = 1; SB.guardar("retos"); return SB.pintar(); }
        if (a === "reiniciar") { if (confirm("Se cierra este reto como abandonado y empieza uno nuevo desde hoy con las mismas reglas. ¿Seguimos?")) { reiniciar(r); ver = ""; } return SB.pintar(); }
        if (a === "abandonar") { if (confirm("¿Abandonar el reto? Queda guardado en el historial con su balance.")) { abandonar(r); bal = r.id; } return SB.pintar(); }
      }
    });
  }
});
})();
