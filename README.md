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

- `js/exams.js`: bütöv imtahanlar (kitabça və cavab vərəqi); `js/exam-admin.js`: PDF yükləmək; `js/key.js`: cavab açarı və şablonlar
- `vendor/pdfjs/`: PDF səhifələrini brauzerdə şəklə çevirir

## Bütöv imtahanlar

İdarə paneli → İmtahanlar → **Fayl seç**. Bir neçə PDF birlikdə seçilə bilər. Səhifələr brauzerdə şəklə çevrilib Firestore-da saxlanılır, bu repoya düşmür. PDF və cavab açarlarını repoya əlavə etmə.

Açarın yazılışı: `1:B 2:C 4:TFFT 42:B,E 41:A–E 25:1,3 70:256 72:2.5 75:– 76:*12`

- `25:1,3` bir neçə bəndin seçimi, `72:2.5` onluq kəsr (nöqtə ilə), `70:0.5;1/2` bir neçə düzgün yazılış
- `42:B,E` hər iki variant düz, `41:A–E` ləğv olunmuş sual
- `75:–` yazılı sual, `76:*12` yazılı sual və nümunə cavabı

Hazır açar faylı (.json) PDF-lərlə birlikdə seçilir və PDF-in SHA-256 izinə görə tutuşdurulur: `{"exams":[{"sha":"…","tpl":"bur11","title":"…","skip":[1,16],"src":"…","keys":["1:B …","27:D …","57:B …"]}]}`. Şablonlar: `bur11`, `bur9`, `blok1`.

İmtahanları yalnız admin və paneldə yazılan e-poçtlar (`admin/access`) açır. Cavab açarı şagirdə imtahanı bitirəndən sonra görünür.

## İşlətmək
`npx http-server -c-1 .` və ya istənilən statik server. `firebaseConfig` boşdursa və ya ünvanda `?demo` varsa (yalnız localhost), sınaq rejimi açılır və məlumat yalnız brauzerdə qalır.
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
