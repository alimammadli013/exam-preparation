// Bütöv imtahanlar: şablonlar, cavab açarının oxunması və yoxlanması. Ekranla əlaqəsi yoxdur.
import { sameValue } from "./exam.js";

const range = (a, b, t) => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, i) => [a + i, t]));
// Tiplər: c = qapalı A–E, t4 = 4 bəndli doğru/yanlış, o = kodlaşdırılan, w = yazılı.
const block = (name, from, coef, alt) => ({ name, from, to: from + 29, types: { ...range(from, from + 21, "c"), ...range(from + 22, from + 26, "o"), ...range(from + 27, from + 29, "w") }, k: 100 / 33, pen: 0.25, coef, ...(alt ? { alt } : {}) });
export const TEMPLATES = {
  bur11: {
    name: "Buraxılış, 10–11-ci sinif (81 sual)", minutes: 180,
    sections: [
      { name: "İngilis dili", from: 1, to: 26, types: { ...range(1, 25, "c"), 4: "t4", 21: "t4", 25: "t4", 26: "w" } },
      { name: "Rus dili", from: 27, to: 56, types: { ...range(27, 41, "c"), ...range(42, 46, "w"), ...range(47, 51, "c"), ...range(52, 56, "w") }, k: 5 / 2, pen: 0 },
      { name: "Riyaziyyat", from: 57, to: 81, types: { ...range(57, 69, "c"), ...range(70, 74, "o"), ...range(75, 81, "w") }, k: 25 / 8, pen: 0 },
    ],
  },
  bur9: {
    name: "Buraxılış, 8–9-cu sinif (81 sual)", minutes: 180,
    sections: [
      { name: "İngilis dili", from: 1, to: 26, types: { ...range(1, 24, "c"), 4: "t4", 25: "o", 26: "w" } },
      { name: "Rus dili", from: 27, to: 56, types: { ...range(27, 54, "c"), 45: "w", 46: "w", 55: "w", 56: "w" }, k: 100 / 34, pen: 0 },
      { name: "Riyaziyyat", from: 57, to: 81, types: { ...range(57, 71, "c"), ...range(72, 77, "o"), ...range(78, 81, "w") }, k: 100 / 29, pen: 0 },
    ],
  },
  blok1: { name: "Blok, I qrup (3 × 30 sual)", minutes: 180, sections: [block("Riyaziyyat", 1, 1.5), block("Fizika", 31, 1.5), block("Kimya", 61, 1, "3"), block("İnformatika", 61, 1, "3")] },
  bos: { name: "Bir fənn (30 sual)", minutes: 60, sections: [block("Fənn", 1, 1)] },
};

const LAT = { А: "A", В: "B", С: "C", Е: "E", Д: "D", Т: "T" };
const lat = (s) => s.replace(/[АВСЕДТ]/g, (c) => LAT[c]);
const LETTERS_ONLY = /^[A-E]$/;

// Bir cavabın yazılışı → {type, a}. Boşdursa null.
export function readAnswer(raw) {
  const s = String(raw).trim().replace(/[,;]$/, ""), u = lat(s.toUpperCase());
  if (!s) return null;
  if (/^[–—\-]$/.test(s)) return { type: "w", a: "" };
  if (s[0] === "*") return { type: "w", a: s.slice(1).trim() };
  if (/^A\s*[–—-]\s*E$/.test(u)) return { type: "c", a: "ABCDE" };
  if (LETTERS_ONLY.test(u)) return { type: "c", a: u };
  if (/^[A-E](\s*[,/]\s*[A-E])+$/.test(u)) return { type: "c", a: u.replace(/[^A-E]/g, "") };
  if (/^[TF]([\s,/]*[TF])+$/.test(u)) { const a = u.replace(/[^TF]/g, ""); return { type: "t" + a.length, a }; }
  return { type: "o", a: s };
}
// Açar mətni: "1:B 2:C 4:TFFT 26:–", "1. A", "1) A", "1 A" və ya sadəcə "BCDA…".
export function parseKey(text, from, to) {
  const out = {}, t = String(text || "").replace(/\u00a0/g, " ").trim();
  if (!t) return out;
  const plain = lat(t.toUpperCase()).replace(/[\s,;]/g, "");
  if (/^[A-E*–-]+$/.test(plain) && !/\d/.test(t)) { [...plain].slice(0, to - from + 1).forEach((c, i) => { const r = readAnswer(c); if (r) out[from + i] = r; }); return out; }
  const marks = [], re = /(^|\s)(\d{1,3})(?:\s*[:)]\s*|\.\s+|\.(?=[A-Za-zА-Яа-я*–—-])|\s+(?=[A-EАВСЕTF*–—-](?:[TFА-Я]*)(?:\s|$)))/g;
  let m, last = from - 1;
  while ((m = re.exec(t))) { const n = +m[2]; if (n > last) { marks.push({ n, at: m.index, end: re.lastIndex }); last = n; } re.lastIndex = Math.max(re.lastIndex - (/\s$/.test(m[0]) ? 1 : 0), m.index + 1); }
  marks.forEach((x, i) => { const r = readAnswer(t.slice(x.end, marks[i + 1]?.at ?? t.length)); if (r && x.n <= to) out[x.n] = r; });
  return out;
}
export const keyText = (key, from, to) => {
  const o = [];
  for (let n = from; n <= to; n++) if (key[n]) o.push(`${n}:${key[n].type === "w" ? (key[n].a ? "*" + key[n].a : "–") : key[n].type === "c" && key[n].a.length > 1 ? (key[n].a === "ABCDE" ? "A–E" : [...key[n].a].join(",")) : key[n].a}`);
  return o.some((x) => x.length > 12) ? o.join("\n") : o.join(" ");
};
// Şablon tipləri + açardan gələn tiplər. Şagirdə yalnız tiplər görünür, cavablar yox.
export function sectionTypes(sec, key) {
  const t = {};
  for (let n = sec.from; n <= sec.to; n++) t[n] = key[n]?.type || sec.types?.[n] || "c";
  return t;
}

export const blankAns = (type, a) => a == null || a === "" || (type[0] === "t" && !/[TF]/.test(a));
// "ok" | "no" | "empty" | "wait" (yazılı, qiymət gözləyir) | "nokey"
export function mark(type, given, key, grade) {
  if (blankAns(type, given)) return "empty";
  if (type === "w") return grade == null ? "wait" : grade >= 0.5 ? "ok" : "no";
  if (!key || key.type !== type) return "nokey";
  if (type === "c") return key.a.includes(given) ? "ok" : "no";
  if (type[0] === "t") return given === key.a ? "ok" : "no";
  if (sameValue(given, key.a)) return "ok";
  // "1,3" kimi açar seçim cavabıdır: "13", "1 3", "1;3" də düzdür. Onluq kəsr üçün açarda nöqtə yazılır: 2.5
  if (/^\d(,\d)+$/.test(key.a)) return String(given).replace(/\D/g, "") === key.a.replace(/\D/g, "") ? "ok" : "no";
  const d = (s) => String(s).toLowerCase().replace(/[\s,.;:–—-]/g, "");
  return !/^[-\d.,/\s]+$/.test(key.a) && d(given) === d(key.a) ? "ok" : "no";
}
export function scoreSection(sec, ans = {}, key = {}, grades = {}) {
  const r = { ok: 0, no: 0, empty: 0, wait: 0, nokey: 0, total: 0, bal: null }; let closed = 0, wrong = 0, coded = 0, written = 0;
  for (let n = sec.from; n <= sec.to; n++) {
    const type = sec.types[n], v = mark(type, ans[n], key[n], grades[n]);
    r.total++; r[v]++;
    if (type === "w") written += blankAns(type, ans[n]) ? 0 : grades[n] || 0;
    else if (type === "o") coded += v === "ok" ? 1 : 0;
    else if (v === "ok") closed++; else if (v === "no") wrong++;
  }
  r.points = closed + coded + written;
  const noKey = Object.entries(sec.types).some(([n, t]) => t !== "w" && !key[n]);
  if (sec.k && !noKey) r.bal = Math.round((Math.max(0, closed - (sec.pen || 0) * wrong) + coded + 2 * written) * sec.k * 10) / 10;
  return r;
}
