/* Módulo Estudio. Datos (esquema 1):
   m materias       {id, n nombre, d días de cursada (0=dom…6=sáb)}
   e evaluaciones   {id, m id de materia, k "parcial"|"final"|"entrega", n título (opcional), f fecha AAAA-MM-DD, nota número o null, h 1 si ya se rindió o entregó}
   (cada materia puede tener st estado "c"|"r"|"a" y co correlativas [ids de materias que hay que aprobar antes])
   s sesiones       {id, m id de materia, f fecha AAAA-MM-DD, min minutos, c creada}
   El reloj en marcha vive en este dispositivo (clave sb_estudio_reloj) y no se sincroniza. Las notas de clase se crean en Notas con la etiqueta #clase #nombre-de-la-materia.
   «Resumir o desarrollar un texto» (1.39.0): ver el bloque de más abajo; no guarda datos propios, solo crea notas con #resumen o #desarrollo. */
(function () {
const {esc, norm, ymd, uid, sumar, dias, dmy, eventos} = SB.u, D = () => SB.datos("estudio");
const TIPO = {parcial: "Parcial", final: "Final", entrega: "Entrega"}, AV = {parcial: [7, 3, 1], final: [7, 3, 1], entrega: [3, 1]};
const NOM = ["D", "L", "M", "M", "J", "V", "S"], ORDEN = [1, 2, 3, 4, 5, 6, 0], RK = "sb_estudio_reloj";
const mat = id => D().m.find(x => x.id === id);
const slug = s => norm(s).replace(/[^a-z0-9_]+/g, "-").replace(/^-+|-+$/g, "") || "materia";
const num = n => String(n).replace(".", ",");
const hm = min => min >= 60 ? Math.floor(min / 60) + " h" + (min % 60 ? " " + (min % 60) + " min" : "") : min + " min";
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, "0"); return p(Math.floor(s / 3600)) + ":" + p(Math.floor(s / 60) % 60) + ":" + p(s % 60); };
const reloj = () => { const r = SB.almacen.leer(RK, null); return r && r.m && r.t0 ? r : null; };
const cuando = (f, h) => { const d = dias(f, h); return d === 0 ? "Hoy" : d === 1 ? "Mañana" : "En " + d + " días"; };
const nomEval = e => TIPO[e.k] + (e.n ? ": " + e.n : "") + (mat(e.m) ? " · " + mat(e.m).n : "");
const sesiones7 = () => { const d = sumar(ymd(), -6); return D().s.filter(x => x.f >= d); };
const promedio = id => { const n = D().e.filter(e => e.m === id && typeof e.nota === "number").map(e => e.nota); return n.length ? {p: n.reduce((a, b) => a + b, 0) / n.length, n: n.length} : null; };
const ST = {"": "Sin cursar", c: "Cursando", r: "Regular", a: "Aprobada"};   // estado de la materia (m.st) y correlativas que hay que aprobar antes (m.co)
const faltan = m => (m.co || []).map(mat).filter(x => x && x.st !== "a");
const estadoHtml = m => { const fl = faltan(m), otras = D().m.filter(o => o.id !== m.id);
  return `<div class="fila-b"><select data-c="st" data-id="${esc(m.id)}" aria-label="Estado de la materia">${Object.keys(ST).map(k => `<option value="${k}"${(m.st || "") === k ? " selected" : ""}>${ST[k]}</option>`).join("")}</select></div>`
    + (!m.st ? `<small>${fl.length ? "🔒 Te falta aprobar: " + esc(fl.map(x => x.n).join(", ")) : "✅ Habilitada para cursar"}</small>` : "")
    + (otras.length ? `<details><summary>Correlativas (${(m.co || []).length})</summary><small>Marcá las que tenés que aprobar antes de esta.</small>${otras.map(o => `<label class="fila"><input type="checkbox" data-c="cor" data-id="${esc(m.id)}" data-o="${esc(o.id)}"${(m.co || []).includes(o.id) ? " checked" : ""}> ${esc(o.n)}</label>`).join("")}</details>` : ""); };
const progreso = () => { const M = D().m, t = M.length, a = M.filter(m => m.st === "a").length, cu = M.filter(m => m.st === "c").length, hab = M.filter(m => !m.st && !faltan(m).length), p = t ? Math.round(100 * a / t) : 0;
  return t ? `<section class="card"><h3>🎓 Avance de la carrera</h3><div style="height:8px;border-radius:4px;background:rgba(128,128,128,.25)"><i style="display:block;height:8px;border-radius:4px;background:#1c3556;width:${p}%"></i></div><p>${a} de ${t} materias aprobadas (${p} %)${cu ? " · " + cu + " cursando" : ""}</p>${hab.length ? `<small>Habilitadas para cursar: ${hab.map(m => esc(m.n)).join(", ")}</small>` : ""}</section>` : ""; };
let tic = 0;   // temporizador que mueve el reloj en pantalla
const guardar = () => SB.guardar("estudio");
const sesion = (m, min, f) => { D().s.unshift({id: uid(), m, f: f || ymd(), min, c: Date.now()}); guardar(); };

/* ======================= Resumir o desarrollar un texto (1.39.0) =======================
   Material de estudio desde .txt, .md, .docx o .pdf (los lectores son los de Tarjetas) o escrito a mano, en cualquier idioma.
   - Resumir sin IA: elige las frases más importantes del propio texto (extractivo; sin diccionarios, así que sirve para cualquier idioma, incluidos los que no separan palabras con espacios).
   - Con IA local (Ajustes → IA local): resume reescribiendo, desarrolla o traduce; los textos largos se hacen por partes y se unen.
   - «Copiar pedido para una IA»: el mismo pedido listo para pegar en una conversación.
   El resultado se puede guardar en Notas (#resumen o #desarrollo, y la etiqueta de la materia si elegiste una). El borrador y el resultado viven en memoria: no se guardan hasta que tocás «Guardar en Notas». */
const MAXTX = 100000, RS_TIT = {resumir: "Resumen", desarrollar: "Desarrollo"}, RS_LARGO = {corto: "Corto", medio: "Medio", largo: "Largo"};
const RS_IDIOMA = [["", "Igual que el texto"], ["español", "Español"], ["inglés", "Inglés"], ["portugués", "Portugués"], ["francés", "Francés"], ["alemán", "Alemán"], ["italiano", "Italiano"]];
const rs = {texto: "", nombre: "", modo: "resumir", largo: "medio", mat: "", idioma: "", res: null, trab: null, msg: "", err: false, cargando: false};
const FIN = ".!?…。！？", CIERRE = "\"'”’»」』）)]", CJK = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u0e00-\u0e7f]/;
/* Oraciones: corta en . ! ? … 。 ！ ？ (no en «3.5» ni «www.sitio.com») y en cada renglón; si lo que sigue empieza en minúscula (etc., p. ej.) se vuelve a unir. */
function oraciones(texto) {
  const out = []; let pi = 0;
  String(texto || "").replace(/\r/g, "").split(/\n+/).forEach(par => {
    par = par.replace(/[\u200b\u00a0]/g, " ").replace(/\s+/g, " ").trim(); if (!par) return; pi++;
    const tr = []; let ini = 0;
    for (let i = 0; i < par.length; i++) {
      if (FIN.indexOf(par[i]) < 0) continue;
      let j = i; while (j + 1 < par.length && FIN.indexOf(par[j + 1]) >= 0) j++;
      while (j + 1 < par.length && CIERRE.indexOf(par[j + 1]) >= 0) j++;
      if (/[。！？]/.test(par[i]) || j + 1 >= par.length || par[j + 1] === " ") { tr.push(par.slice(ini, j + 1).trim()); ini = j + 1; }
      i = j;
    }
    if (par.slice(ini).trim()) tr.push(par.slice(ini).trim());
    tr.forEach(x => { const p = out[out.length - 1]; if (p && p.p === pi && /^\p{Ll}/u.test(x)) p.s += " " + x; else out.push({s: x, p: pi}); });
  });
  return out.map(o => o.s);
}
/* Términos de una oración: palabras sin tildes y acortadas a 6 letras (agrupa «estudio», «estudiar», «estudiantes»); en chino, japonés y tailandés, pares de caracteres. */
function terminos(s) {
  const out = [];
  (String(s).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).forEach(w => {
    if (CJK.test(w)) { const cs = Array.from(w); if (cs.length < 2) out.push(w); else for (let i = 0; i + 1 < cs.length; i++) out.push(cs[i] + cs[i + 1]); return; }
    w = w.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); if (w.length < 3 && !/\d/.test(w)) return;
    out.push(w.length > 6 ? w.slice(0, 6) : w);
  });
  return out;
}
const RS_CUPO = {corto: [0.08, 3, 5], medio: [0.18, 5, 10], largo: [0.3, 8, 20]};
/* Resumen sin IA: puntúa cada oración por cuánto pesan sus términos repetidos en todo el texto (los que están en casi todas las oraciones, como «de» o «the», casi no pesan),
   saltea las que repiten lo ya elegido y devuelve las mejores en el orden original. */
function resumirLocal(texto, largo) {
  const S = oraciones(texto), n = S.length, c = RS_CUPO[largo] || RS_CUPO.medio, k = Math.max(c[1], Math.min(c[2], Math.round(n * c[0])));
  if (n <= k) return {items: S, total: n, igual: true};
  const T = S.map(terminos), tf = new Map(), df = new Map();
  T.forEach(ts => { ts.forEach(t => tf.set(t, (tf.get(t) || 0) + 1)); new Set(ts).forEach(t => df.set(t, (df.get(t) || 0) + 1)); });
  const peso = t => { const f = tf.get(t); return f >= 2 ? (1 + Math.log(f)) * Math.log((n + 1) / df.get(t)) : 0; };
  const sets = T.map(ts => new Set(ts)), pts = T.map((ts, i) => ts.length < 3 ? -1 : [...sets[i]].reduce((a, t) => a + peso(t), 0) / Math.sqrt(ts.length) * (i === 0 ? 1.25 : 1));
  const orden = pts.map((p, i) => i).sort((a, b) => pts[b] - pts[a] || a - b), elegidas = [], rezago = [];
  const parecida = (a, b) => { let comun = 0; sets[a].forEach(t => { if (sets[b].has(t)) comun++; }); return comun / (sets[a].size + sets[b].size - comun || 1) > 0.5; };
  for (const i of orden) { if (elegidas.length >= k) break; if (pts[i] < 0) continue; if (elegidas.some(j => parecida(i, j))) rezago.push(i); else elegidas.push(i); }
  for (const i of rezago) { if (elegidas.length >= k) break; elegidas.push(i); }
  return {items: elegidas.sort((a, b) => a - b).map(i => S[i]), total: n, igual: false};
}
/* Pedidos para la IA y para pegar en cualquier chat. */
const SISTEMA_RS = "Sos un docente que ayuda a estudiar y trabajás con textos en cualquier idioma. Usás solo la información del texto: no inventes datos, cifras, nombres ni citas. Respondés en Markdown, sin saludos ni comentarios sobre lo que hiciste.";
const LARGO_RES = {corto: "un resumen breve: de 3 a 5 viñetas con lo esencial", medio: "un resumen de 6 a 10 viñetas (o dos párrafos cortos) con las ideas principales", largo: "un resumen detallado, con subtítulos «##» por tema y viñetas que conserven las definiciones, fechas, cifras y nombres importantes"};
const LARGO_DES = {corto: "una explicación breve y clara, de unos pocos párrafos", medio: "una explicación completa, ordenada en secciones con subtítulos «##»", largo: "una explicación extensa y profunda, con subtítulos «##», el porqué de cada idea y un ejemplo corto cuando ayude"};
const idiomaDe = id => id ? "Escribí el resultado en " + id + "." : "Escribí el resultado en el mismo idioma del texto (si mezcla idiomas, el que predomine).";
function instruccion(modo, largo, idioma, parte) {
  if (modo === "desarrollar") return "Desarrollá este material de estudio: tomá las ideas, apuntes o viñetas del texto y explicalos con más detalle, en prosa clara. Quiero " + (LARGO_DES[largo] || LARGO_DES.medio) + ". Definí los términos técnicos. Si sumás una explicación o un ejemplo que no está en el texto, marcalo con «(extra)». " + idiomaDe(idioma) + " Respondé en Markdown.";
  if (parte) return "Resumí esta parte de un texto más largo en viñetas, conservando las ideas, definiciones, fechas, cifras y nombres importantes. No agregues nada que no esté. " + idiomaDe("") + " Respondé en Markdown.";
  return "Hacé " + (LARGO_RES[largo] || LARGO_RES.medio) + ". Usá solo lo que dice el texto. " + idiomaDe(idioma) + " Respondé en Markdown.";
}
const pedidoRS = (texto, modo, largo, idioma, tope = 15000) => instruccion(modo, largo, idioma) + "\n\nTexto:\n---\n" + String(texto).slice(0, tope) + (String(texto).length > tope ? "\n[…el resto del texto no entró]" : "");
const limpiarMd = t => String(t || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim().replace(/^```(?:markdown|md)?[ \t]*\n/i, "").replace(/\n```\s*$/, "").trim();
/* Parte un texto largo en trozos de unos n caracteres, cortando en renglones o, si hace falta, en espacios. */
function partir(texto, n) {
  const out = []; let cur = "";
  String(texto || "").replace(/\r/g, "").split("\n").forEach(l => {
    l = l.trim(); if (!l) return;
    while (l.length > n) { let c = l.lastIndexOf(" ", n); if (c < n / 2) c = n; if (cur) { out.push(cur); cur = ""; } out.push(l.slice(0, c)); l = l.slice(c).trim(); }
    if (!l) return; if (cur && cur.length + l.length + 1 > n) { out.push(cur); cur = ""; } cur = cur ? cur + "\n" + l : l;
  });
  if (cur) out.push(cur); const res = [];   // un trozo muy corto se une al anterior en vez de perderse
  out.forEach(c => { if (res.length && c.length < 200) res[res.length - 1] += "\n" + c; else res.push(c); }); return res;
}
/* Con IA local. Resumir: cada parte se resume y, si hubo varias, se unen en un resumen final. Desarrollar: cada parte se desarrolla y se van pegando. */
async function procesarConIA(texto, op) {
  const I = window.SB && SB.ia && SB.ia.disponible() ? SB.ia : null; if (!I) throw new Error("La IA no está activada: activala en Ajustes → IA local.");
  const des = op.modo === "desarrollar", todas = partir(texto, des ? 3000 : 6000), usar = todas.slice(0, des ? 10 : 14), sis = {role: "system", content: SISTEMA_RS}, hay = usar.length > 1;
  const pedir = async (instr, t) => limpiarMd(await I.chat([sis, {role: "user", content: instr + "\n\nTexto:\n" + t}], {signal: op.signal, temperatura: 0.3}));
  const avisar = (i, f) => { if (op.onProgreso) op.onProgreso(i, usar.length, f); }, cancelado = () => op.signal && op.signal.aborted, partes = []; let error = "";
  for (let i = 0; i < usar.length; i++) {
    if (cancelado()) break; avisar(i + 1);
    try { const t = await pedir(instruccion(op.modo, op.largo, op.idioma, !des && hay), usar[i]); if (t) partes.push(t); }
    catch (e) { if (e.tipo === "cancelado") break; if (!partes.length) throw e; error = e.message; break; }
  }
  const base = {partes: usar.length, total: todas.length, error};
  if (!partes.length) return Object.assign(base, {txt: "", cancelado: true});
  if (des || !hay) return Object.assign(base, {txt: partes.join("\n\n")});
  let acc = partes.join("\n\n");
  try {
    avisar(usar.length, "unir");
    for (let r = 0; r < 2 && acc.length > 7000 && !cancelado(); r++) { const m = []; for (const p of partir(acc, 6000)) m.push(await pedir(instruccion("resumir", "medio", "", true), p)); acc = m.join("\n\n"); }
    if (!cancelado()) acc = await pedir(instruccion("resumir", op.largo, op.idioma), acc);
  } catch (e) { if (e.tipo !== "cancelado") base.error = "no pude unir las partes (" + e.message + "): te muestro los resúmenes por separado"; }
  return Object.assign(base, {txt: acc});
}
const portapapeles = txt => (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(txt).then(() => true) : Promise.resolve(false)).catch(() => false);
async function leerArchivoRS(file) {   // los lectores de .docx y .pdf viven en Tarjetas
  const T = SB.mods.tarjetas && SB.mods.tarjetas.util; if (T && T.leerArchivo) return T.leerArchivo(file);
  const nom = file.name || "texto", ext = (nom.split(".").pop() || "").toLowerCase();
  if (["txt", "md", "markdown"].includes(ext) || (file.type || "").startsWith("text/")) return {n: nom, x: await file.text()};
  throw new Error("Para leer .docx o .pdf hace falta el módulo Tarjetas. Pegá el texto o usá un .txt.");
}
const leerRS = fm => { const e = fm.elements; if (!e) return; if (e.x) rs.texto = e.x.value; if (e.k) rs.modo = e.k.value === "desarrollar" ? "desarrollar" : "resumir"; if (e.l && RS_LARGO[e.l.value]) rs.largo = e.l.value; if (e.m) rs.mat = e.m.value; if (e.i) rs.idioma = e.i.value; };
const rsPaso = (i, k, f) => (f === "unir" ? "Uniendo los resúmenes…" : "Parte " + i + " de " + k + "…");
function resumir(fm) {
  leerRS(fm); const texto = rs.texto.trim().slice(0, MAXTX); rs.res = null; rs.err = false; rs.msg = "";
  if (!texto) { rs.err = true; rs.msg = "Elegí un archivo o pegá algún texto primero."; return SB.pintar(); }
  if (!(window.SB && SB.ia && SB.ia.disponible())) {
    if (rs.modo === "desarrollar") { rs.err = true; rs.msg = "Para desarrollar un texto hace falta IA: activá la IA local en Ajustes o tocá «Copiar pedido para una IA» y pegalo en una conversación."; return SB.pintar(); }
    const r = resumirLocal(texto, rs.largo);
    if (r.igual) rs.msg = "El texto ya es corto (" + r.total + (r.total === 1 ? " oración" : " oraciones") + "): no hace falta resumirlo.";
    else rs.res = {txt: r.items.map(x => "- " + x).join("\n"), motor: "local", modo: "resumir", largo: rs.largo, n: r.total, k: r.items.length, nota: ""};
    return SB.pintar();
  }
  const ctrl = new AbortController(), modo = rs.modo, largo = rs.largo; rs.trab = {txt: "Preparando…", ctrl};
  procesarConIA(texto, {modo, largo, idioma: rs.idioma, signal: ctrl.signal, onProgreso: (i, k, f) => { if (rs.trab && rs.trab.ctrl === ctrl) { rs.trab.txt = rsPaso(i, k, f); SB.pintar(); } }})
    .then(r => { rs.trab = null;
      if (r.cancelado) rs.msg = "Cancelado."; else { rs.res = {txt: r.txt, motor: "ia", modo, largo, nota: ""}; rs.err = !!r.error;
        rs.msg = (r.total > r.partes ? "El texto es largo: usé las primeras " + r.partes + " partes de " + r.total + ". " : "") + (r.error ? "Se cortó: " + r.error + "." : ""); }
      SB.pintar(); })
    .catch(e => { rs.trab = null; rs.err = true; rs.msg = e && e.message ? e.message : "No pude generar el resultado."; SB.pintar(); });
  SB.pintar();
}
function archivoRS(n) {
  const f = n.files && n.files[0]; if (!f) return; const fm = n.closest ? n.closest("form") : null; if (fm) leerRS(fm);
  rs.cargando = true; rs.msg = ""; rs.err = false; SB.pintar();
  leerArchivoRS(f).then(r => { rs.cargando = false; rs.nombre = r.n || f.name || "";
    if (!String(r.x || "").trim()) { rs.err = true; rs.msg = "El archivo no tiene texto."; }
    else { rs.res = null; rs.texto = r.x.length > MAXTX ? r.x.slice(0, MAXTX) : r.x; rs.msg = r.x.length > MAXTX ? "El archivo es muy largo: usé los primeros 100.000 caracteres." : ""; }
    SB.pintar(); }).catch(e => { rs.cargando = false; rs.err = true; rs.msg = e && e.message ? e.message : "No pude leer el archivo."; SB.pintar(); });
}
function accionRS(a, b) {
  const fm = b.closest ? b.closest("form") : null; if (fm) leerRS(fm);
  if (a === "rs-cancelar") { if (rs.trab && rs.trab.ctrl) rs.trab.ctrl.abort(); return; }
  if (a === "rs-limpiar") { Object.assign(rs, {texto: "", nombre: "", res: null, msg: "", err: false}); return SB.pintar(); }
  if (a === "rs-descartar") { rs.res = null; return SB.pintar(); }
  if (a === "rs-pedido") { portapapeles(pedidoRS(rs.texto.trim() || "[pegá acá tu texto]", rs.modo, rs.largo, rs.idioma)).then(ok => { rs.err = !ok; rs.msg = ok ? "Pedido copiado. Pegalo en una conversación con la IA que uses (Claude, ChatGPT, etc.)." : "No pude copiar: el navegador no deja usar el portapapeles."; SB.pintar(); }); return; }
  if (a === "rs-copiar" && rs.res) { portapapeles(rs.res.txt).then(ok => SB.aviso(ok ? "Copiado" : "No pude copiar")); return; }
  if (a === "rs-guardar" && rs.res) {
    const N = SB.mods.notas; if (!N || !N.crear) { rs.err = true; rs.msg = "El módulo Notas no está disponible."; return SB.pintar(); }
    const m = mat(rs.mat), tit = (rs.nombre || oraciones(rs.texto)[0] || "texto").replace(/\.(txt|md|markdown|docx|pdf)$/i, "").replace(/\s+/g, " ").trim(), corto = tit.length > 60 ? tit.slice(0, 60).replace(/\s+\S*$/, "") + "…" : tit;
    const n = N.crear(RS_TIT[rs.res.modo] + ": " + corto + "\n#" + (rs.res.modo === "resumir" ? "resumen" : "desarrollo") + (m ? " #" + slug(m.n) : "") + "\n\n" + rs.res.txt); rs.res.nota = n.id; SB.aviso("Guardado en Notas"); return SB.pintar();
  }
}
const rsHtml = M => {
  const hayIA = !!(window.SB && SB.ia && SB.ia.disponible()), des = rs.modo === "desarrollar", sel = (n, ops, v) => `<select name="${n}" data-c="rs-${n === "k" ? "modo" : "campo"}" aria-label="${esc(ops.label)}">${ops.list.map(o => `<option value="${esc(o[0])}"${o[0] === v ? " selected" : ""}>${esc(o[1])}</option>`).join("")}</select>`;
  const r = rs.res, N = SB.mods.notas, md = r ? (N && N.md ? N.md(r.txt) : `<pre>${esc(r.txt)}</pre>`) : "";
  return `<section class="card"><h3>✍️ Resumir o desarrollar un texto</h3>
    <p class="ayuda">Subí tu material de estudio (.txt, .md, .docx o .pdf) o escribilo o pegalo abajo, en el idioma que sea. Se lee en este dispositivo.</p>
    <form data-f="resumir"><label class="btn lsub">＋ Elegir archivo<input type="file" accept=".txt,.md,.markdown,.docx,.pdf,text/plain,application/pdf" hidden data-c="rs-archivo"></label>
      ${rs.cargando ? `<p class="ayuda">Leyendo el archivo…</p>` : rs.nombre ? `<small>📄 ${esc(rs.nombre)}</small>` : ""}
      <textarea name="x" rows="6" placeholder="…o escribí o pegá acá el texto" data-c="rs-texto" aria-label="Texto a resumir o desarrollar">${esc(rs.texto)}</textarea>
      <div class="fila-b">${sel("k", {label: "Qué hacer", list: [["resumir", "Resumir"], ["desarrollar", "Desarrollar"]]}, rs.modo)}${sel("l", {label: "Extensión", list: Object.keys(RS_LARGO).map(k => [k, RS_LARGO[k]])}, rs.largo)}</div>
      <div class="fila-b">${M.length ? sel("m", {label: "Materia (opcional)", list: [["", "Sin materia"]].concat(M.map(m => [m.id, m.n]))}, rs.mat) : ""}${hayIA ? sel("i", {label: "Idioma del resultado", list: RS_IDIOMA}, rs.idioma) : ""}</div>
      <p class="ayuda">${hayIA ? "Con la IA local el resultado se escribe con palabras nuevas y podés elegir el idioma. Revisalo: puede equivocarse." : des ? "Desarrollar necesita IA: activá la IA local en Ajustes o copiá el pedido para una IA." : "Sin IA, el resumen elige las frases más importantes de tu texto, tal cual están escritas. Para que lo reescriba, lo desarrolle o lo traduzca, activá la IA local en Ajustes o copiá el pedido para una IA."}</p>
      <div class="fila-b"><button class="pri"${rs.trab ? " disabled" : ""}>${des ? "Desarrollar" : "Resumir"}</button><button type="button" data-a="rs-pedido">📋 Copiar pedido para una IA</button>${rs.texto || r ? `<button type="button" data-a="rs-limpiar">Limpiar</button>` : ""}</div></form>
    ${rs.trab ? `<p class="ayuda" role="status">⏳ ${esc(rs.trab.txt)}</p><div class="fila-b"><button type="button" data-a="rs-cancelar">Cancelar</button></div>` : ""}
    ${rs.msg ? `<p class="${rs.err ? "sy-err" : "sy-ok"}" role="status">${esc(rs.msg)}</p>` : ""}
    ${r ? `<h3>${r.modo === "resumir" ? "📌 Resumen" : "📖 Desarrollo"} (${RS_LARGO[r.largo].toLowerCase()})</h3><small>${r.motor === "local" ? "Automático, sin IA: " + r.k + " de " + r.n + " oraciones, en el orden del texto." : "Hecho con tu IA local. Revisalo antes de estudiar de ahí."}</small><article class="card md">${md}</article>
      <div class="fila-b">${SB.mods.notas && SB.mods.notas.crear ? (r.nota ? `<a class="btn" href="#/notas/${esc(r.nota)}">📝 Abrir la nota</a>` : `<button class="pri" data-a="rs-guardar">📝 Guardar en Notas</button>`) : ""}<button data-a="rs-copiar">Copiar</button><button data-a="rs-descartar">Descartar</button></div>` : ""}</section>`;
};

SB.registrar({
  id: "estudio", nombre: "Estudio", icono: "🎓", esquema: 1,
  inicial: () => ({m: [], e: [], s: []}), migraciones: {},
  util: {oraciones, terminos, resumirLocal, partir, instruccion, pedidoRS, limpiarMd, procesarConIA, estadoResumen: () => rs},
  sync: [{k: "m", orden: "asc"}, {k: "e", orden: "asc", t: x => Date.parse(x.f) || 0}, {k: "s", orden: "desc", t: x => x.c || 0}],
  hoy() {
    const f = ymd(), dow = new Date(f + "T12:00:00").getDay(), out = [];
    D().m.filter(m => (m.d || []).includes(dow)).forEach(m => out.push({t: "Cursada: " + m.n, s: "Hoy tenés clase", hecho: false, ir: "#/estudio"}));
    D().e.filter(e => !e.h && e.f >= f && dias(e.f, f) <= (e.k === "entrega" ? 3 : 7)).sort((a, b) => a.f < b.f ? -1 : 1).forEach(e => {
      const it = {t: nomEval(e), s: cuando(e.f, f) + " · " + dmy(e.f), hecho: false, ir: "#/estudio"};
      if (e.k === "entrega") it.tocar = () => { e.h = 1; guardar(); };
      out.push(it);
    });
    return out;
  },
  buscar: q => { const n = norm(q);
    return D().m.filter(m => norm(m.n).includes(n)).map(m => ({t: m.n, s: "materia"}))
      .concat(D().e.filter(e => norm((e.n || "") + " " + TIPO[e.k] + " " + ((mat(e.m) || {}).n || "")).includes(n)).map(e => ({t: nomEval(e), s: dmy(e.f) + (e.h ? " · hecho" : "")}))); },
  avisos: () => D().e.filter(e => !e.h && e.f >= ymd()).map(e => ({f: e.f, t: TIPO[e.k] + (mat(e.m) ? " de " + mat(e.m).n : ""), c: e.n || "", k: e.id, av: AV[e.k] || [3, 1], hoy: true})),
  semana() {
    const min = sesiones7().reduce((s, x) => s + (x.min || 0), 0), f = ymd(), prox = D().e.filter(e => !e.h && e.f >= f && dias(e.f, f) <= 7).length;
    return [min ? "Estudiaste " + hm(min) + " en los últimos 7 días." : "No cargaste sesiones de estudio esta semana.", prox ? prox + (prox === 1 ? " evaluación o entrega" : " evaluaciones o entregas") + " en los próximos 7 días." : "Nada para rendir o entregar en los próximos 7 días."];
  },
  pantalla(el) {
    const f = ymd(), M = D().m, r = reloj(), tipoSel = `<select name="k" aria-label="Tipo">${Object.keys(TIPO).map(k => `<option value="${k}">${TIPO[k]}</option>`).join("")}</select>`, matSel = (n, sel) => `<select name="${n}" aria-label="Materia" required>${M.map(m => `<option value="${esc(m.id)}"${m.id === sel ? " selected" : ""}>${esc(m.n)}</option>`).join("")}</select>`;
    const pend = D().e.filter(e => !e.h).sort((a, b) => a.f < b.f ? -1 : 1), hechas = D().e.filter(e => e.h).sort((a, b) => a.f < b.f ? 1 : -1).slice(0, 6);
    const notaIn = e => `<input type="number" step="0.01" min="0" max="10" inputmode="decimal" placeholder="Nota" value="${typeof e.nota === "number" ? e.nota : ""}" data-c="nota" data-id="${esc(e.id)}" aria-label="Nota" style="width:84px;margin:0">`;
    const filaE = e => `<div class="fila"><button class="chk${e.h ? " on" : ""}" data-a="eok" data-id="${esc(e.id)}" aria-label="${e.h ? "Deshacer" : "Marcar como hecho"}">${e.h ? "✓" : ""}</button><div class="tx${e.h ? " hecha" : ""}"><span>${esc(nomEval(e))}</span><small>${esc(dmy(e.f))}${!e.h && e.f >= f ? " · " + cuando(e.f, f).toLowerCase() : !e.h ? " · venció hace " + dias(f, e.f) + (dias(f, e.f) === 1 ? " día" : " días") : ""}</small></div>${notaIn(e)}<button class="x" data-a="edel" data-id="${esc(e.id)}" aria-label="Borrar">✕</button></div>`;
    const sem = sesiones7(), minSem = id => sem.filter(x => x.m === id).reduce((s, x) => s + (x.min || 0), 0);
    const clases = m => SB.mods.notas && SB.mods.notas.porEtiqueta ? SB.mods.notas.porEtiqueta(slug(m.n)).slice(0, 5) : [];
    const tarjeta = m => { const pr = promedio(m.id), cl = clases(m);
      return `<section class="card"><div class="fila"><div class="tx"><span><b>${esc(m.n)}</b></span><small>${ORDEN.filter(d => (m.d || []).includes(d)).map(d => NOM[d]).join(" ") || "sin días de cursada"} · ${minSem(m.id) ? hm(minSem(m.id)) + " esta semana" : "sin estudio esta semana"}${pr ? " · promedio " + num(Math.round(pr.p * 100) / 100) + " (" + pr.n + ")" : ""}</small></div><button class="x" data-a="mdel" data-id="${esc(m.id)}" aria-label="Borrar materia">✕</button></div>
        ${estadoHtml(m)}
        ${cl.map(n => `<a class="item" href="#/notas/${esc(n.id)}">📝 ${esc(SB.mods.notas.titulo(n.x))}</a>`).join("")}
        ${SB.mods.notas && SB.mods.notas.crear ? `<div class="fila-b"><button data-a="clase" data-id="${esc(m.id)}">📝 Nota de clase</button></div>` : ""}</section>`; };
    el.innerHTML = `<section class="card"><h3>⏱️ Sesión de estudio</h3>
      ${r ? `<div class="reloj" id="rl">${hms(Date.now() - r.t0)}</div><p class="centro">${esc((mat(r.m) || {n: "Materia borrada"}).n)}</p><div class="fila-b"><button class="pri" data-a="parar">Parar y guardar</button><button data-a="descartar">Descartar</button></div>`
        : M.length ? `<form data-f="iniciar"><div class="fila-b">${matSel("m")}<button class="pri" style="width:auto;margin:0">▶ Iniciar</button></div></form>
          <details><summary>Cargar una sesión a mano</summary><form data-f="manual">${matSel("m")}<div class="fila-b"><input type="number" name="min" min="1" max="1440" placeholder="Minutos" required><input type="date" name="f" value="${f}" aria-label="Fecha"></div><button class="pri">Guardar sesión</button></form></details>`
        : `<p class="ayuda">Cargá una materia para medir tu tiempo de estudio.</p>`}
      <small>Últimos 7 días: ${sem.length ? hm(sem.reduce((s, x) => s + (x.min || 0), 0)) + " en " + sem.length + (sem.length === 1 ? " sesión" : " sesiones") : "sin sesiones"}.</small></section>
      <section class="card"><h3>📅 Parciales, finales y entregas</h3>${pend.length ? pend.map(filaE).join("") : `<p class="ayuda">Nada pendiente.</p>`}
      ${hechas.length ? `<details><summary>Hechas hace poco</summary>${hechas.map(filaE).join("")}</details>` : ""}
      ${M.length ? `<details><summary>Agregar evaluación o entrega</summary><form data-f="eval"><div class="fila-b">${tipoSel}${matSel("m")}</div><input name="n" placeholder="Título (opcional, ej: Unidades 1 a 3)" autocomplete="off"><input type="date" name="f" required aria-label="Fecha"><button class="pri">Agregar</button></form></details>` : ""}</section>
      ${rsHtml(M)}${progreso()}<h3>Materias</h3>${M.length ? M.map(tarjeta).join("") : `<p class="vacio">Todavía no cargaste materias.</p>`}
      <form data-f="materia"><input name="n" placeholder="Nueva materia (ej: Álgebra)" required autocomplete="off"><div class="chips">${ORDEN.map(d => `<label class="chip off"><input type="checkbox" name="d" value="${d}" hidden><span>${NOM[d]}</span></label>`).join("")}</div><small>Los días de cursada aparecen en Hoy.</small><button class="pri">Agregar materia</button></form>`;
    el.querySelectorAll(".chips label input").forEach(i => { i.onchange = () => i.parentNode.classList.toggle("off", !i.checked); });
    clearInterval(tic);
    if (r) tic = setInterval(() => { const n = document.getElementById("rl"); if (!n) return clearInterval(tic); n.textContent = hms(Date.now() - r.t0); }, 1000);
    eventos(el, {
      f: (a, fm) => {
        if (a === "resumir") return resumir(fm);
        if (a === "materia") { const n = fm.n.value.trim(); if (!n) return; D().m.push({id: uid(), n, d: [...fm.querySelectorAll("input[name=d]:checked")].map(i => +i.value)}); guardar(); }
        else if (a === "iniciar") { if (!fm.m.value) return; SB.almacen.poner(RK, {m: fm.m.value, t0: Date.now()}); }
        else if (a === "manual") { const min = Math.round(+fm.min.value); if (!fm.m.value || !(min > 0)) return; sesion(fm.m.value, min, fm.f.value || f); SB.aviso("Sesión guardada"); }
        else if (a === "eval") { if (!fm.m.value || !fm.f.value) return; D().e.push({id: uid(), m: fm.m.value, k: TIPO[fm.k.value] ? fm.k.value : "parcial", n: fm.n.value.trim(), f: fm.f.value, nota: null, h: 0}); guardar(); }
        SB.pintar();
      },
      c: (a, n) => {
        if (a === "rs-archivo") return archivoRS(n);
        if (a.slice(0, 3) === "rs-") { const fm = n.closest ? n.closest("form") : null; if (fm) leerRS(fm); return a === "rs-modo" ? SB.pintar() : undefined; }
        if (a === "st" || a === "cor") { const m = mat(n.dataset.id); if (!m) return; if (a === "st") { if (n.value) m.st = n.value; else delete m.st; } else { const co = new Set(m.co || []); if (n.checked) co.add(n.dataset.o); else co.delete(n.dataset.o); if (co.size) m.co = [...co]; else delete m.co; } guardar(); return a === "st" ? SB.pintar() : undefined; }
        if (a !== "nota") return; const e = D().e.find(x => x.id === n.dataset.id); if (!e) return; const v = parseFloat(String(n.value).replace(",", ".")); e.nota = isFinite(v) ? v : null; guardar(); SB.pintar(); },
      a: (a, b) => {
        if (a.slice(0, 3) === "rs-") return accionRS(a, b);
        if (a === "parar") { const x = reloj(); SB.almacen.quitar(RK); if (x) { const min = Math.max(1, Math.round((Date.now() - x.t0) / 60000)); if (mat(x.m)) sesion(x.m, min); SB.aviso("Sesión guardada: " + hm(min)); } return SB.pintar(); }
        if (a === "descartar") { if (confirm("¿Descartar esta sesión sin guardarla?")) SB.almacen.quitar(RK); return SB.pintar(); }
        if (a === "clase") { const m = mat(b.dataset.id); if (!m) return; const n = SB.mods.notas.crear("Clase: " + m.n + "\n#clase #" + slug(m.n) + "\n\n**Fecha:** " + new Date().toLocaleDateString("es-AR") + "\n\n## Temas\n- \n\n## Apuntes\n\n\n## Para repasar\n- [ ] \n\n## Dudas\n- "); location.hash = "#/notas/" + n.id + "/e"; return; }
        if (a === "eok") { const e = D().e.find(x => x.id === b.dataset.id); if (e) { e.h = e.h ? 0 : 1; guardar(); } }
        else if (a === "edel") { const e = D().e.find(x => x.id === b.dataset.id); if (e && confirm("¿Borrar «" + nomEval(e) + "»?")) { D().e = D().e.filter(x => x !== e); guardar(); } }
        else if (a === "mdel") { const m = mat(b.dataset.id); if (m && confirm("¿Borrar «" + m.n + "» con sus evaluaciones y sesiones? Las notas de clase quedan en Notas.")) { D().m = D().m.filter(x => x !== m); D().m.forEach(o => { if (o.co) { o.co = o.co.filter(i => i !== m.id); if (!o.co.length) delete o.co; } }); D().e = D().e.filter(x => x.m !== m.id); D().s = D().s.filter(x => x.m !== m.id); guardar(); } }
        SB.pintar();
      }
    });
  }
});
})();
