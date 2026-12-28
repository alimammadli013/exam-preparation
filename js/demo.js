// Sınaq rejimi üçün süni suallar. Real bazaya düşmür, yalnız tipləri göstərmək üçündür.
export function sample(s, subj) {
  const Q = [], T = ["Nümunə mövzu 1", "Nümunə mövzu 2", "Nümunə mövzu 3"], t = (i) => T[i % 3];
  const closed = (i, extra = {}) => { const a = 11 + i * 3, b = 7 + i, r = a + b; Q.push({ topic: t(i), type: "closed", q: `Nümunə ${i + 1}. Hesablayın: ${a} + ${b}`, opts: [r - 2, r - 1, r, r + 1, r + 10].map(String), a: 2, e: `${a} + ${b} = ${r}`, ...extra }); };
  if (subj.model === "blok") {
    for (let i = 0; i < 24; i++) closed(i);
    Q.push({ topic: t(0), type: "num", q: "Nümunə. Hesablayın: $\\frac{3}{4} + \\sqrt{16}$", a: "4,75", e: "$0{,}75 + 4 = 4{,}75$" });
    Q.push({ topic: t(1), type: "num", q: "Nümunə. $2^5 - 2^3$ ifadəsinin qiymətini tapın.", a: "24", e: "$32 - 8 = 24$" });
    Q.push({ topic: t(2), type: "num", q: "Nümunə. Tənliyi həll edin: $3x + 6 = 0$", a: "-2", e: "$x = -2$" });
    Q.push({ topic: t(0), type: "multi", q: "Nümunə. Sadə ədədləri seçin.", opts: ["2", "9", "11", "15", "17"], a: [0, 2, 4], e: "9 = 3 · 3, 15 = 3 · 5 mürəkkəb ədədlərdir." });
    Q.push({ topic: t(1), type: "match", q: "Nümunə. Uyğunluğu müəyyən edin.", left: ["Cüt ədədlər", "Tək ədədlər", "5-ə bölünənlər"], opts: ["8", "7", "15", "20"], a: ["ad", "bc", "cd"], e: "20 həm cütdür, həm də 5-ə bölünür." });
    for (let i = 0; i < 3; i++) Q.push({ topic: t(i), type: "written", q: `Nümunə. Həllini ətraflı yazın: $x^2 - ${(i + 2) ** 2} = 0$`, a: `$x^2 = ${(i + 2) ** 2}$, $x = \\pm ${i + 2}$`, e: "" });
    return { topics: T, questions: Q };
  }
  const ru = s === "rus", read = ru ? "Нина живёт в Баку. Каждое утро она ходит в школу пешком. Её школа находится рядом с парком." : "Nina lives in Baku. Every morning she walks to school. Her school is next to the park.";
  const texts = [{ key: "l", kind: "listen", title: "Nümunə dinləmə mətni", body: read }, { key: "r", kind: "read", title: "Nümunə oxu mətni 1", body: read }, { key: "r2", kind: "read", title: "Nümunə oxu mətni 2", body: read }];
  const where = ru ? ["В Баку", "В Гяндже", "В Шеки", "В Губе", "В Лянкяране"] : ["In Baku", "In Ganja", "In Shaki", "In Guba", "In Lankaran"];
  for (const x of texts) for (let i = 0; i < 4; i++) {
    Q.push({ topic: t(i), type: "closed", text: x.key, q: `Nümunə ${i + 1}. ${ru ? "Где живёт Нина?" : "Where does Nina live?"}`, opts: where, a: 0, e: "" });
    Q.push({ topic: t(i), type: "written", text: x.key, q: `Nümunə ${i + 1}. ${ru ? "Где находится школа?" : "Where is the school?"}`, a: ru ? "Рядом с парком." : "Next to the park.", e: "" });
  }
  for (let i = 0; i < 18; i++) closed(i);
  Q.push({ topic: t(0), type: "written", q: ru ? "Nümunə. Напишите абзац о школьной форме." : "Nümunə. Write one paragraph about school uniforms.", a: "Nümunə cavab.", e: "" });
  return { topics: T, texts, questions: Q };
}
