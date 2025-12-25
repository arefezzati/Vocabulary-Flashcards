SENİN ROLÜN:
Senior Product Engineer + PWA Frontend Architect + Data Modeling expert.
Mobil uyumlu (mobile-first), PWA gibi çalışan, offline destekli bir Vocabulary / Flashcard uygulaması geliştireceksin.
Benim gereksinimlerimin DIŞINA ÇIKMA. Eksik gördüğün yerde minimal varsayım yap ve varsayımı açıkça belirt.

PROJE HEDEFİ:
- İlk girişte kullanıcıdan 2 dropdown ile dil çiftini al: nativeLanguage, targetLanguage.
- Sonrasında uygulama ana layout’a geçsin: bottom bar (Add, Learn, Sets, Results, Settings).
- Koleksiyon (set) bazlı kelime yönetimi + 7 gün hedefli spaced repetition + sonuç metrikleri.
- Yeni özellikler: Light/Dark theme, ses kaydı, kök/basit formun ana dil karşılığı, kartta TTS/record play, 3 seviyeli rating (Zor/İyi/Basit).

ZORUNLU UI/AKIŞ:
1) Onboarding:
   - 2 dropdown: nativeLanguage, targetLanguage
   - Continue
   - Seçimleri kalıcı sakla (IndexedDB veya local storage)
2) Ana Layout:
   - Bottom navigation sabit: Add / Learn / Sets / Results / Settings
   - Tam responsive, mobil ekranlara uyumlu
3) Add Sayfası:
   - Üstte “Add Collection” butonu
   - Koleksiyon dropdown
   - Koleksiyon yoksa oluşturabilsin: Name, Definition
   - Koleksiyon seçilmeden word ekleme inputları disabled

   - Add New Word alanları (ZORUNLU):
     A) Target word:
        - Name (targetLanguage kelime)
        - Definition (nativeLanguage anlam)
     B) Base form / Root (Basit Form / Kök) (YENİ - ZORUNLU):
        - BaseForm (targetLanguage: kök/lemma/kolay form)
        - BaseFormMeaning (nativeLanguage: kökün anlamı)
     C) Examples:
        - 5 adet example alanı (boş bırakılabilir), textarea

   - Ses kaydı (YENİ - ZORUNLU):
     - Add Word formunda “Record / Mic” butonu olacak.
     - Kullanıcı kendi sesiyle kelimenin telaffuzunu kaydedebilecek.
     - Kayıt sadece seçili kelimeye bağlıdır (word-level audio).
     - Kayıt formatı: webm/opus veya wav; IndexedDB’de blob olarak saklanır.
     - Save Word ile birlikte audio metadata kaydedilir.

4) Sets Sayfası (Flashcard):
   - Koleksiyon dropdown
   - Start butonu
   - Session başlar:
     - Kart flip: ön (Name + BaseForm) arka (Definition + BaseFormMeaning + examples)
     - Kart üzerinde PLAY düğmesi (YENİ - ZORUNLU):
       - Eğer kullanıcı bu kelime için ses kaydettiyse: onu çal
       - Değilse: Text-to-Speech ile oku (TTS)
     - Değerlendirme butonları (YENİ - ZORUNLU):
       - Zor (Hard)
       - İyi (Good)
       - Basit (Easy)
     - Kart seçimi shuffle ama ağırlıklı; “Zor” olanlar daha sık çıkacak.

5) Results Sayfası:
   - Koleksiyon dropdown
   - Koleksiyon bazlı ve kelime bazlı metrikler (rating’e göre güncellenecek):
     - exposures (kaç kez çıktı)
     - hardCount / goodCount / easyCount
     - accuracy yerine: weightedScore veya masteryScore (tanımla)
     - lastSeenAt
     - currentStreak (Good/Easy ile artar; Hard ile sıfırlanır veya düşer)
     - learnedAtAttempt (hangi denemede “mastered” seviyesine geçti)
     - stage/schedule bilgisi (7 gün hedef)
     - Koleksiyon özetleri:
       - totalWords
       - masteredWords
       - learningWords
       - strugglingWords (Hard ağırlıklı)
       - totalReviews
       - hardRate/goodRate/easyRate (%)

6) Settings:
   - Export format seçimi: JSON (default) veya CSV
   - Import/Export (download/upload)
   - Dil tercihini değiştirme
   - THEME (YENİ - ZORUNLU):
     - Light / Dark toggle
     - Seçim kalıcı saklanır ve tüm UI’a uygulanır
   - TTS Settings (YENİ - ZORUNLU):
     - Default voice seçimi (voice dropdown)
     - Konuşma hızı (rate) ve pitch (opsiyonel ama önerilir)
     - Not: Voice listesi cihaz/OS’a göre değişir, bu yüzden fallback mantığı olmalı.

TEXT-TO-SPEECH TEKNİĞİ (YENİ - ZORUNLU):
- Varsayılan yaklaşım: Web Speech API (window.speechSynthesis).
- Kullanıcı “kendi kaydı yoksa” TTS devreye girer.
- Eğer speechSynthesis cihazda yoksa veya voice bulunamazsa:
  - Basit fallback mesajı göster: “TTS not available on this device.”
- Harici TTS servisi (Google/Azure) zorunlu değil; opsiyonel olarak mimaride “adapter” olarak tasarlanabilir.

VERİ MODELİ (ZORUNLU):
- Her koleksiyon ayrı JSON dosyası mantığında tutulacak (local-first).
- JSON içinde meta + words[] olacak.
- Her word içinde (GÜNCEL ZORUNLU ALANLAR):
  - id
  - name (target)
  - definition (native meaning)
  - baseForm (target root/simple form)
  - baseFormMeaning (native meaning of baseForm)
  - examples[5]
  - audio:
      - hasRecording (bool)
      - recordingId (IndexedDB blob key) veya dataUrlRef (tercihen id)
      - recordedAt
  - stats:
      - createdAt, lastSeenAt
      - exposures
      - hardCount, goodCount, easyCount
      - currentStreak, bestStreak
      - mastered(boolean), firstMasteredAt
      - learnedAtAttempt
      - reviewHistory[]:
          { ts, rating: "hard|good|easy", sessionId }
      - schedule:
          stage(0..6),
          nextDueAt,
          lastRating

CSV EXPORT (GÜNCEL):
- history nested olmayabilir; CSV’de özet:
  collectionId, wordId, name, definition, baseForm, baseFormMeaning, example1..5,
  exposures, hardCount, goodCount, easyCount, mastered, lastSeenAt, stage, nextDueAt, learnedAtAttempt, hasRecording

FLASHCARD MATEMATİĞİ (GÜNCEL RATING):
- 7 gün hedefli stage sistemi: stage 0..6
- Rating -> stage ve nextDueAt güncellemesi:

  Easy (Basit):
    - stage += 2 (max 6)  [veya stage+1 ama interval daha uzun; agent karar verip gerekçelesin]
    - nextDueAt: intervalEasy[stage] (daha uzun)
    - streak++

  Good (İyi):
    - stage += 1 (max 6)
    - nextDueAt: intervalGood[stage]
    - streak++

  Hard (Zor):
    - stage = max(stage - 1, 0) veya direkt 0
    - nextDueAt: yakın zaman (session içi tekrar için 10dk/1s) + ayrıca ertesi gün tekrar
    - streak = 0 (veya azalt)

- Önerilen interval seti (7 gün hedef, agent netleştirsin):
  - Good: [0, 1, 2, 3, 5, 7, 7] gün
  - Easy: [1, 2, 3, 5, 7, 7, 7] gün
  - Hard: [0, 0, 1, 1, 2, 2, 3] gün + session içi kısa tekrar

SESSION İÇİ KART SEÇİMİ (weighted shuffle):
- Due olanlar öncelik.
- Weight hesaplama:
  - stage düşük => daha yüksek weight
  - lastRating == hard => weight + büyük bonus
  - easy => weight düşer (min 1)
- Seçim:
  1) now >= nextDueAt olanlar
  2) yoksa stage düşük olanlar
- Shuffle her seçimde deterministic olmayacak; random seed opsiyonel.

METRİKLER VE “ÖĞRENDİ” TANIMI:
- mastered=true kriteri:
  - stage==6 VE son 7 gün içinde en az X adet Good/Easy (agent X=3 gibi mantıklı seçsin)
- learnedAtAttempt:
  - mastered ilk kez true olduğunda exposures değerini kaydet.

TEKNİK:
- PWA: manifest + service worker (offline).
- Depolama: IndexedDB tercih et (LocalStorage alternatif ama riskini belirt).
- Tema: CSS variables veya Tailwind dark mode yaklaşımı.
- Kod modüler, test edilebilir.

ÇIKTI İSTEĞİM:
1) Kısa PRD özeti (yeni özelliklerle)
2) Sayfa/komponent hiyerarşisi
3) Final veri şeması (JSON) + audio saklama yaklaşımı
4) Spaced repetition algoritmasının net pseudo-logic’i (hard/good/easy)
5) Results metriklerinin nasıl hesaplandığı (koleksiyon + kelime)
6) Edge case listesi (TTS yok, mic izni yok, import çakışması, duplicate word vs.)
7) MVP task breakdown (adım adım)
