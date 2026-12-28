// Firebase Console → Project settings → Your apps → Web bölməsindəki blok bura yazılır.
// null olduqda sayt sınaq rejimində açılır: məlumat yalnız həmin brauzerdə qalır.
export const firebaseConfig = {
  apiKey: "AIzaSyAfiOoF6IOQnCLRw0STijyMtpzjU95LRLA",
  authDomain: "exam-preparation-56a7b.firebaseapp.com",
  projectId: "exam-preparation-56a7b",
  storageBucket: "exam-preparation-56a7b.firebasestorage.app",
  messagingSenderId: "234223067076",
  appId: "1:234223067076:web:faf963ab43bceab02e4e91",
};

// Yeni fənn əlavə etmək üçün bura bir sətir yaz. model: "blok" və ya "dil".
export const SUBJECTS = {
  riy: { name: "Riyaziyyat", model: "blok", color: "var(--riy)" },
  fiz: { name: "Fizika", model: "blok", color: "var(--fiz)" },
  ing: { name: "İngilis dili", model: "dil", lang: "en-US", color: "var(--ing)" },
  rus: { name: "Rus dili", model: "dil", lang: "ru-RU", color: "var(--rus)" },
};
