// Firebase Console → Project settings → Your apps → Web bölməsindəki blok bura yazılır.
// null olduqda sayt sınaq rejimində açılır: məlumat yalnız həmin brauzerdə qalır.
export const firebaseConfig = null;

// Yeni fənn əlavə etmək üçün bura bir sətir yaz. model: "blok" və ya "dil".
export const SUBJECTS = {
  riy: { name: "Riyaziyyat", model: "blok", color: "var(--riy)" },
  fiz: { name: "Fizika", model: "blok", color: "var(--fiz)" },
  ing: { name: "İngilis dili", model: "dil", lang: "en-US", color: "var(--ing)" },
  rus: { name: "Rus dili", model: "dil", lang: "ru-RU", color: "var(--rus)" },
};
