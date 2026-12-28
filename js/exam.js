// İmtahan məntiqi: test yığmaq, cavabı yoxlamaq, bal hesablamaq. Ekranla əlaqəsi yoxdur.

export const MAX_Q = 30;
export const LETTERS = "ABCDEFGH";
export const TYPES = {
  closed: "Qapalı (A–E)",
  num: "Kodlaşdırılan: hesablama",
  multi: "Kodlaşdırılan: seçim",
  match: "Kodlaşdırılan: uyğunluq",
  written: "Yazılı",
};
export const KINDS = { closed: "Qapalı", coded: "Kodlaşdırılan", written: "Yazılı" };
export const kindOf = (type) => (type === "closed" || type === "written" ? type : "coded");

// Hər bölmə: text = hansı növ mətnə bağlıdır ("" = mətnsiz), parts = tip və say.
export const MODELS = {
  blok: {
    name: "Qəbul imtahanı (II mərhələ)", minutes: 60, penalty: 0.25, max: 33,
    sections: [{ text: "", parts: [["closed", 22], ["coded", 5], ["written", 3]] }],
  },
  dil30: {
    name: "Xarici dil, 30 tapşırıq (2026 modeli)", minutes: 60, penalty: 0, max: 37,
    sections: [
      { text: "listen", parts: [["closed", 3], ["written", 3]] },
      { text: "", parts: [["closed", 16]] },
      { text: "read", parts: [["closed", 4], ["written", 4]] },
    ],
  },
  dil26: {
    name: "Xarici dil, 26 tapşırıq (2027 modeli)", minutes: 60, penalty: 0, max: null,
    sections: [
      { text: "listen", parts: [["closed|coded", 4]] },
      { text: "", parts: [["closed", 13]] },
      { text: "read", parts: [["closed|coded", 4]] },
      { text: "read", parts: [["closed|coded", 4]] },
      { text: "", parts: [["written", 1]] },
    ],
  },
};
export const modelSize = (m) => m.sections.reduce((n, s) => n + s.parts.reduce((k, p) => k + p[1], 0), 0);

export function shuffle(list, rnd = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const partLabel = (sec, kinds) => {
  const where = { listen: "dinləmə", read: "oxu mətni" }[sec.text];
  const kind = kinds.split("|").map((k) => KINDS[k].toLocaleLowerCase("az")).join(" / ");
  return where ? `${where}: ${kind}` : kind;
};

// Ümumi test. Bazada çatışmayan tip başqa tiplə əvəz olunmur, `parts`-da göstərilir.
export function buildExam(model, questions, texts, rnd = Math.random) {
  const kindById = Object.fromEntries(texts.map((t) => [t.id, t.kind]));
  const used = new Set(), usedTexts = new Set(), ids = [], parts = [];
  for (const sec of model.sections) {
    let pool;
    if (!sec.text) pool = questions.filter((q) => !q.textId || !kindById[q.textId]);
    else {
      // Tələbi ən yaxşı ödəyən mətnlərdən təsadüfi birini götür.
      const scored = shuffle(texts.filter((t) => t.kind === sec.text && !usedTexts.has(t.id)), rnd).map((t) => {
        const own = questions.filter((q) => q.textId === t.id);
        const fit = sec.parts.reduce((n, [k, need]) =>
          n + Math.min(need, own.filter((q) => k.split("|").includes(kindOf(q.type))).length), 0);
        return { t, own, fit };
      }).filter((x) => x.fit > 0).sort((a, b) => b.fit - a.fit);
      if (scored[0]) usedTexts.add(scored[0].t.id);
      pool = scored[0]?.own || [];
    }
    for (const [kinds, need] of sec.parts) {
      const fit = pool.filter((q) => !used.has(q.id) && kinds.split("|").includes(kindOf(q.type)));
      const got = shuffle(fit, rnd).slice(0, need);
      got.forEach((q) => { used.add(q.id); ids.push(q.id); });
      parts.push({ label: partLabel(sec, kinds), need, have: got.length });
    }
  }
  return { ids, parts, full: ids.length === modelSize(model) };
}

// Mövzu testi: seçilmiş mövzulardan `count` təsadüfi sual, imtahandakı tip ardıcıllığı ilə.
export function buildTopicTest(questions, topicIds, count, rnd = Math.random) {
  const pool = questions.filter((q) => topicIds.includes(q.topic));
  const n = Math.max(1, Math.min(MAX_Q, Math.floor(count) || 1));
  const order = { closed: 0, coded: 1, written: 2 };
  return shuffle(pool, rnd).slice(0, n)
    .sort((a, b) => (a.textId || "").localeCompare(b.textId || "") || order[kindOf(a.type)] - order[kindOf(b.type)])
    .map((q) => q.id);
}

const clean = (s) => String(s ?? "").trim().replace(/[−–—]/g, "-").replace(/\s+/g, " ");
function toNumber(s) {
  const t = clean(s).replace(/ /g, "").replace(",", ".");
  const f = t.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (f) return +f[2] ? +f[1] / +f[2] : NaN;
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) ? +t : NaN;
}
export function sameValue(given, right) {
  if (!clean(given)) return false;
  return String(right).split(";").some((r) => {
    if (!clean(r)) return false;
    const a = toNumber(given), b = toNumber(r);
    if (!Number.isNaN(a) && !Number.isNaN(b)) return Math.abs(a - b) < 1e-9;
    const x = clean(given), y = clean(r);
    return x.toLowerCase() === y.toLowerCase() || x.toLocaleLowerCase("az") === y.toLocaleLowerCase("az");
  });
}
const sortStr = (s) => [...String(s || "").toLowerCase()].sort().join("");

export function isEmpty(type, ans) {
  if (ans == null) return true;
  if (type === "multi") return !ans.length;
  if (type === "match") return !ans.some(Boolean);
  if (type === "closed") return false;
  return !String(ans).trim();
}
// true / false; null = cavabsız və ya əl ilə yoxlanmalı (yazılı).
export function check(q, ans) {
  if (q.type === "written" || isEmpty(q.type, ans)) return null;
  if (q.type === "closed") return ans === q.a;
  if (q.type === "num") return sameValue(ans, q.a);
  if (q.type === "multi") return ans.length === q.a.length && q.a.every((i) => ans.includes(i));
  if (q.type === "match") return q.a.every((r, i) => sortStr(r) === sortStr(ans[i]));
  return null;
}

// Nəticə: r.items = [{id, t: mövzu, type, ans, ok}], r.grades = {sualId: 0..1}
export function score(r) {
  const c = { right: 0, wrong: 0, empty: 0, pending: 0, closedRight: 0, closedWrong: 0, coded: 0, written: 0 };
  const grades = r.grades || {};
  for (const it of r.items) {
    const kind = kindOf(it.type);
    if (isEmpty(it.type, it.ans)) { c.empty++; continue; }
    if (kind === "written") {
      if (grades[it.id] == null) { c.pending++; continue; }
      const g = grades[it.id];
      c.written += g;
      if (g >= 0.99) c.right++; else if (g <= 0) c.wrong++;
      continue;
    }
    if (it.ok) { c.right++; if (kind === "closed") c.closedRight++; else c.coded++; }
    else { c.wrong++; if (kind === "closed") c.closedWrong++; }
  }
  c.total = r.items.length;
  const points = c.closedRight + c.coded + c.written;
  c.percent = c.total ? Math.round((points / c.total) * 100) : 0;
  const m = MODELS[r.model];
  c.bal = null;
  if (r.mode === "exam" && r.full && m?.max) {
    const raw = Math.max(0, c.closedRight - m.penalty * c.closedWrong) + c.coded + 2 * c.written;
    c.bal = Math.round((raw * 1000) / m.max) / 10;
  }
  return c;
}

// Mövzu üzrə düzgün cavab payı; yoxlanmamış yazılı suallar sayılmır, cavabsızlar sayılır.
export function topicStats(results) {
  const by = {};
  for (const r of results) for (const it of r.items) {
    let v = it.ok ? 1 : 0;
    if (it.type === "written" && !isEmpty("written", it.ans)) {
      if (r.grades?.[it.id] == null) continue;
      v = r.grades[it.id];
    }
    const k = (by[it.t] ??= { s: r.s, n: 0, ok: 0 });
    k.n++; k.ok += v;
  }
  for (const k of Object.values(by)) k.p = Math.round((k.ok / k.n) * 100);
  return by;
}

// Sualın yazılışını yoxlayır; səhv varsa mətnini qaytarır.
export function validate(q) {
  if (!q.topic) return "Mövzu seçilməyib.";
  if (!TYPES[q.type]) return "Sual tipi tanınmır.";
  if (!String(q.q || "").trim() && !q.img) return "Sualın mətni boşdur.";
  const filled = (a) => Array.isArray(a) && a.every((x) => String(x).trim());
  if (q.type === "closed") {
    if (!filled(q.opts) || q.opts.length !== 5) return "5 variantın hamısı doldurulmalıdır.";
    if (new Set(q.opts.map((x) => x.trim())).size < 5) return "Variantlar bir-birindən fərqli olmalıdır.";
    if (!Number.isInteger(q.a) || q.a < 0 || q.a > 4) return "Düzgün variant işarələnməyib.";
  }
  if (q.type === "num" && !clean(q.a)) return "Düzgün cavab yazılmayıb.";
  if (q.type === "multi") {
    if (!filled(q.opts) || q.opts.length < 3) return "Ən azı 3 bənd olmalıdır.";
    if (!Array.isArray(q.a) || !q.a.length || q.a.some((i) => !Number.isInteger(i) || i < 0 || i >= q.opts.length)) return "Düzgün bəndlər işarələnməyib.";
  }
  if (q.type === "match") {
    if (!filled(q.left) || q.left.length < 2) return "Sol tərəfdə ən azı 2 bənd olmalıdır.";
    if (!filled(q.opts) || q.opts.length < 2) return "Sağ tərəfdə ən azı 2 bənd olmalıdır.";
    const allowed = LETTERS.slice(0, q.opts.length).toLowerCase();
    if (!Array.isArray(q.a) || q.a.length !== q.left.length || q.a.some((x) => !x || [...String(x).toLowerCase()].some((c) => !allowed.includes(c)))) return "Hər bəndin uyğunluğu düzgün göstərilməyib.";
  }
  if (q.type === "written" && !String(q.a || "").trim()) return "Nümunə cavab yazılmayıb.";
  return "";
}
