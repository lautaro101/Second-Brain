/* Módulo Idiomas (1.49.0): práctica diaria de un idioma (empieza con inglés). Anotás cuántos minutos practicaste y de qué (escuchar, leer, hablar, escribir, vocabulario, gramática o clase),
   ves la meta del día, la racha de días practicando y la semana, y guardás palabras y frases nuevas que después podés mandar a Tarjetas para repasarlas con repetición espaciada.
   Datos (esquema 1):
     i idiomas   {id, n nombre, nv nivel (A1…C2, opcional), meta minutos por día (5-240, por defecto 20), av false si no querés el aviso diario, c creado}
     s prácticas {id, i idioma, f AAAA-MM-DD, min minutos, tp tipo (e l h w v g c), n «Escuchar 20 min» (para leerlo en la Papelera), x nota (opcional), c}
     p palabras  {id, i idioma, w palabra o frase, t significado, e ejemplo (opcional), z 1 si ya se mandó a Tarjetas, c}
   La racha cuenta los días seguidos en que anotaste algo (si hoy todavía no practicaste, no se corta hasta que termine el día). Retos usa los minutos de Idiomas para sugerir el pilar Saber. */
(function () {
const {esc, norm, ymd, uid, sumar, dmy, eventos} = SB.u, D = () => SB.datos("idiomas");
const TIPOS = {e: "Escuchar", l: "Leer", h: "Hablar", w: "Escribir", v: "Vocabulario", g: "Gramática", c: "Clase o curso"}, NIVELES = ["A1", "A2", "B1", "B2", "C1", "C2"];
const clamp = (v, a, b, def) => { const n = Math.round(Number(v)); return v != null && String(v).trim() !== "" && Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : def; };
const txt = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
const unidades = (n, s, p) => n + " " + (n === 1 ? s : p);
const idioma = id => D().i.find(x => x.id === id);
const meta = i => clamp(i.meta, 5, 240, 20);

const crear = (n, o) => { n = txt(n, 40); if (!n) return null; o = o || {}; const ya = D().i.find(x => norm(x.n) === norm(n)); if (ya) return ya;
  const x = {id: uid(), n, meta: clamp(o.meta, 5, 240, 20), c: Date.now()}; if (NIVELES.includes(o.nv)) x.nv = o.nv; D().i.push(x); SB.guardar("idiomas"); return x; };
const porDia = i => { const m = {}; D().s.forEach(x => { if (x.i === i.id) m[x.f] = (m[x.f] || 0) + x.min; }); return m; };
const minDia = (i, f) => porDia(i)[f || ymd()] || 0;
const racha = i => { const m = porDia(i); let f = ymd(), n = 0; if (!m[f]) f = sumar(f, -1); for (; m[f] && n < 4000; f = sumar(f, -1)) n++; return n; };
const practicar = (i, min, tp, nota, f) => { min = Number(min) >= 1 ? clamp(min, 1, 600, 0) : 0; if (!i || !min) return null;   // 0, negativos o texto no son una práctica
  const hoy = ymd(), x = {id: uid(), i: i.id, f: /^\d{4}-\d{2}-\d{2}$/.test(f || "") && f <= hoy ? f : hoy, min, tp: TIPOS[tp] ? tp : "e", c: Date.now()}; x.n = TIPOS[x.tp] + " " + min + " min";
  if (txt(nota, 200)) x.x = txt(nota, 200); D().s.push(x); SB.guardar("idiomas"); return x; };
const semana = i => { const hoy = ymd(), dias = [6, 5, 4, 3, 2, 1, 0].map(k => sumar(hoy, -k)), m = porDia(i), tipos = {};
  D().s.forEach(x => { if (x.i === i.id && x.f >= dias[0] && x.f <= hoy) tipos[x.tp] = (tipos[x.tp] || 0) + x.min; });
  const min = dias.map(f => m[f] || 0); return {dias, min, total: min.reduce((a, b) => a + b, 0), practicados: min.filter(Boolean).length, tipos}; };
const palabra = (i, w, tr, ej) => { w = txt(w, 80); if (!i || !w) return null; if (D().p.some(x => x.i === i.id && norm(x.w) === norm(w))) return false;
  const x = {id: uid(), i: i.id, w, t: txt(tr, 160), c: Date.now()}; if (txt(ej, 200)) x.e = txt(ej, 200); D().p.push(x); SB.guardar("idiomas"); return x; };
const paraTarjetas = i => D().p.filter(x => x.i === i.id && !x.z && x.t);
/* Manda a Tarjetas las palabras con significado que todavía no fueron: arma (o reutiliza) el mazo «Vocabulario de <idioma>». Devuelve cuántas tarjetas nuevas se crearon, o -1 si Tarjetas no está activo. */
const aTarjetas = i => { const T = SB.mods.tarjetas && SB.datos("tarjetas"); if (!T || !i) return -1; const pend = paraTarjetas(i); if (!pend.length) return 0;
  const nom = "Vocabulario de " + i.n; let z = T.z.find(x => x.n === nom); if (!z) { z = {id: uid(), n: nom, m: "", c: Date.now()}; T.z.push(z); }
  const ya = new Set(T.t.filter(x => x.z === z.id).map(x => norm(x.t))), base = Date.now(); let n = 0;
  pend.forEach(x => { x.z = 1; if (ya.has(norm(x.w))) return; ya.add(norm(x.w)); T.t.push({id: uid(), z: z.id, t: x.w, a: x.t + (x.e ? "\n" + x.e : ""), tp: "m", c: base + n}); n++; });
  SB.guardar("tarjetas"); SB.guardar("idiomas"); return n; };
const ajustar = (i, o) => { const n = txt(o.n, 40); if (!i || !n || D().i.some(x => x !== i && norm(x.n) === norm(n))) return false;
  i.n = n; if (NIVELES.includes(o.nv)) i.nv = o.nv; else delete i.nv; i.meta = clamp(o.meta, 5, 240, meta(i)); if (o.av === false) i.av = false; else delete i.av; SB.guardar("idiomas"); return true; };
const borrar = i => { if (!i) return false; D().i = D().i.filter(x => x !== i); D().s = D().s.filter(x => x.i !== i.id); D().p = D().p.filter(x => x.i !== i.id); SB.guardar("idiomas"); return true; };
/* Minutos de práctica de un día entre todos los idiomas (lo usa Retos). */
const minutosDelDia = f => D().s.reduce((a, x) => a + (x.f === f ? x.min : 0), 0);

let sel = "";
const barras = s => `<div style="display:flex;align-items:flex-end;gap:3px;height:64px" role="img" aria-label="Minutos de los últimos 7 días">${s.min.map((m, k) => `<i title="${esc(dmy(s.dias[k]))}: ${m} min" style="flex:1;height:${m ? Math.min(56, 6 + m) : 3}px;border-radius:2px;background:${m ? "#1c3556" : "rgba(128,128,128,.3)"}"></i>`).join("")}</div>`;

function pantalla(el) {
  const I = D().i;
  if (!I.length) { el.innerHTML = `<section class="card"><h3>Idiomas</h3><p class="ayuda">Anotá cuánto practicás un idioma cada día y de qué (escuchar, leer, hablar, escribir, vocabulario, gramática), seguí la racha y guardá las palabras nuevas para pasarlas a Tarjetas.</p>
      <form data-f="nuevo"><input name="n" value="Inglés" maxlength="40" placeholder="Idioma" autocomplete="off" aria-label="Idioma"><button class="pri">Empezar</button></form></section>`;
    return eventos(el, {f: (a, fm) => { if (a === "nuevo") { const x = crear(fm.elements.n && fm.elements.n.value); if (x) sel = x.id; SB.pintar(); } }}); }
  const i = idioma(sel) || I[0]; sel = i.id;
  const hoy = ymd(), mt = meta(i), m = minDia(i, hoy), rc = racha(i), s = semana(i), pals = D().p.filter(x => x.i === i.id).sort((a, b) => b.c - a.c), pend = paraTarjetas(i).length;
  const ses = D().s.filter(x => x.i === i.id).sort((a, b) => a.f < b.f ? 1 : a.f > b.f ? -1 : b.c - a.c).slice(0, 8);
  el.innerHTML = `${I.length > 1 ? `<div class="chips">${I.map(x => `<button type="button" class="chip${x.id === i.id ? " on" : ""}" data-a="sel" data-id="${esc(x.id)}">${esc(x.n)}</button>`).join("")}</div>` : ""}
    <section class="card"><h3>${esc(i.n)}${i.nv ? " · " + esc(i.nv) : ""}</h3>
      <p style="margin:0 0 4px">Hoy: <b>${m}</b> de ${mt} min${m >= mt ? " ✓" : ""}</p><progress value="${Math.min(100, Math.round(100 * m / mt))}" max="100" aria-label="Práctica de hoy"></progress>
      <p class="ayuda">${rc ? "Racha: <b>" + unidades(rc, "día", "días") + "</b> practicando." : "Todavía no hay racha: con practicar hoy ya arranca."}</p>
      <form data-f="practica"><div class="fila-b"><select name="tp" aria-label="Qué practicaste">${Object.keys(TIPOS).map(k => `<option value="${k}">${esc(TIPOS[k])}</option>`).join("")}</select><input type="number" name="min" min="1" max="600" inputmode="numeric" value="10" aria-label="Minutos"></div>
        <input name="x" maxlength="200" placeholder="Qué hiciste (opcional): un podcast, un capítulo, una clase…" autocomplete="off" aria-label="Nota"><button class="pri">Anotar práctica</button></form></section>
    <section class="card"><h3>Esta semana</h3>${barras(s)}<p class="ayuda"><b>${s.total}</b> min en ${s.practicados} de 7 días${Object.keys(s.tipos).length ? " · " + Object.keys(s.tipos).sort((a, b) => s.tipos[b] - s.tipos[a]).map(k => esc(TIPOS[k]) + " " + s.tipos[k]).join(" · ") : ""}</p></section>
    <section class="card"><h3>Palabras y frases</h3>
      <form data-f="palabra"><input name="w" maxlength="80" placeholder="Palabra o frase nueva" autocomplete="off" aria-label="Palabra o frase"><input name="t" maxlength="160" placeholder="Qué significa" autocomplete="off" aria-label="Significado"><input name="e" maxlength="200" placeholder="Ejemplo (opcional)" autocomplete="off" aria-label="Ejemplo"><button>Guardar palabra</button></form>
      ${pals.length ? `<p class="ayuda">${unidades(pals.length, "palabra guardada", "palabras guardadas")}${pend ? " · " + unidades(pend, "lista para Tarjetas", "listas para Tarjetas") : ""}.</p>` : `<p class="vacio">Cuando escuches o leas algo nuevo, guardalo acá.</p>`}
      ${SB.mods.tarjetas && pend ? `<div class="fila-b"><button type="button" data-a="tarjetas">Pasar ${pend} a Tarjetas</button></div>` : ""}
      ${pals.slice(0, 12).map(x => `<div class="fila"><div class="tx"><span><b>${esc(x.w)}</b>${x.t ? " · " + esc(x.t) : ""}</span>${x.e ? `<small>${esc(x.e)}</small>` : ""}${x.z ? `<small>En Tarjetas ✓</small>` : ""}</div><button type="button" class="link" data-a="del-pal" data-id="${esc(x.id)}" aria-label="Borrar ${esc(x.w)}">✕</button></div>`).join("")}</section>
    ${ses.length ? `<section class="card"><h3>Últimas prácticas</h3>${ses.map(x => `<div class="fila"><div class="tx"><span>${esc(TIPOS[x.tp] || "Práctica")} · ${x.min} min</span><small>${esc(dmy(x.f))}${x.x ? " · " + esc(x.x) : ""}</small></div><button type="button" class="link" data-a="del-ses" data-id="${esc(x.id)}" aria-label="Borrar práctica">✕</button></div>`).join("")}</section>` : ""}
    <section class="card"><h3>Ajustes de ${esc(i.n)}</h3><form data-f="ajustes"><input name="n" value="${esc(i.n)}" maxlength="40" aria-label="Nombre del idioma">
      <div class="fila-b"><select name="nv" aria-label="Nivel"><option value="">Nivel (opcional)</option>${NIVELES.map(n => `<option value="${n}"${i.nv === n ? " selected" : ""}>${n}</option>`).join("")}</select><input type="number" name="meta" min="5" max="240" inputmode="numeric" value="${mt}" aria-label="Minutos por día"></div>
      <label class="fila-b"><input type="checkbox" name="av"${i.av === false ? "" : " checked"}> <span>Avisarme si todavía no practiqué hoy</span></label><button>Guardar</button></form>
      <form data-f="nuevo" class="fila-b"><input name="n" maxlength="40" placeholder="Sumar otro idioma (ej: Portugués)" autocomplete="off" aria-label="Otro idioma"><button>Sumar</button></form>
      <button type="button" class="link" data-a="del-idioma">Borrar este idioma y su historial</button></section>`;
  eventos(el, {
    f: (a, fm) => { const e = fm.elements || {}, v = k => e[k] && e[k].value;
      if (a === "nuevo") { const x = crear(v("n")); if (x) sel = x.id; return SB.pintar(); }
      if (a === "practica") { const x = practicar(i, v("min"), v("tp"), v("x")); SB.aviso(x ? "Anotado: " + x.min + " min" : "Poné los minutos"); return SB.pintar(); }
      if (a === "palabra") { const x = palabra(i, v("w"), v("t"), v("e")); if (x === false) SB.aviso("Esa palabra ya está"); return SB.pintar(); }
      if (a === "ajustes") { if (!ajustar(i, {n: v("n"), nv: v("nv"), meta: v("meta"), av: e.av ? !!e.av.checked : true})) SB.aviso("Ese nombre está vacío o ya lo usás"); return SB.pintar(); } },
    a: (a, b) => {
      if (a === "sel") { sel = b.dataset.id; return SB.pintar(); }
      if (a === "tarjetas") { const n = aTarjetas(i); SB.aviso(n < 0 ? "Activá Tarjetas para usar esto" : n ? "Se crearon " + unidades(n, "tarjeta", "tarjetas") : "Esas ya estaban en Tarjetas"); return SB.pintar(); }
      if (a === "del-pal") { D().p = D().p.filter(x => x.id !== b.dataset.id); SB.guardar("idiomas"); return SB.pintar(); }
      if (a === "del-ses") { D().s = D().s.filter(x => x.id !== b.dataset.id); SB.guardar("idiomas"); return SB.pintar(); }
      if (a === "del-idioma") { if (confirm("¿Borrar " + i.n + " con sus prácticas y palabras? Queda 30 días en la Papelera.")) { borrar(i); sel = ""; } return SB.pintar(); } }
  });
}

SB.registrar({
  id: "idiomas", nombre: "Idiomas", icono: "🗣️", esquema: 1, grupo: "est",
  inicial: () => ({i: [], s: [], p: []}), migraciones: {},
  sync: [{k: "i", orden: "asc", t: x => x.c || 0}, {k: "s", orden: "desc", t: x => x.c || 0}, {k: "p", orden: "desc", t: x => x.c || 0}],
  util: {crear, practicar, palabra, aTarjetas, paraTarjetas, ajustar, borrar, minDia, minutosDelDia, racha, semana, meta, porDia, estado: () => ({sel})},
  captura: {etiqueta: "Palabra", guardar: t => { const p = String(t).split(/\s+[-–—]\s+/), i = D().i[0] || crear("Inglés"); palabra(i, p[0], p.slice(1).join(" - ")); }},
  hoy() { const f = ymd(); return D().i.map(i => { const m = minDia(i, f), mt = meta(i), rc = racha(i);
    return {t: "Practicar " + i.n + " (" + mt + " min)", s: (m ? "Llevás " + m + " de " + mt + " min" : "Tu práctica del día") + (rc ? " · racha de " + unidades(rc, "día", "días") : ""), hecho: m >= mt, ir: "#/idiomas"}; }); },
  buscar(q) { const nq = norm(q), out = [];
    D().i.forEach(i => { if (norm(i.n).includes(nq)) out.push({t: i.n, s: "idioma", ir: "#/idiomas"}); });
    D().p.forEach(x => { if (norm([x.w, x.t, x.e].join(" ")).includes(nq)) out.push({t: x.w, s: [(idioma(x.i) || {}).n, x.t].filter(Boolean).join(" · "), ir: "#/idiomas"}); });
    D().s.forEach(x => { if (x.x && norm(x.x).includes(nq)) out.push({t: x.x, s: [(idioma(x.i) || {}).n, dmy(x.f)].filter(Boolean).join(" · "), ir: "#/idiomas"}); });
    return out.slice(0, 12); },
  avisos() { const f = ymd(); return D().i.filter(i => i.av !== false && minDia(i, f) < meta(i)).map(i => { const m = minDia(i, f);
    return {f, t: "Idiomas", c: "Todavía no completaste " + i.n + " hoy" + (m ? " (llevás " + m + " de " + meta(i) + " min)" : "") + (racha(i) ? " · racha de " + unidades(racha(i), "día", "días") : ""), k: "idi-" + i.id, solo: true, bg: true}; }); },
  semana() { if (!D().i.length) return ["Todavía no cargaste ningún idioma."]; return D().i.map(i => { const s = semana(i); return i.n + ": " + s.total + " min en " + s.practicados + " de 7 días (meta " + meta(i) + " min por día)."; }); },
  pantalla
});
})();
