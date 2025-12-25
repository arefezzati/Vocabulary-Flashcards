1) Ürün Tanımı

Amaç: Mobil ekrana tam uyumlu, PWA gibi çalışan bir “Vocabulary / Flashcard” uygulaması. Kullanıcı; dil çiftini seçer, koleksiyon (set) oluşturur, kelime ekler, sonra “Learn/Sets” üzerinden flashcard çalışır. Sonuçlar (Results) ekranında koleksiyon ve kelime bazlı metrikleri görür.

Ana akış:

İlk giriş: (Native language) + (Target language) dropdown

Uygulama ana ekranı + bottom bar: Add / Learn / Sets / Results / Settings

Add: Koleksiyon seç/oluştur → kelime + örnekler gir → kaydet

Sets: Koleksiyon seç → “Start” → flashcard (Know/Don’t know)

Algoritma: Kırmızılar daha sık, yeşiller 7 gün boyunca giderek daha az

Results: Koleksiyon ve kelime bazlı tüm istatistikler

2) Sayfalar ve UI Gereksinimleri
A) Onboarding (Giriş)

2 dropdown:

Ana dil (nativeLanguage)

Öğrenilecek dil (targetLanguage)

“Continue” butonu

Seçimler cihazda saklansın (local storage).

B) Ana Layout (PWA/mobil uyum)

Tek sayfa SPA yapısı veya multi-route (React Router gibi)

Bottom Navigation (sabit):

Add

Learn

Sets

Results

Settings

C) Add Ekranı

Üstte:

“+ Add Collection” butonu

Koleksiyon seçimi dropdown (collectionDropdown)

Koleksiyon ekleme modal/alanı:

Name: (collection name)

Definition: (koleksiyon açıklaması)

Koleksiyon seçilmeden kelime inputları disabled olmalı.

Kelime ekleme alanları:

Name: (kelime)

Simple word: (kısa/kolaylaştırılmış form: ör. lemma, kök, kısa yazım)

Definition: (anlam)

Examples bölümü:

5 adet example alanı (dinamik değil, “max 5” sabit)

Her example uzunluğu serbest (textarea)

Kullanıcı isterse 1-2 tane doldurup bırakabilir.

Kaydet:

“Save Word” ile seçili koleksiyona yazılır.

D) Sets Ekranı (Flashcard başlatma)

Koleksiyon dropdown

“Start” butonu

Start ile flashcard oturumu başlar:

Kart ön yüz: kelime / simple word (tasarıma göre)

Arka yüz: definition + examples (flip)

2 buton:

Know (Green)

Don’t know (Red)

Kartlar shuffle ile karıştırılmalı (ama algoritma ağırlıklı).

E) Learn Ekranı (opsiyonel yorum)

İstersen Learn = “günlük hedef / kısa çalışma / önerilen kartlar”

Eğer Learn ile Sets çakışıyorsa:

Learn: “Today’s session” (otomatik seçilen kartlar)

Sets: koleksiyon manuel seçip çalışmak

F) Results Ekranı

Koleksiyon dropdown

Koleksiyon bazlı metrikler:

totalWords

masteredWords (7 gün boyunca stabilize)

learningWords

strugglingWords (kırmızı ağırlıklı)

totalReviews, accuracy

Kelime listesi + kelime bazlı metrikler:

exposures (kaç kez çıktı)

correctCount / wrongCount

lastSeen

streak

learnedAtAttempt (kaçıncı denemede “öğrendi” sayıldı)

7 günlük pencere içindeki performans

G) Settings Ekranı

Dosya sistemi formatı:

JSON (default)

CSV

Export/Import:

Koleksiyonları dışa aktar (download)

İçe aktar (upload)

Dil seçimlerini değiştirme

“Reset progress” (opsiyonel)

3) Veri Modeli (JSON Standardı)

Her koleksiyon için 1 dosya:
collections/<collectionId>.json

Örnek şema:

{
  "meta": {
    "collectionId": "almaty-collection-001",
    "name": "Almaty Fair Words",
    "definition": "Fair vocabulary",
    "nativeLanguage": "tr",
    "targetLanguage": "en",
    "createdAt": "2025-12-25T10:00:00+03:00",
    "updatedAt": "2025-12-25T10:00:00+03:00",
    "exportFormat": "json"
  },
  "words": [
    {
      "id": "word-uuid-001",
      "name": "inventory",
      "simpleWord": "stock",
      "definition": "The goods and materials a business holds for sale.",
      "examples": [
        "We need to check the inventory before the fair.",
        "",
        "",
        "",
        ""
      ],
      "stats": {
        "createdAt": "2025-12-25T10:01:00+03:00",
        "lastSeenAt": null,
        "exposures": 0,
        "correctCount": 0,
        "wrongCount": 0,
        "currentStreak": 0,
        "bestStreak": 0,
        "firstMasteredAt": null,
        "mastered": false,
        "learnedAtAttempt": null,

        "reviewHistory": [
          {
            "ts": "2025-12-25T10:10:00+03:00",
            "result": "wrong",
            "sessionId": "sess-001"
          }
        ],

        "schedule": {
          "stage": 0,
          "nextDueAt": "2025-12-25T10:10:00+03:00",
          "lastResult": null
        }
      }
    }
  ]
}


CSV Export (Settings’te seçilirse):

collectionId, collectionName, wordId, name, simpleWord, definition, example1..example5, exposures, correctCount, wrongCount, mastered, lastSeenAt, stage, nextDueAt, learnedAtAttempt

Not: CSV import/export için “reviewHistory” gibi nested alanlar ya ayrı CSV (history.csv) ya da JSON only tutulabilir. Basitlik için: history sadece JSON’da kalsın, CSV export “özet” yapsın.

4) Flashcard Matematiği (7 Gün Mantığı)

Senin hedefin:

Kırmızılar daha sık

Yeşiller 7 gün boyunca giderek daha seyrek

Eğer bir kelimeyi ertesi gün yine bilemezse, kırmızı kalıp daha sık gelmeye devam etsin.

Tüm sonuçlar stats içinde tutulsun.

Bunu uygulamak için “stage tabanlı” basit bir algoritma:

Stage (0..6) = 7 günlük yol

stage 0: yeni / zor

stage 6: 7 gün döngüsünün sonunda “mastered”

Know (Green) basınca:

stage +1 (max 6)

nextDueAt = bugün + interval[stage]

interval önerisi: [0, 1, 2, 3, 5, 7, 14] gün

Ama sen “7 gün boyunca” dediğin için 14 yerine 7’de sabitlenebilir.

Öneri 7 gün hedefi: [0, 1, 2, 3, 5, 7, 7]

Don’t know (Red) basınca:

stage = max(stage - 1, 0) veya direkt 0’a çek

nextDueAt = bugün + kısa aralık

Öneri: 10 dk / 1 saat / 1 gün (session içi tekrar için dakikalık iyi)

Aynı session içinde kırmızıyı daha sık göstermek için “weight” artır.

Oturum içi kart seçimi (weighted shuffle)

Kart havuzu = seçili koleksiyon kelimeleri.

Her karta ağırlık ver:

Eğer now >= nextDueAt ise “due” say.

Ağırlık örneği:

stage 0 → weight 10

stage 1 → 7

stage 2 → 5

stage 3 → 3

stage 4 → 2

stage 5 → 1

stage 6 → 1 (çok az)

Eğer kelime “wrong” olduysa session boyunca weight +5 ekle.

“Know” olduysa session boyunca weight -2 (min 1).

Seçim:

“due olanlar” öncelikli

due yoksa: stage düşük olanlardan örnek getir.

Bu sayede:

kırmızılar daha sık

yeşiller daha seyrek

7 gün boyunca stabilize.

“Kaçıncıda öğrendi” metriği

learnedAtAttempt:

Kelime ilk kez stage >= 4 veya mastered=true olduğunda exposures sayısını yaz

“mastered”:

stage 6 ve 7 gün içinde en az X doğru (örn. 3) şartı eklenebilir

Basit: stage 6 olunca mastered true.

5) Teknik Mimari (AI agent’e net talimat)

PWA: manifest + service worker (offline okuma/çalışma)

Local-first: IndexedDB (önerilir) veya LocalStorage

Çok kelime olursa LocalStorage zorlar → IndexedDB daha doğru.

Export/Import:

JSON/CSV download upload

Responsive UI:

Mobile-first

Bottom nav fixed

State yönetimi:

Koleksiyonlar listesi

Aktif koleksiyon

Session state (currentCard, deck, stats updates)

6) AI AGENT İÇİN TEK PARÇA PROMPT (Kopyala-Yapıştır)
SENİN ROLÜN:
Senior Product Engineer + PWA Frontend Architect + Data Modeling expert.
Mobil uyumlu (mobile-first), PWA gibi çalışan, offline destekli bir Vocabulary / Flashcard uygulaması geliştireceksin.
Benim anlattığım gereksinimlerin DIŞINA ÇIKMA. Eksik gördüğün yerde “varsayım” yap ama varsayımını açıkça belirt ve minimal tut.

PROJE HEDEFİ:
- İlk girişte kullanıcıdan 2 dropdown ile dil çiftini al: nativeLanguage, targetLanguage.
- Sonrasında uygulama ana layout’a geçsin: bottom bar (Add, Learn, Sets, Results, Settings).
- Koleksiyon (set) bazlı kelime yönetimi + 7 gün hedefli spaced repetition + sonuç metrikleri.

ZORUNLU UI/AKIŞ:
1) Onboarding:
   - 2 dropdown: ana dil, öğrenilecek dil
   - Continue
   - Seçimleri kalıcı sakla
2) Ana Layout:
   - Bottom navigation sabit (Add/Learn/Sets/Results/Settings)
   - Tam responsive, mobil ekranlara uyumlu
3) Add Sayfası:
   - Üstte “Add Collection” butonu
   - Koleksiyon dropdown
   - Koleksiyon yoksa oluşturabilsin: Name, Definition
   - Koleksiyon seçilmeden word ekleme inputları disabled
   - Add New Word alanları:
     - Name
     - Simple word
     - Definition
     - Examples: 5 adet alan (boş bırakılabilir), textarea
   - Save Word: seçili koleksiyona yazar
4) Sets Sayfası:
   - Koleksiyon dropdown
   - Start butonu
   - Flashcard session:
     - Kart flip: ön (name/simpleWord) arka (definition + examples)
     - 2 buton: Know(yeşil), Don’t know(kırmızı)
     - Kartlar shuffle ama ağırlıklı: kırmızılar daha sık, yeşiller daha seyrek
5) Results Sayfası:
   - Koleksiyon dropdown
   - Koleksiyon bazlı ve kelime bazlı metrikleri göster:
     - exposures, correctCount, wrongCount, accuracy
     - lastSeenAt, currentStreak, bestStreak
     - learnedAtAttempt (kaçıncıda öğrendi)
     - 7 gün içinde nasıl ilerledi (stage/schedule)
     - Koleksiyon toplam durum özetleri: totalWords, masteredWords, learningWords, strugglingWords, totalReviews
6) Settings:
   - Export format seçimi: JSON (default) veya CSV
   - Her koleksiyon için ayrı dosya mantığı:
     - JSON export: collectionId.json
     - CSV export: özet satırlar (history JSON’da kalabilir)
   - Import/Export (download/upload)
   - Dil tercihini değiştirme opsiyonu

VERİ MODELİ (ZORUNLU):
- Her koleksiyon ayrı JSON dosyası mantığında tutulacak (local-first).
- JSON içinde meta + words[] olacak.
- Her word içinde:
  - id, name, simpleWord, definition, examples[5]
  - stats:
    - createdAt, lastSeenAt
    - exposures, correctCount, wrongCount
    - currentStreak, bestStreak
    - mastered(boolean), firstMasteredAt
    - learnedAtAttempt
    - reviewHistory[] (ts, result, sessionId)
    - schedule: stage(0..6), nextDueAt, lastResult
- CSV export minimal özet alanlarını içersin.

FLASHCARD MATEMATİĞİ (ZORUNLU DAVRANIŞ):
- 7 gün hedefli stage sistemi:
  - stage 0..6
  - Know => stage +1 (max 6), nextDueAt interval’e göre ileri atılır
  - Don’t know => stage düşer (min 0) ve nextDueAt daha yakın olur
- Interval önerisi: [0,1,2,3,5,7,7] gün (7 gün hedef)
- Session içi kart seçimi weighted:
  - stage 0 weight 10
  - stage 1 weight 7
  - stage 2 weight 5
  - stage 3 weight 3
  - stage 4 weight 2
  - stage 5 weight 1
  - stage 6 weight 1
  - Eğer kart son sonuç “wrong” ise session boyunca weight +5
  - Know olursa session boyunca weight -2 (min 1)
- Seçim önceliği:
  1) now >= nextDueAt olanlar (due)
  2) due yoksa stage düşük olanlar
- Her buton basışında stats güncellenecek:
  - exposures++
  - correctCount/wrongCount
  - lastSeenAt
  - currentStreak (wrong olunca 0)
  - learnedAtAttempt: kelime ilk kez “öğrendi” kriterine ulaştığında exposures değerini kaydet
  - mastered: stage 6 olunca true (firstMasteredAt set)

TEKNİK:
- PWA: manifest + service worker (offline).
- Depolama: IndexedDB tercih et (LocalStorage alternatif ama ölçek riskini belirt).
- Mobil-first UI.
- Kod temiz, modüler, test edilebilir.
- Benim gereksinimlerim dışında özellik ekleme.

ÇIKTI İSTEĞİM:
1) Kısa PRD özeti
2) Sayfa/komponent hiyerarşisi
3) Veri modelinin final JSON şeması
4) Spaced repetition algoritmasının net pseudo-logic’i
5) Edge case listesi (boş koleksiyon, import çakışması, duplicate word vs.)
6) Son olarak geliştirmeye hazır “task breakdown” (MVP adım adım)