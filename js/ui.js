// Kiçik ekran köməkçiləri.
export const $ = (sel, root = document) => root.querySelector(sel);
export const app = $("#app");
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// $...$ arasındakı mətn düstur kimi göstərilir (LaTeX).
export const rich = (s) => String(s ?? "").split(/(\$[^$\n]+\$)/).map((p) =>
  /^\$[^$\n]+\$$/.test(p) ? `<span class="tex">${esc(p.slice(1, -1))}</span>` : esc(p)).join("");

let katex;
export async function typeset(root = document) {
  const els = [...root.querySelectorAll(".tex:not([data-ok])")];
  if (!els.length) return;
  katex ??= Promise.all([
    import("../vendor/katex/katex.mjs"),
    new Promise((ok) => {
      const l = Object.assign(document.createElement("link"), { rel: "stylesheet", href: "vendor/katex/katex.min.css", onload: ok, onerror: ok });
      document.head.append(l);
    }),
  ]).then(([m]) => m.default);
  const K = await katex;
  for (const el of els) { el.dataset.ok = 1; K.render(el.textContent, el, { throwOnError: false }); }
}

let tid;
export function toast(text, ms = 4000) {
  $("#toast").textContent = text;
  clearTimeout(tid);
  tid = setTimeout(() => ($("#toast").textContent = ""), ms);
}
export function ask(title, text, yes = "Bəli") {
  const d = $("#dlg");
  $("#dTitle").textContent = title; $("#dText").textContent = text; $("#dYes").textContent = yes;
  return new Promise((done) => {
    let v = false;
    $("#dYes").onclick = () => { v = true; d.close(); };
    $("#dNo").onclick = () => d.close();
    d.onclose = () => done(v);
    d.showModal();
  });
}
export const fmtTime = (s) => (s >= 3600 ? Math.floor(s / 3600) + ":" : "") + String(Math.floor(s / 60) % 60).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
const MONTHS = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"];
export const fmtDate = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
// Yazı gözləməsi: internet yoxdursa, yazı növbədə qalır və sonra göndərilir.
export async function saving(promise) {
  let slow;
  const late = new Promise((ok) => (slow = setTimeout(() => ok("late"), 8000)));
  try {
    const r = await Promise.race([promise, late]);
    if (r === "late") toast("İnternet zəifdir. Bağlantı bərpa olunanda göndəriləcək.");
    return true;
  } catch (e) {
    console.error(e);
    toast(e.code === "permission-denied" ? "Buna icazən yoxdur." : "Yadda saxlamaq alınmadı. Yenidən cəhd et.");
    return false;
  } finally { clearTimeout(slow); }
}
