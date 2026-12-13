/* Módulo Fechas: cuándo cobrás, cuándo cierra la quincena, los feriados y tus fechas propias (cumpleaños, vencimientos).
   Las reglas son las de Mi Recibo: la 1ª quincena se cobra el día 19 (o el siguiente día hábil) y la 2ª el 4º o 5º día hábil del mes siguiente.
   Los días hábiles no cuentan sábados, domingos ni feriados. El sueldo en sí (importes, recibo) sigue siendo cosa de Mi Recibo.
   Datos: {d1 día de la 1ª quincena, n "4"|"45"|"5" día hábil de la 2ª, fer: fechas cargadas a mano (texto), auto: {fecha, dias: {AAAA-MM-DD: nombre}} bajados de internet,
   intento: último intento de bajarlos, ac: mostrar el cobro y el cierre en Hoy y en los avisos (por defecto sí), e: [{id, t título, f fecha, a se repite cada año, c creada}]}
   La Papelera lo cubre sola (lista e, campo t). */
(function () {
const {esc, norm, ymd, uid, eventos} = SB.u, D = () => SB.datos("fechas");
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const fechaLarga = d => DIAS[d.getDay()] + " " + d.getDate() + " de " + MESES[d.getMonth()];
const aFecha = s => { const [a, m, d] = String(s).split("-").map(Number); return new Date(a, m - 1, d); };
const valida = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(aFecha(s)) === s;
const dia0 = d => { const x = d ? new Date(d) : new Date(); x.setHours(0, 0, 0, 0); return x; };
const diasHasta = (d, h) => Math.round((d - h) / 864e5);
const cuandoCorto = n => n === 0 ? "Hoy" : n === 1 ? "Mañana" : "En " + n + " días";

/* Feriados que trae la app (los de 2027 son los de la ley, sin puentes: se corrigen solos al bajarlos de internet o los cargás a mano). */
const FIJOS = {
  "2026-01-01": "Año Nuevo", "2026-02-16": "Carnaval", "2026-02-17": "Carnaval", "2026-03-23": "Feriado puente", "2026-03-24": "Día de la Memoria", "2026-04-02": "Día del Veterano de Malvinas",
  "2026-04-03": "Viernes Santo", "2026-05-01": "Día del Trabajador", "2026-05-25": "Revolución de Mayo", "2026-06-15": "Paso a la Inmortalidad de Güemes", "2026-07-09": "Día de la Independencia",
  "2026-07-10": "Feriado puente", "2026-08-17": "Paso a la Inmortalidad de San Martín", "2026-10-12": "Día de la Diversidad Cultural", "2026-11-23": "Día de la Soberanía Nacional",
  "2026-12-07": "Feriado puente", "2026-12-08": "Inmaculada Concepción de María", "2026-12-25": "Navidad",
  "2027-01-01": "Año Nuevo", "2027-02-08": "Carnaval", "2027-02-09": "Carnaval", "2027-03-24": "Día de la Memoria", "2027-03-26": "Viernes Santo", "2027-04-02": "Día del Veterano de Malvinas",
  "2027-05-25": "Revolución de Mayo", "2027-06-21": "Paso a la Inmortalidad de Güemes", "2027-07-09": "Día de la Independencia", "2027-08-16": "Paso a la Inmortalidad de San Martín",
  "2027-10-11": "Día de la Diversidad Cultural", "2027-12-08": "Inmaculada Concepción de María"
};
const MODOS = ["4", "45", "5"];
const modo = () => MODOS.includes(D().n) ? D().n : "4";
const dia1 = () => { const n = Math.round(+D().d1); return n >= 1 && n <= 28 ? n : 19; };
const opciones = () => ({n: modo(), d1: dia1()});
const avisarCobro = () => D().ac !== false;   // se apaga si el sueldo ya está cargado como ingreso fijo en Finanzas (para no ver el mismo aviso dos veces)

/* Fechas → nombre: las de la app, las bajadas de internet y las que cargaste a mano. */
function mapaFeriados() {
  const m = new Map(Object.entries(FIJOS)), a = D().auto && D().auto.dias;
  if (a && typeof a === "object") Object.keys(a).forEach(k => { if (valida(k)) m.set(k, String(a[k] || "Feriado")); });
  String(D().fer || "").split(/[,;\s]+/).filter(valida).forEach(k => { if (!m.has(k)) m.set(k, "Feriado cargado a mano"); });
  return m;
}
const esHabil = (d, fer) => d.getDay() !== 0 && d.getDay() !== 6 && !fer.has(ymd(d));
function diaHabil(anio, mes, n, fer) {   // el n-ésimo día hábil del mes (mes 0-11)
  let c = 0;
  for (let d = 1; d <= 31; d++) { const f = new Date(anio, mes, d); if (f.getMonth() !== mes) break; if (!esHabil(f, fer)) continue; if (++c === n) return f; }
  return null;
}
function cobro1(anio, mes, fer, dia) { const d = new Date(anio, mes, dia || 19); while (!esHabil(d, fer)) d.setDate(d.getDate() + 1); return d; }
function proximosCobros(hoy, cuantos, fer, o) {
  const ns = o.n === "45" ? [4, 5] : [+o.n || 4], L = [];
  for (let k = -1; k < 16; k++) {
    const m = new Date(hoy.getFullYear(), hoy.getMonth() + k, 1), ant = new Date(m.getFullYear(), m.getMonth() - 1, 1), d1 = cobro1(m.getFullYear(), m.getMonth(), fer, o.d1);
    L.push({q: 1, desde: d1, hasta: d1, per: m});
    const f = ns.map(n => diaHabil(m.getFullYear(), m.getMonth(), n, fer));
    if (f.every(x => x)) L.push({q: 2, desde: f[0], hasta: f[f.length - 1], per: ant});
  }
  return L.filter(x => x.hasta >= hoy).sort((x, y) => x.desde - y.desde).slice(0, cuantos);
}
function proximosCierres(hoy, cuantos) {   // la quincena cierra el 15 y el último día del mes
  const L = [];
  for (let k = 0; k < 14; k++) { const m = new Date(hoy.getFullYear(), hoy.getMonth() + k, 1); L.push({q: 1, fecha: new Date(m.getFullYear(), m.getMonth(), 15), per: m}, {q: 2, fecha: new Date(m.getFullYear(), m.getMonth() + 1, 0), per: m}); }
  return L.filter(x => x.fecha >= hoy).slice(0, cuantos);
}
function proximosFeriados(hoy, cuantos, fer) {
  return [...fer.keys()].map(k => ({fecha: aFecha(k), nombre: fer.get(k)})).filter(x => x.fecha >= hoy).sort((a, b) => a.fecha - b.fecha).slice(0, cuantos).map(x => ({...x, dias: diasHasta(x.fecha, hoy)}));
}
const finde = d => d.getDay() === 0 || d.getDay() === 6;
const tituloCobro = p => (p.q === 1 ? "1ª" : "2ª") + " quincena de " + MESES[p.per.getMonth()];
function cuandoCobro(dd, dh) { return dd > 1 ? "Faltan " + dd + " días." : dd === 1 ? "Es mañana." : dh === 0 && dd === 0 ? "¡Es hoy!" : dd === 0 ? "Hoy puede ser el día." : "Puede ser hoy o mañana."; }
const rangoCobro = p => p.desde.getTime() === p.hasta.getTime() ? fechaLarga(p.desde) : fechaLarga(p.desde) + " o " + fechaLarga(p.hasta);

/* Fechas propias: la próxima vez que ocurre (las que se repiten cada año; el 29/2 cae el 28 en años comunes). */
function proxOcurrencia(e, h) {
  const f = aFecha(e.f); if (isNaN(f)) return null;
  if (!e.a) return f >= h ? f : null;
  for (let y = h.getFullYear(); y <= h.getFullYear() + 1; y++) { const c = new Date(y, f.getMonth(), Math.min(f.getDate(), new Date(y, f.getMonth() + 1, 0).getDate())); if (c >= h) return c; }
  return null;
}
const propias = h => D().e.map(e => ({e, f: proxOcurrencia(e, h)})).filter(x => x.f).sort((a, b) => a.f - b.f);

/* Feriados desde internet (nolaborables.com.ar, calendario oficial). Los optativos no cuentan; si un feriado se trasladó, vale el día nuevo. */
function parsearFeriados(anio, L) {
  const out = {};
  (Array.isArray(L) ? L : []).forEach(h => {
    if (!h || h.opcional) return;
    const dia = h.tipo === "trasladable" && h.traslado ? h.traslado : h.dia;
    if (h.mes >= 1 && h.mes <= 12 && dia >= 1 && dia <= 31) out[anio + "-" + String(h.mes).padStart(2, "0") + "-" + String(dia).padStart(2, "0")] = String(h.motivo || h.nombre || "Feriado");
  });
  return out;
}
let ocupado = false, msg = "", msgErr = false;
async function actualizar(manual) {
  if (ocupado) return; ocupado = true;
  const a0 = new Date().getFullYear(), ok = [], mal = [], nuevos = {};
  if (manual) { msg = "Buscando feriados…"; msgErr = false; SB.pintar(); }
  D().intento = Date.now(); SB.guardar("fechas", true);
  for (const y of [a0, a0 + 1]) {
    try { const r = await fetch("https://nolaborables.com.ar/api/v2/feriados/" + y, {cache: "no-store"}); if (!r.ok) throw new Error("http " + r.status);
      const p = parsearFeriados(y, await r.json()); if (!Object.keys(p).length) throw new Error("sin datos"); nuevos[y] = p; ok.push(y); } catch (e) { mal.push(y); }
  }
  if (ok.length) {
    const viejos = {}, auto = D().auto && D().auto.dias || {}; Object.keys(auto).forEach(k => { if (!ok.includes(+k.slice(0, 4))) viejos[k] = auto[k]; });
    D().auto = {fecha: ymd(new Date()), dias: Object.assign(viejos, ...ok.map(y => nuevos[y]))}; SB.guardar("fechas");
    msg = mal.length ? "Listo, pero " + mal.join(" y ") + " todavía no está publicado." : "Listo, feriados actualizados."; msgErr = false;
  } else if (manual) { msg = "No pude traer los feriados. Revisá tu conexión y probá de nuevo; mientras tanto podés cargarlos a mano."; msgErr = true; }
  ocupado = false; if (manual || ok.length) SB.pintar();
}
SB.alArrancar.push(() => {   // al abrir: si hay internet y pasó más de un mes (o falta el año que viene), se actualizan solos; un intento por día como mucho
  if (typeof fetch !== "function" || !/^https?:$/.test(location.protocol) || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
  const a = D().auto, viejo = !a || !a.fecha || Date.now() - aFecha(a.fecha).getTime() > 30 * 864e5, falta = !a || !a.dias || !Object.keys(a.dias).some(k => +k.slice(0, 4) === new Date().getFullYear() + 1);
  if ((viejo || falta) && Date.now() - (D().intento || 0) > 864e5) setTimeout(() => actualizar(false), 1500);
});

function ics() {   // archivo de calendario: cobros, cierres y feriados de los próximos meses
  const h = dia0(), fer = mapaFeriados(), o = opciones(), dt = d => ymd(d).replace(/-/g, ""), mas = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Second Brain//ES", "CALSCALE:GREGORIAN"];
  const ev = (uid, d1, d2, ttl, desc, alarmas) => { L.push("BEGIN:VEVENT", "UID:" + uid + "@second-brain", "DTSTAMP:" + dt(new Date()) + "T000000Z", "DTSTART;VALUE=DATE:" + dt(d1), "DTEND;VALUE=DATE:" + dt(mas(d2, 1)), "SUMMARY:" + ttl, "DESCRIPTION:" + desc);
    (alarmas ? ["-PT15H", "PT8H"] : []).forEach(t => L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + ttl, "TRIGGER:" + t, "END:VALARM")); L.push("END:VEVENT"); };
  proximosCobros(h, 24, fer, o).forEach(p => ev("cobro-" + p.q + "-" + dt(p.desde), p.desde, p.hasta, "Cobro " + tituloCobro(p) + (p.desde.getTime() === p.hasta.getTime() ? "" : " (puede ser hasta el " + fechaLarga(p.hasta) + ")"), "Sin contar sabados, domingos ni feriados.", true));
  proximosCierres(h, 26).forEach(c => ev("cierre-" + c.q + "-" + dt(c.fecha), c.fecha, c.fecha, "Cierra la " + tituloCobro(c), "Revisa que tus horas y novedades esten cargadas.", true));
  proximosFeriados(h, 40, fer).forEach(f => ev("feriado-" + dt(f.fecha), f.fecha, f.fecha, "Feriado: " + f.nombre, "", false));
  L.push("END:VCALENDAR");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([L.join("\r\n")], {type: "text/calendar"})); a.download = "second-brain-fechas.ics";
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

SB.registrar({
  id: "fechas", nombre: "Fechas", icono: "📅", esquema: 1,
  inicial: () => ({d1: 19, n: "4", fer: "", auto: null, intento: 0, ac: true, e: []}), migraciones: {},
  sync: [{k: "e", orden: "desc", t: x => x.c || 0}],
  util: {diaHabil, cobro1, proximosCobros, proximosCierres, proximosFeriados, mapaFeriados, proxOcurrencia, parsearFeriados, cuandoCobro, tituloCobro, fechaLarga},
  hoy(ahora) {
    const h = dia0(ahora), fer = mapaFeriados(), ir = "#/fechas", out = [];
    const c = avisarCobro() && proximosCobros(h, 1, fer, opciones())[0];
    if (c) { const dd = diasHasta(c.desde, h), dh = diasHasta(c.hasta, h); if (dd <= 3) out.push({t: "Cobro de la " + tituloCobro(c), s: cuandoCobro(dd, dh), hecho: false, ir}); }
    const ci = avisarCobro() && proximosCierres(h, 1)[0];
    if (ci) { const dc = diasHasta(ci.fecha, h); if (dc <= 2) out.push({t: (dc === 0 ? "Hoy cierra" : dc === 1 ? "Mañana cierra" : "Cierra en 2 días") + " la " + tituloCobro(ci), s: "Revisá que tus horas y novedades estén cargadas", hecho: false, ir}); }
    if (fer.has(ymd(h))) out.push({t: "Hoy es feriado", s: fer.get(ymd(h)), hecho: false, ir});
    const f = proximosFeriados(h, 6, fer).find(x => x.dias >= 1 && !finde(x.fecha));
    if (f && f.dias <= 3) out.push({t: f.dias === 1 ? "Mañana es feriado" : "Feriado en " + f.dias + " días", s: cap(fechaLarga(f.fecha)) + " · " + f.nombre, hecho: false, ir});
    propias(h).filter(x => diasHasta(x.f, h) <= 3).forEach(x => out.push({t: x.e.t, s: cuandoCorto(diasHasta(x.f, h)) + (x.e.a ? " · cada año" : ""), hecho: false, ir}));
    return out;
  },
  buscar(q) {
    const t = norm(q), h = dia0(), fer = mapaFeriados(), out = [], ir = "#/fechas";
    if (/cobr|sueldo|quincena|pago/.test(t)) { const c = proximosCobros(h, 1, fer, opciones())[0]; if (c) out.push({t: "Cobro de la " + tituloCobro(c), s: rangoCobro(c), ir}); }
    if (/cierr|quincena/.test(t)) { const ci = proximosCierres(h, 1)[0]; if (ci) out.push({t: "Cierra la " + tituloCobro(ci), s: cap(fechaLarga(ci.fecha)), ir}); }
    proximosFeriados(h, 400, fer).filter(f => /feriad|no laborable/.test(t) || norm(f.nombre).includes(t)).slice(0, 5).forEach(f => out.push({t: f.nombre, s: cap(fechaLarga(f.fecha)), ir}));
    propias(h).filter(x => norm(x.e.t).includes(t)).forEach(x => out.push({t: x.e.t, s: cap(fechaLarga(x.f)), ir}));
    return out;
  },
  avisos(ahora) {
    const h = dia0(ahora), fer = mapaFeriados(), o = opciones(), L = [];
    if (avisarCobro()) proximosCobros(h, 8, fer, o).forEach(p => L.push({f: ymd(p.desde), t: "cobrás la " + tituloCobro(p), k: "cobro" + p.q, c: "Ya podés estar cobrando: " + (p.desde.getTime() === p.hasta.getTime() ? "se paga el " + fechaLarga(p.desde) : "entre el " + fechaLarga(p.desde) + " y el " + fechaLarga(p.hasta)) + "."}));
    if (avisarCobro()) proximosCierres(h, 8).forEach(c => L.push({f: ymd(c.fecha), t: "cierra la " + tituloCobro(c), k: "cierre" + c.q, c: "Revisá que tus horas y novedades estén cargadas."}));
    proximosFeriados(h, 10, fer).filter(f => !finde(f.fecha)).forEach(f => L.push({f: ymd(f.fecha), t: "es feriado", av: [7, 3, 1], c: cap(fechaLarga(f.fecha)) + ": " + f.nombre + "."}));
    propias(h).slice(0, 10).forEach(x => L.push({f: ymd(x.f), t: x.e.t, k: x.e.id, av: [3, 1], hoy: true, c: "Fecha que anotaste en Fechas" + (x.e.a ? " (se repite cada año)." : ".")}));
    return L;
  },
  semana(ahora) {
    const h = dia0(ahora), fer = mapaFeriados(), out = [];
    const c = avisarCobro() && proximosCobros(h, 1, fer, opciones())[0]; if (c && diasHasta(c.desde, h) <= 7) out.push("Cobrás la " + tituloCobro(c) + ": " + rangoCobro(c) + ".");
    const ci = avisarCobro() && proximosCierres(h, 1)[0]; if (ci && diasHasta(ci.fecha, h) <= 7) out.push("Cierra la " + tituloCobro(ci) + " el " + fechaLarga(ci.fecha) + ".");
    proximosFeriados(h, 8, fer).filter(f => f.dias <= 7 && !finde(f.fecha)).forEach(f => out.push("Feriado el " + fechaLarga(f.fecha) + ": " + f.nombre + "."));
    propias(h).filter(x => diasHasta(x.f, h) <= 7).forEach(x => out.push(x.e.t + ": " + fechaLarga(x.f) + "."));
    return out;
  },
  pantalla(el) {
    const h = dia0(), fer = mapaFeriados(), o = opciones(), cobros = proximosCobros(h, 4, fer, o), p = cobros[0], ci = proximosCierres(h, 1)[0], fs = proximosFeriados(h, 6, fer), mis = propias(h);
    const pas = D().e.filter(e => !proxOcurrencia(e, h)).sort((a, b) => b.f.localeCompare(a.f)).slice(0, 5);
    const a = D().auto, anios = a && a.dias ? [...new Set(Object.keys(a.dias).map(k => k.slice(0, 4)))].sort() : [];
    const dd = p ? diasHasta(p.desde, h) : 0, dh = p ? diasHasta(p.hasta, h) : 0, dc = ci ? diasHasta(ci.fecha, h) : 99;
    const fila = (tit, sub, der, borrar) => `<div class="fila"><span class="tx">${tit}${sub ? `<small>${sub}</small>` : ""}</span><b>${der}</b>${borrar || ""}</div>`;
    const mf = e => `<button class="x" data-a="del" data-id="${esc(e.id)}" aria-label="Borrar">✕</button>`;
    el.innerHTML = `${p ? `<section class="card"><h3>💰 Cuándo cobrás</h3><p class="grande">${esc(cap(p.desde.getTime() === p.hasta.getTime() ? fechaLarga(p.desde) : "Entre el " + fechaLarga(p.desde) + " y el " + fechaLarga(p.hasta)))}</p>
        <p>Cobrás la <b>${esc(tituloCobro(p))}</b> · ${esc(cuandoCobro(dd, dh))}</p>
        ${ci ? `<p class="${dc <= 2 ? "aviso-f card" : ""}"><b>${dc === 0 ? "Hoy cierra" : dc === 1 ? "Mañana cierra" : "Cierra"} la ${esc(tituloCobro(ci))}</b><small>${esc(cap(fechaLarga(ci.fecha)))}${dc > 1 ? ", faltan " + dc + " días" : ""}. Revisá que tus horas y novedades estén cargadas.</small></p>` : ""}
        ${cobros.slice(1).map(x => fila(esc(tituloCobro(x)), "", esc(rangoCobro(x)))).join("")}</section>` : ""}
      <section class="card"><h3>🎌 Próximos feriados</h3>${fs.map(f => fila(esc(cap(fechaLarga(f.fecha))), esc(f.nombre) + (finde(f.fecha) ? " · fin de semana" : ""), cuandoCorto(f.dias))).join("") || "<p>No hay feriados cargados.</p>"}
        <div class="fila-b"><button data-a="bajar"${ocupado ? " disabled" : ""}>Actualizar feriados desde internet</button></div>
        <small${msgErr ? ' class="aviso-f card"' : ""}>${esc(msg)} ${anios.length ? "Última actualización: " + esc(a.fecha.split("-").reverse().join("/")) + ". Incluye feriados de " + anios.join(" y ") + ". Se actualizan solos una vez por mes cuando hay internet." : "Ahora usa los que trae la app (2026 y 2027). Tocá el botón para traer los más nuevos."}</small>
        <label class="ayuda" for="fer">Si falta alguno (un puente nuevo o un feriado de tu provincia), cargalo así: AAAA-MM-DD, separados por coma.</label><input id="fer" data-c="fer" placeholder="2027-03-22, 2027-07-12" value="${esc(D().fer || "")}"></section>
      <section class="card"><h3>⭐ Mis fechas</h3>${mis.map(x => fila(esc(x.e.t), esc(cap(fechaLarga(x.f))) + (x.e.a ? " · cada año" : ""), cuandoCorto(diasHasta(x.f, h)), mf(x.e))).join("") || "<p>Cumpleaños, vencimientos, turnos médicos… anotalos acá y te aviso.</p>"}
        ${pas.length ? `<h3>Ya pasaron</h3>${pas.map(e => fila(esc(e.t), esc(e.f.split("-").reverse().join("/")), "", mf(e))).join("")}` : ""}
        <form data-f="n"><input name="t" placeholder="Qué es (ej: Cumple de mamá)" required autocomplete="off"><div class="fila-b"><input type="date" name="f" required aria-label="Fecha"><label class="fila"><input type="checkbox" name="a"> Se repite cada año</label></div><button class="pri">Agregar</button></form></section>
      <section class="card"><h3>Ajustes del cobro</h3>
        <div class="fila"><div class="tx"><span>1ª quincena</span><small>se cobra el día… (o el siguiente día hábil)</small></div><input type="number" min="1" max="28" data-c="d1" value="${dia1()}" aria-label="Día de cobro de la 1ª quincena" style="width:80px;margin:0"></div>
        <div class="fila"><div class="tx"><span>2ª quincena</span><small>día hábil del mes siguiente</small></div><select data-c="n" aria-label="Día hábil de cobro">${[["4", "4º día hábil"], ["45", "4º o 5º día hábil"], ["5", "5º día hábil"]].map(x => `<option value="${x[0]}"${x[0] === o.n ? " selected" : ""}>${x[1]}</option>`).join("")}</select></div>
        <label class="fila"><input type="checkbox" data-c="ac"${avisarCobro() ? " checked" : ""}><span class="tx">Mostrar el cobro y el cierre en Hoy y en los avisos<small>Si ya cargaste tu sueldo como ingreso fijo en Finanzas, apagalo para no ver el mismo aviso dos veces.</small></span></label>
        <div class="fila-b"><button data-a="ics">Pasar a mi calendario (.ics)</button></div><small>Sábados, domingos y feriados no cuentan como día hábil. Cierra la quincena el 15 y el último día del mes.</small></section>`;
    eventos(el, {
      c: (a, n) => { if (a === "n") D().n = MODOS.includes(n.value) ? n.value : "4"; else if (a === "d1") D().d1 = Math.min(28, Math.max(1, Math.round(+n.value) || 19)); else if (a === "fer") D().fer = n.value.trim(); else if (a === "ac") D().ac = !!n.checked; else return; SB.guardar("fechas"); SB.pintar(); },
      f: (a, f) => { const t = f.t.value.trim(); if (!t || !valida(f.f.value)) return; D().e.unshift({id: uid(), t, f: f.f.value, a: !!f.a.checked, c: Date.now()}); SB.guardar("fechas"); SB.pintar(); },
      a: (a, b) => { if (a === "bajar") actualizar(true); else if (a === "ics") ics(); else if (a === "del") { D().e = D().e.filter(x => x.id !== b.dataset.id); SB.guardar("fechas"); SB.pintar(); } }
    });
  }
});
})();
