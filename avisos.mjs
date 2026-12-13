// Copia de avisosPendientes de sw.js (una prueba controla que den lo mismo).
const ymdL = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export function avisosPendientes(eventos, ahora, avisados, visible) {
  const hoy = ymdL(ahora), man = ymdL(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1)), ya = new Set(avisados), out = [];
  (eventos || []).forEach(e => {
    if (e.bg && visible) return;
    const k = e.k ? "|" + e.k : "";
    if (Array.isArray(e.av) && e.av.length) {         // avisos con anticipación (feriados): por ejemplo 7, 3 y 1 día antes; si un día no se abrió la app, se avisa al abrirla
      const [a, m, d] = String(e.f).split("-").map(Number), dias = Math.round((new Date(a, m - 1, d) - new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())) / 864e5);
      if (e.hoy && dias === 0) { const kh = e.f + "|" + e.t + k + "|hoy"; if (!ya.has(kh)) out.push({key: kh, titulo: "Hoy: " + e.t, cuerpo: e.c || ""}); return; }
      const n = e.av.filter(x => dias >= 1 && dias <= x).sort((x, y) => x - y)[0]; if (!n) return;
      const key = e.f + "|" + e.t + k + "|antes" + n; if (ya.has(key)) return;
      out.push({key, titulo: (dias === 1 ? "Mañana: " : "En " + dias + " días: ") + e.t, cuerpo: e.c || ""}); return;
    }
    const cuando = e.f === hoy ? "hoy" : e.f === man ? "man" : "";
    if (!cuando || (e.solo && cuando !== "hoy")) return;
    const key = e.f + "|" + e.t + k + "|" + cuando; if (ya.has(key)) return;
    out.push({key, titulo: (cuando === "hoy" ? "Hoy: " : "Mañana: ") + e.t, cuerpo: e.c || ""});
  });
  return out;
}
