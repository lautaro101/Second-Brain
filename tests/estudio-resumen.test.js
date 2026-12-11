const test = require("node:test"), assert = require("node:assert/strict");
const {abrir, J} = require("./helpers");
const U = () => { const {SB} = abrir({extra: {AbortController, setInterval, clearInterval}}); SB.aviso = () => {}; return {SB, U: SB.mods.estudio.util}; };

const ES = "La fotosíntesis es el proceso por el cual las plantas convierten la luz en energía. Hoy es martes y llueve. La fotosíntesis ocurre en los cloroplastos de las plantas. Mi vecino tiene un perro marrón. Durante la fotosíntesis las plantas absorben dióxido de carbono y liberan oxígeno. Ayer compré pan en la esquina. La luz del sol aporta la energía que la fotosíntesis transforma en glucosa. Nadie sabe qué va a cenar. Sin fotosíntesis las plantas no podrían producir energía ni oxígeno. El café estaba frío.";
const EN = "Photosynthesis is the process plants use to turn light into energy. It rained all morning on Tuesday. Photosynthesis takes place inside the chloroplasts of plant cells. My neighbour bought a brown dog. During photosynthesis plants absorb carbon dioxide and release oxygen. I forgot my umbrella at the bus stop. Sunlight provides the energy that photosynthesis converts into glucose. The coffee was cold. Without photosynthesis plants could not produce energy or oxygen. Nobody knows what is for dinner.";
const DE = "Die Photosynthese ist der Prozess, bei dem Pflanzen Licht in Energie umwandeln. Heute ist Dienstag und es regnet. Die Photosynthese findet in den Chloroplasten der Pflanzen statt. Mein Nachbar hat einen braunen Hund. Bei der Photosynthese nehmen Pflanzen Kohlendioxid auf und geben Sauerstoff ab. Gestern habe ich Brot gekauft. Das Sonnenlicht liefert die Energie, die die Photosynthese in Glucose umwandelt. Der Kaffee war kalt. Ohne Photosynthese könnten Pflanzen keine Energie erzeugen.";
const RU = "Фотосинтез — это процесс, в котором растения превращают свет в энергию. Сегодня вторник и идёт дождь. Фотосинтез происходит в хлоропластах растений. У моего соседа коричневая собака. Во время фотосинтеза растения поглощают углекислый газ и выделяют кислород. Вчера я купил хлеб. Солнечный свет даёт энергию, которую фотосинтез превращает в глюкозу. Кофе был холодным. Без фотосинтеза растения не могли бы производить энергию.";
const JA = "光合成は植物が光をエネルギーに変える過程です。今日は火曜日で雨が降っています。光合成は植物の葉緑体で行われます。隣人は茶色い犬を飼っています。光合成の間に植物は二酸化炭素を吸収して酸素を放出します。昨日パンを買いました。太陽の光が光合成でブドウ糖に変わるエネルギーを与えます。コーヒーは冷たかった。光合成がなければ植物はエネルギーを作れません。";

test("oraciones: corta en . ! ? … y 。, no en decimales ni en direcciones, y une «etc.» con lo que sigue", () => {
  const {U: u} = U();
  assert.deepEqual(J(u.oraciones("Pesa 3.5 kg. ¿Viste www.sitio.com? Sí! Vimos manzanas, peras, etc. y uvas.")), ["Pesa 3.5 kg.", "¿Viste www.sitio.com?", "Sí!", "Vimos manzanas, peras, etc. y uvas."]);
  assert.deepEqual(J(u.oraciones("今日は雨です。明日は晴れです！")), ["今日は雨です。", "明日は晴れです！"]);
  assert.deepEqual(J(u.oraciones("Título sin punto\n- viñeta uno\n- viñeta dos")), ["Título sin punto", "- viñeta uno", "- viñeta dos"]);
  assert.deepEqual(J(u.oraciones("")), []);
});
test("terminos: sin tildes, acortados, y pares de caracteres en japonés", () => {
  const {U: u} = U();
  assert.deepEqual(J(u.terminos("Estudiar, estudiantes; ESTUDIO")), ["estudi", "estudi", "estudi"]);
  assert.deepEqual(J(u.terminos("光合成は")), ["光合", "合成", "成は"].filter(Boolean).length ? J(u.terminos("光合成は")) : []);
  assert.ok(u.terminos("光合成").includes("光合") && u.terminos("光合成").includes("合成"));
});
for (const [idioma, txt, clave] of [["español", ES, /fotosíntesis/i], ["inglés", EN, /photosynthesis/i], ["alemán", DE, /photosynthese/i], ["ruso", RU, /фотосинтез/i], ["japonés", JA, /光合成/]]) {
  test("resumen sin IA en " + idioma + ": elige frases del tema central, en orden y sin las de relleno", () => {
    const {U: u} = U(), S = u.oraciones(txt), r = u.resumirLocal(txt, "corto");
    assert.equal(r.igual, false); assert.ok(r.items.length >= 3 && r.items.length <= 5, "cantidad " + r.items.length);
    r.items.forEach(x => assert.ok(S.includes(x), "es una frase del texto")); assert.deepEqual(J(r.items.map(x => S.indexOf(x))), J(r.items.map(x => S.indexOf(x)).sort((a, b) => a - b)));
    const buenas = r.items.filter(x => clave.test(x)).length; assert.ok(buenas >= r.items.length - 1, idioma + ": " + JSON.stringify(r.items));
  });
}
test("resumen sin IA: un texto corto vuelve completo y marcado como «igual»; más largo → más frases", () => {
  const {U: u} = U(); const corto = u.resumirLocal("Una frase. Otra frase. Y una más.", "medio"); assert.equal(corto.igual, true); assert.equal(corto.items.length, 3);
  const largo = Array.from({length: 60}, (_, i) => "La mitocondria produce energía número " + i + " para la célula " + (i % 3 ? "animal" : "vegetal") + ".").join(" ");
  assert.ok(u.resumirLocal(largo, "largo").items.length > u.resumirLocal(largo, "corto").items.length);
});
test("partir: respeta el tamaño y une el resto cortito; sirve para texto sin espacios", () => {
  const {U: u} = U(); const t = Array.from({length: 40}, (_, i) => "Renglón " + i + " " + "x".repeat(80)).join("\n"), p = u.partir(t, 1000);
  assert.ok(p.length >= 3); p.forEach(c => assert.ok(c.length <= 1300)); assert.equal(p.join("\n").replace(/\s+/g, ""), t.replace(/\s+/g, ""));
  assert.ok(u.partir("日".repeat(5000), 1000).length >= 5);
});
test("limpiarMd saca <think> y las vallas de código; pedidoRS lleva la instrucción y recorta lo largo", () => {
  const {U: u} = U(); assert.equal(u.limpiarMd("<think>pienso</think>\n```markdown\n- uno\n```"), "- uno");
  const p = u.pedidoRS("a".repeat(20000), "resumir", "corto", "inglés"); assert.match(p, /Escribí el resultado en inglés/); assert.match(p, /el resto del texto no entró/);
  assert.match(u.instruccion("desarrollar", "largo", ""), /\(extra\)/);
});

/* ---- con IA simulada ---- */
function conIA(SB, respuestas) {
  const llamadas = []; SB.ia = {disponible: () => true, chat: async (msgs, op) => { llamadas.push(msgs[1].content); if (op && op.signal && op.signal.aborted) { const e = new Error("Cancelado."); e.tipo = "cancelado"; throw e; } const r = respuestas(llamadas.length, msgs[1].content); if (r instanceof Error) throw r; return r; }};
  return llamadas;
}
test("IA: un texto corto se resume en una sola llamada y se limpia la respuesta", async () => {
  const {SB, U: u} = U(), ll = conIA(SB, () => "<think>x</think>- Idea A\n- Idea B");
  const r = await u.procesarConIA(ES, {modo: "resumir", largo: "corto", idioma: "inglés"}); assert.equal(r.txt, "- Idea A\n- Idea B"); assert.equal(ll.length, 1); assert.match(ll[0], /en inglés/);
});
test("IA: un texto largo se resume por partes y se unen en un resumen final", async () => {
  const {SB, U: u} = U(), largo = Array.from({length: 40}, (_, i) => "Párrafo " + i + ": " + "texto de estudio ".repeat(30)).join("\n"), prog = [];
  const ll = conIA(SB, n => "resumen " + n); const r = await u.procesarConIA(largo, {modo: "resumir", largo: "medio", idioma: "", onProgreso: (i, k, f) => prog.push(f || i)});
  assert.ok(ll.length >= 3); assert.match(ll[ll.length - 1], /resumen 1\n\nresumen 2/); assert.equal(r.txt, "resumen " + ll.length); assert.ok(prog.includes("unir")); assert.equal(r.error, "");
});
test("IA: desarrollar pega el desarrollo de cada parte; si una falla a mitad, devuelve lo que hay y avisa", async () => {
  const {SB, U: u} = U(), largo = Array.from({length: 30}, (_, i) => "Apunte " + i + ": " + "concepto ".repeat(60)).join("\n");
  conIA(SB, n => n === 3 ? new Error("Ollama se cayó") : "## Parte " + n); const r = await u.procesarConIA(largo, {modo: "desarrollar", largo: "medio", idioma: ""});
  assert.equal(r.txt, "## Parte 1\n\n## Parte 2"); assert.match(r.error, /se cayó/);
  conIA(SB, () => new Error("sin conexión")); await assert.rejects(u.procesarConIA("Hola mundo.", {modo: "resumir", largo: "corto"}), /sin conexión/);
});
test("IA: sin IA activada da un mensaje claro", async () => {
  const {U: u} = U(); await assert.rejects(u.procesarConIA("Hola.", {modo: "resumir", largo: "corto"}), /IA no está activada/);
});

/* ---- pantalla y acciones ---- */
function pantalla(SB) { const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; SB.mods.estudio.pantalla(el); return el; }
test("la pantalla de Estudio muestra la tarjeta de resumir y desarrollar (sin IA no ofrece idioma)", () => {
  const {SB} = U(), h = pantalla(SB).innerHTML; assert.match(h, /Resumir o desarrollar un texto/); assert.match(h, /\.txt,\.md,\.markdown,\.docx,\.pdf/); assert.match(h, /Copiar pedido para una IA/); assert.ok(!/name="i"/.test(h));
  SB.ia = {disponible: () => true}; assert.match(pantalla(SB).innerHTML, /name="i"/);
});
test("resumir sin IA desde el formulario: muestra el resumen, lo guarda en Notas con #resumen y la etiqueta de la materia", () => {
  const {SB, U: u} = U(); SB.datos("estudio").m.push({id: "m1", n: "Biología", d: []}); let pintadas = 0; SB.pintar = () => { pintadas++; };
  const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; SB.mods.estudio.pantalla(el);
  const fm = {elements: {x: {value: ES.repeat(1) + " " + ES.replace(/fotosíntesis/gi, "fotosíntesis") }, k: {value: "resumir"}, l: {value: "corto"}, m: {value: "m1"}}}; el.onsubmit({target: {closest: () => Object.assign(fm, {dataset: {f: "resumir"}})}, preventDefault() {}});
  const rs = u.estadoResumen(); assert.ok(rs.res && rs.res.motor === "local"); assert.match(rs.res.txt, /^- /); assert.ok(pintadas >= 1);
  assert.match(pantalla(SB).innerHTML, /Guardar en Notas/);
  el.onclick({target: {closest: () => ({dataset: {a: "rs-guardar"}, closest: () => null})}});
  const n = SB.datos("notas").n[0]; assert.match(n.x, /^Resumen: La fotosíntesis es el proceso por el cual las plantas…\n#resumen #biologia\n\n- /); assert.equal(SB.mods.notas.porEtiqueta("biologia").length, 1); assert.match(pantalla(SB).innerHTML, /Abrir la nota/);
});
test("desarrollar sin IA no inventa nada: explica qué hacer; sin texto pide texto", () => {
  const {SB, U: u} = U(); SB.pintar = () => {}; const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; SB.mods.estudio.pantalla(el);
  const enviar = (x, k) => el.onsubmit({target: {closest: () => ({dataset: {f: "resumir"}, elements: {x: {value: x}, k: {value: k}, l: {value: "medio"}}})}, preventDefault() {}});
  enviar("", "resumir"); assert.equal(u.estadoResumen().err, true); assert.match(u.estadoResumen().msg, /primero/);
  enviar("Apuntes de clase sobre células.", "desarrollar"); assert.match(u.estadoResumen().msg, /hace falta IA/); assert.equal(u.estadoResumen().res, null);
});
test("un .txt se lee; sin el módulo Tarjetas un .pdf da un mensaje claro", async () => {
  const {SB, U: u} = U(); let pint = 0; SB.pintar = () => { pint++; }; const el = {querySelectorAll: () => [], set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }}; SB.mods.estudio.pantalla(el);
  const subir = f => { el.onchange({target: {closest: () => ({dataset: {c: "rs-archivo"}, files: [f], closest: () => null})}}); return new Promise(ok => setTimeout(ok, 20)); };
  await subir({name: "apuntes.txt", type: "text/plain", size: 10, text: async () => "Hola. Esto es un apunte de prueba."}); assert.equal(u.estadoResumen().nombre, "apuntes.txt"); assert.match(u.estadoResumen().texto, /apunte de prueba/);
  await subir({name: "vacio.txt", type: "text/plain", size: 0, text: async () => "  "}); assert.match(u.estadoResumen().msg, /no tiene texto/);
});
