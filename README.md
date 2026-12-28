# Qəbul hazırlığı

Qəbul imtahanı formatında testlər: riyaziyyat, fizika, ingilis və rus dili. Quraşdırma addımı yoxdur, brauzer faylları birbaşa açır.

## Fayllar
- `index.html`, `css/`: səhifə və görünüş
- `js/config.js`: Firebase parametrləri və fənlərin siyahısı
- `js/exam.js`: imtahan modelləri, testin yığılması, cavab yoxlaması, bal
- `js/app.js`: şagird səhifələri; `js/admin.js`: idarə paneli
- `js/store.js`: Firebase və sınaq rejimi; `js/demo.js`: sınaq rejiminin nümunə sualları
- `firestore.rules`: bazanın icazələri. Yapışdırmazdan əvvəl `ADMIN_EMAIL` yerinə adminin Gmail ünvanını kiçik hərflərlə yaz. Ünvanı bu repoya yazma.
- `vendor/katex`: düsturlar (MIT lisenziyası)

## İşlətmək
`npx http-server -c-1 .` və ya istənilən statik server. `firebaseConfig` boşdursa və ya ünvanda `?demo` varsa, sınaq rejimi açılır və məlumat yalnız brauzerdə qalır.
Yoxlama: `npm test`

## İmtahan modelləri
- **Blok fənləri:** 22 qapalı, 5 kodlaşdırılan, 3 yazılı. Bal: (max(0, düz − səhv/4) + kodlaşdırılan + 2 × yazılı) × 100/33
- **Xarici dil, 2026:** 23 qapalı, 7 yazılı. Bal: (qapalı + 2 × yazılı) × 100/37
- **Xarici dil, 2027:** 25 qapalı, 1 yazı tapşırığı. Rəsmi bal düsturu əlavə olunana qədər faiz göstərilir.

## Toplu əlavə faylı
```json
{"topics":["Mövzu"],
 "texts":[{"key":"m1","kind":"read","title":"Başlıq","body":"Mətn"}],
 "questions":[
  {"topic":"Mövzu","type":"closed","q":"$2^3$ neçədir?","opts":["6","7","8","9","10"],"a":2,"e":"İzah"},
  {"topic":"Mövzu","type":"num","q":"...","a":"12,5"},
  {"topic":"Mövzu","type":"multi","q":"...","opts":["...","...","..."],"a":[0,2]},
  {"topic":"Mövzu","type":"match","q":"...","left":["...","..."],"opts":["...","...","..."],"a":["ac","b"]},
  {"topic":"Mövzu","type":"written","q":"...","a":"Nümunə cavab","text":"m1"}]}
```
