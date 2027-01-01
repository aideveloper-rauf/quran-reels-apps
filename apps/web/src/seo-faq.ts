/**
 * Questions people ask about each section, with short true answers, in English and Arabic.
 * Shown at the foot of the section (SectionFaq) and written into the page for search and AI answer
 * engines (seo/seo-pages.ts), so both always say the same.
 */
export type Qa = readonly [question: string, answer: string];
export const SECTION_FAQ: Record<string, { en: Qa[]; ar: Qa[] }> = {
  '/quran': {
    en: [
      ['How many surahs and ayahs are in the Quran?', 'The Quran has 114 surahs and 6,236 ayahs (in the Kufan count used by the Hafs mushaf), divided into 30 juz.'],
      ['Can I read the whole Quran online for free?', 'Yes. All 114 surahs can be read here in the verified Uthmani script, with translations in many languages and tafsir. It is free, without an account and without ads.'],
      ['Where does the Arabic text come from?', 'From the Tanzil Uthmani text, kept in a versioned database that can only be read. It is never written or changed by AI.'],
    ],
    ar: [
      ['كم عدد سور القرآن الكريم وآياته؟', 'القرآن الكريم 114 سورة و6236 آية (بالعدّ الكوفي المعتمد في مصحف حفص)، مقسّمة إلى 30 جزءًا.'],
      ['هل يمكنني قراءة القرآن كاملًا مجانًا؟', 'نعم. السور كلها متاحة هنا بالرسم العثماني الموثّق مع ترجمات بلغات كثيرة وتفسير، مجانًا ودون حساب أو إعلانات.'],
      ['ما مصدر النص العربي؟', 'نص تنزيل العثماني، محفوظ في قاعدة بيانات ذات إصدارات للقراءة فقط، ولا يكتبه الذكاء الاصطناعي ولا يغيّره.'],
    ],
  },
  '/listen': {
    en: [
      ['Where can I listen to the Quran online for free?', 'On this page: choose a surah and a reciter and press play. There is no sign-in and there are no ads.'],
      ['Can I follow the words while I listen?', 'Yes. With most reciters every word is lit as it is recited; with the others the ayah being recited is marked where its timing is available.'],
      ['Can I download a surah as MP3?', 'Yes. Choose the reciter and press Download to save the whole surah as an MP3 file.'],
    ],
    ar: [
      ['أين أستمع إلى القرآن الكريم مجانًا؟', 'في هذه الصفحة: اختر السورة والقارئ ثم اضغط تشغيل، دون تسجيل ودون إعلانات.'],
      ['هل يمكنني متابعة الكلمات أثناء الاستماع؟', 'نعم. مع معظم القرّاء تُبرَز كل كلمة عند تلاوتها، ومع الباقين تُحدَّد الآية حيثما توفر التوقيت.'],
      ['هل يمكنني تحميل السورة بصيغة MP3؟', 'نعم. اختر القارئ واضغط «تحميل» لحفظ السورة كاملة ملف MP3.'],
    ],
  },
  '/reciters': {
    en: [
      ['What is a qari?', 'A qari is a person who recites the Quran with the rules of tajweed. The plural is qurra.'],
      ['Which Quran reciters can I listen to here?', 'More than 160 reciters, among them Mishary Rashid Alafasy, Abdul Basit Abdus Samad, Mahmoud Khalil Al-Husary, Mohamed Siddiq Al-Minshawi and Abdul Rahman Al-Sudais. You can search them by name or country.'],
      ['What is the difference between murattal and mujawwad?', 'Murattal is a steady, measured recitation, good for daily listening and memorising. Mujawwad is a slower, more melodic recitation. Both follow the rules of tajweed.'],
    ],
    ar: [
      ['من هو القارئ؟', 'القارئ هو من يتلو القرآن الكريم بأحكام التجويد، وجمعه قرّاء.'],
      ['من القرّاء الذين يمكنني الاستماع إليهم هنا؟', 'أكثر من 160 قارئًا، منهم مشاري راشد العفاسي وعبد الباسط عبد الصمد ومحمود خليل الحصري ومحمد صديق المنشاوي وعبد الرحمن السديس، ويمكنك البحث بالاسم أو البلد.'],
      ['ما الفرق بين المرتل والمجوّد؟', 'المرتّل تلاوة متأنية منتظمة تناسب الاستماع اليومي والحفظ، والمجوّد تلاوة أبطأ وأكثر تنغيمًا، وكلاهما بأحكام التجويد.'],
    ],
  },
  '/juz': {
    en: [
      ['How is the Quran divided?', 'Into 30 juz of nearly equal length. Each juz has 2 hizb, which makes 60 hizb, and each hizb has 4 quarters, which makes 240 quarters.'],
      ['Which juz is Juz Amma?', 'Juz Amma is the 30th juz. It runs from Surah An-Naba (78) to Surah An-Nas (114).'],
      ['How can I finish the Quran in a month?', 'Read one juz each day: 30 juz in 30 days. Open the juz of the day here to read it or to listen to it.'],
    ],
    ar: [
      ['كيف يُقسَّم القرآن الكريم؟', 'إلى 30 جزءًا متقاربة الطول، وفي كل جزء حزبان فالمجموع 60 حزبًا، وفي كل حزب أربعة أرباع فالمجموع 240 ربعًا.'],
      ['ما هو جزء عمّ؟', 'هو الجزء الثلاثون، من سورة النبأ (78) إلى سورة الناس (114).'],
      ['كيف أختم القرآن في شهر؟', 'اقرأ جزءًا كل يوم فتختم في 30 يومًا. افتح جزء اليوم هنا للقراءة أو الاستماع.'],
    ],
  },
  '/hadith': {
    en: [
      ['Which hadith books can I read here?', "Sahih al-Bukhari, Sahih Muslim, Sunan Abu Dawud, Jami' at-Tirmidhi, Sunan an-Nasa'i, Sunan Ibn Majah, Muwatta' Malik, Mishkat al-Masabih, the 40 Hadith of an-Nawawi and 40 Hadith Qudsi."],
      ['Does every hadith show its reference?', 'Yes. Each hadith is shown with its book and number, and with its grading where the source gives one.'],
      ['In which languages can I read hadith?', 'In Arabic, with translations in English, Urdu, Tamil, Bengali, Indonesian, Turkish, French and Russian for many of the books.'],
    ],
    ar: [
      ['ما كتب الحديث المتاحة هنا؟', 'صحيح البخاري، وصحيح مسلم، وسنن أبي داود، وجامع الترمذي، وسنن النسائي، وسنن ابن ماجه، وموطأ مالك، ومشكاة المصابيح، والأربعون النووية، والأربعون القدسية.'],
      ['هل يظهر مرجع كل حديث؟', 'نعم. يظهر كل حديث مع اسم كتابه ورقمه، ومع درجته حيث يذكرها المصدر.'],
      ['بأي لغات يمكنني قراءة الحديث؟', 'بالعربية، مع ترجمات إلى الإنجليزية والأردية والتاميلية والبنغالية والإندونيسية والتركية والفرنسية والروسية لكثير من الكتب.'],
    ],
  },
  '/duas': {
    en: [
      ['Where do these duas come from?', 'From the Quran and the Sunnah. Each dua is shown with its source, so you can look it up.'],
      ['Can I read the duas if I do not read Arabic?', 'Yes. Every dua has the Arabic text, a transliteration in Latin letters and the meaning in English.'],
      ['Which situations are covered?', 'There are 27 categories, among them morning and evening, travel, illness, forgiveness, parents, children, food and difficulty.'],
    ],
    ar: [
      ['ما مصدر هذه الأدعية؟', 'القرآن الكريم والسنة النبوية، ويظهر مع كل دعاء مصدره لتتمكن من الرجوع إليه.'],
      ['هل يمكن قراءة الأدعية لمن لا يقرأ العربية؟', 'نعم. لكل دعاء نصه العربي وكتابته بالحروف اللاتينية ومعناه بالإنجليزية.'],
      ['ما المواقف التي تشملها؟', '27 قسمًا، منها الصباح والمساء والسفر والمرض والاستغفار والوالدان والأولاد والطعام والكرب.'],
    ],
  },
  '/daily-adhkar': {
    en: [
      ['What are the daily adhkar?', 'Short remembrances of Allah from the Quran and Sunnah, said in the morning, in the evening, after the prayer and before sleep.'],
      ['When are the morning and evening adhkar said?', 'The morning adhkar are commonly said after Fajr and the evening adhkar after Asr or Maghrib.'],
      ['Can I count my dhikr here?', 'Yes. Each dhikr has a counter with its number of repetitions, there is a free tasbeeh counter, and your progress for the day is kept on your device.'],
    ],
    ar: [
      ['ما الأذكار اليومية؟', 'أذكار قصيرة من القرآن والسنة تُقال في الصباح والمساء وبعد الصلاة وقبل النوم.'],
      ['متى تُقال أذكار الصباح والمساء؟', 'تُقال أذكار الصباح عادةً بعد الفجر، وأذكار المساء بعد العصر أو المغرب.'],
      ['هل يمكنني عدّ الأذكار هنا؟', 'نعم. لكل ذكر عدّاد بعدد مراته، وهناك مسبحة إلكترونية مجانية، ويُحفظ تقدّم اليوم على جهازك.'],
    ],
  },
  '/manzil': {
    en: [
      ['What is the Manzil?', 'A collection of passages of the Quran, such as Al-Fatihah, Ayat al-Kursi, the end of Al-Baqarah and the last three surahs, that many Muslims recite for protection and as ruqyah.'],
      ['Is the Manzil from the Sunnah?', 'The collection as a whole was put together by later scholars. Several of its passages have their own authentic hadith, for example Ayat al-Kursi before sleep (Sahih al-Bukhari 2311) and the last two ayahs of Al-Baqarah at night (Sahih al-Bukhari 5009).'],
      ['Can I listen to the Manzil?', 'Yes. All its ayat can be played in order, with the Arabic text and a translation, and you can mark each day you complete it.'],
    ],
    ar: [
      ['ما هو المنزل؟', 'مجموعة من آيات القرآن الكريم، منها الفاتحة وآية الكرسي وخواتيم البقرة والسور الثلاث الأخيرة، يقرؤها كثير من المسلمين للتحصين والرقية.'],
      ['هل ورد المنزل في السنة؟', 'جمعه بهذا الترتيب علماء متأخرون، ولعدد من آياته أحاديث صحيحة خاصة بها، مثل آية الكرسي قبل النوم (صحيح البخاري 2311) وآخر آيتين من البقرة ليلًا (صحيح البخاري 5009).'],
      ['هل يمكنني الاستماع إلى المنزل؟', 'نعم. تُشغَّل آياته كلها بالترتيب مع النص والترجمة، ويمكنك تعليم كل يوم أتممته.'],
    ],
  },
  '/qiraat': {
    en: [
      ["What are the Qira'at?", "The Qira'at are the authentic ways of reciting the Quran, passed down from the Prophet ﷺ by unbroken chains. Ten readings are accepted, each named after an imam and each with two narrators."],
      ['What is the difference between Hafs and Warsh?', "Hafs narrates from Asim and Warsh narrates from Nafi'. They differ in some rules of pronunciation and in some words. Hafs is the most widespread today, and Warsh is common in North and West Africa."],
      ["Which Qira'at can I listen to?", "Hafs, Shu'bah, Warsh, Qalun, ad-Duri, as-Susi, al-Bazzi, Qunbul, Ibn Dhakwan, Khalaf and more, recited by well-known reciters."],
    ],
    ar: [
      ['ما القراءات القرآنية؟', 'هي الأوجه الصحيحة لتلاوة القرآن المنقولة عن النبي ﷺ بأسانيد متصلة، والمعتمد منها عشر قراءات، كل قراءة منسوبة إلى إمام وله راويان.'],
      ['ما الفرق بين رواية حفص ورواية ورش؟', 'حفص يروي عن عاصم وورش يروي عن نافع، وبينهما اختلاف في بعض أحكام النطق وبعض الكلمات. ورواية حفص هي الأكثر انتشارًا اليوم، ورواية ورش شائعة في شمال أفريقيا وغربها.'],
      ['ما الروايات التي يمكنني الاستماع إليها؟', 'حفص وشعبة وورش وقالون والدوري والسوسي والبزي وقنبل وابن ذكوان وخلف وغيرها، بأصوات قرّاء معروفين.'],
    ],
  },
  '/learn': {
    en: [
      ['How do I start learning to read the Quran?', 'Begin with the Arabic letters and the Noorani Qaida, then read short surahs word by word while listening, and learn the rules of tajweed step by step. The free path here follows this order.'],
      ['Are the lessons free?', 'Yes. All lessons, courses and quizzes are free, and you do not need an account to use them.'],
      ['What can I learn here?', 'Arabic letters and Quran reading, makharij and tajweed, pronunciation practice, Islamic courses made of explained hadiths, the stories of the prophets and the ten Qira’at.'],
    ],
    ar: [
      ['كيف أبدأ تعلّم قراءة القرآن؟', 'ابدأ بالحروف العربية والقاعدة النورانية، ثم اقرأ السور القصيرة كلمة كلمة مع الاستماع، وتعلّم أحكام التجويد خطوة بخطوة. والمسار المجاني هنا مرتّب على هذا النحو.'],
      ['هل الدروس مجانية؟', 'نعم. الدروس والدورات والاختبارات كلها مجانية ولا تحتاج إلى حساب.'],
      ['ماذا أتعلّم هنا؟', 'الحروف العربية وقراءة القرآن، والمخارج والتجويد، والتدرّب على النطق، ودورات من أحاديث مشروحة، وقصص الأنبياء، والقراءات العشر.'],
    ],
  },
  '/learn/tajweed': {
    en: [
      ['What is tajweed?', 'Tajweed is reciting the Quran correctly: giving every letter its right place of articulation and its qualities.'],
      ['What are makharij?', 'Makharij are the places in the mouth and throat where the Arabic letters are formed. They are the first thing to learn for a correct recitation.'],
      ['What are the rules of noon sakinah and tanween?', 'There are four: izhar (clear), idgham (merging), iqlab (changing to meem) and ikhfa (hiding). Each is shown here with words of the Quran that you can hear.'],
    ],
    ar: [
      ['ما التجويد؟', 'هو تلاوة القرآن تلاوة صحيحة بإعطاء كل حرف حقه من المخرج والصفات.'],
      ['ما مخارج الحروف؟', 'هي مواضع خروج الحروف من الفم والحلق، وهي أول ما يُتعلَّم لتصحيح التلاوة.'],
      ['ما أحكام النون الساكنة والتنوين؟', 'أربعة: الإظهار والإدغام والإقلاب والإخفاء، ولكل حكم هنا أمثلة من القرآن الكريم يمكنك سماعها.'],
    ],
  },
  '/kids/quran': {
    en: [
      ['How can my child start learning the Quran?', 'With the Arabic letters and their sounds, then the Noorani Qaida, then short surahs heard and repeated word by word. The lessons here open one after another in this order.'],
      ['Is it safe for children?', 'There are no ads and no account is needed. The child’s progress is kept only on your own device.'],
      ['Which surahs should children memorise first?', 'Usually Al-Fatihah and then the short surahs at the end of the Quran, such as An-Nas, Al-Falaq and Al-Ikhlas.'],
    ],
    ar: [
      ['كيف يبدأ طفلي تعلّم القرآن؟', 'بالحروف العربية وأصواتها، ثم القاعدة النورانية، ثم السور القصيرة سماعًا وترديدًا كلمة كلمة، والدروس هنا تُفتح بهذا الترتيب.'],
      ['هل القسم آمن للأطفال؟', 'لا إعلانات ولا حاجة إلى حساب، ويُحفظ تقدّم الطفل على جهازك فقط.'],
      ['ما أول السور التي يحفظها الطفل؟', 'يُبدأ عادةً بالفاتحة ثم قصار السور في آخر المصحف مثل الناس والفلق والإخلاص.'],
    ],
  },
  '/news': {
    en: [
      ['Where does the Islamic news come from?', 'From named publishers such as Al Jazeera, Saudi Gazette, Arab News, UN News and UNA-OIC. We show the headline and a short summary with a link to the publisher’s own page.'],
      ['How often is the news updated?', 'Through the day, as the publishers release new stories.'],
      ['Can I see only Hajj and Umrah news?', 'Yes. Choose the subject, and also the region, the date or the language.'],
    ],
    ar: [
      ['ما مصدر الأخبار؟', 'ناشرون معروفون مثل الجزيرة وسعودي غازيت وعرب نيوز وأخبار الأمم المتحدة ويونا، ونعرض العنوان وملخصًا قصيرًا مع رابط صفحة الناشر.'],
      ['متى تُحدَّث الأخبار؟', 'على مدار اليوم كلما نشر الناشرون أخبارًا جديدة.'],
      ['هل يمكنني عرض أخبار الحج والعمرة فقط؟', 'نعم. اختر الموضوع، ويمكنك اختيار المنطقة أو التاريخ أو اللغة أيضًا.'],
    ],
  },
  '/talks': {
    en: [
      ['Which speakers can I watch?', 'Mufti Menk, Yasir Qadhi, Nouman Ali Khan, Yaqeen Institute, Zad TV and others, in English and Arabic.'],
      ['Are the videos from the speakers themselves?', 'Yes. Every talk plays from the speaker’s or the institute’s own official channel.'],
      ['How do I find a talk on one subject?', 'Choose a subject such as Quran, seerah, fiqh or family, or search by speaker or title.'],
    ],
    ar: [
      ['من المحاضرون المتاحون؟', 'المفتي منك وياسر قاضي ونعمان علي خان ومعهد يقين وقناة زاد وغيرهم، بالعربية والإنجليزية.'],
      ['هل المقاطع من قنوات المحاضرين أنفسهم؟', 'نعم. تُعرض كل محاضرة من القناة الرسمية للمحاضر أو المؤسسة.'],
      ['كيف أجد محاضرة في موضوع معيّن؟', 'اختر الموضوع مثل القرآن أو السيرة أو الفقه أو الأسرة، أو ابحث باسم المحاضر أو العنوان.'],
    ],
  },
  '/nasheeds': {
    en: [
      ['What is a nasheed?', 'A nasheed is a song with Islamic words, such as praise of Allah, love of the Prophet ﷺ or good character. A qasidah is a poem, often in praise of the Prophet ﷺ.'],
      ['Are there nasheeds without music?', 'Yes. There is a voice-only list of nasheeds without instruments.'],
      ['Are there nasheeds for children?', 'Yes, there is a list for children, and lists for Ramadan, Eid and Hajj.'],
    ],
    ar: [
      ['ما النشيد؟', 'غناء بكلمات إسلامية كتمجيد الله ومحبة النبي ﷺ ومكارم الأخلاق. والقصيدة شعر، كثير منه في مدح النبي ﷺ.'],
      ['هل توجد أناشيد بلا موسيقى؟', 'نعم. توجد قائمة للأناشيد الصوتية دون آلات.'],
      ['هل توجد أناشيد للأطفال؟', 'نعم، وتوجد كذلك قوائم لرمضان والعيد والحج.'],
    ],
  },
  '/ummah': {
    en: [
      ['How do I see the prayer times for my city?', 'Open Prayer Times and allow your location, or choose your city. You see Fajr, Dhuhr, Asr, Maghrib and Isha with the calculation method that was used. Follow your local mosque where it differs.'],
      ['How do I find the Qibla direction?', 'Open Qibla on your phone and allow the compass. The arrow points to the Kaaba in Makkah from where you are.'],
      ['What is today’s Hijri date?', 'It is shown at the top of the calendar here, by the Umm al-Qura calendar. It can differ by a day or two from the moon sighting in your country.'],
    ],
    ar: [
      ['كيف أعرف مواقيت الصلاة في مدينتي؟', 'افتح «مواقيت الصلاة» واسمح بالموقع أو اختر مدينتك، فتظهر أوقات الفجر والظهر والعصر والمغرب والعشاء مع طريقة الحساب. واتبع مسجدك المحلي إن اختلفت.'],
      ['كيف أعرف اتجاه القبلة؟', 'افتح «القبلة» على هاتفك واسمح باستخدام البوصلة، فيشير السهم إلى الكعبة المشرفة من مكانك.'],
      ['ما التاريخ الهجري اليوم؟', 'يظهر أعلى التقويم هنا حسب تقويم أم القرى، وقد يختلف يومًا أو يومين بحسب رؤية الهلال في بلدك.'],
    ],
  },
  '/competitions': {
    en: [
      ['What is in the Islamic quiz?', 'Questions on the Quran (name the surah, the missing word, the next ayah), hadith, the Seerah, the prophets and the 99 Names of Allah.'],
      ['Where do the answers come from?', 'Each answer shows the ayah or the hadith behind it, so you can learn from it.'],
      ['Do I need an account to play?', 'No. The quizzes are free and open to everyone, with daily, weekly and monthly challenges.'],
    ],
    ar: [
      ['ماذا في المسابقة الإسلامية؟', 'أسئلة عن القرآن (اسم السورة والكلمة الناقصة والآية التالية) والحديث والسيرة والأنبياء وأسماء الله الحسنى.'],
      ['ما مصدر الإجابات؟', 'تظهر مع كل إجابة الآية أو الحديث الذي بُنيت عليه لتستفيد منها.'],
      ['هل أحتاج إلى حساب؟', 'لا. الاختبارات مجانية ومفتوحة للجميع، مع تحديات يومية وأسبوعية وشهرية.'],
    ],
  },
  '/daily-newsletter': {
    en: [
      ['What is in the daily Islamic newsletter?', 'An ayah of the Quran, a hadith, a dua and a dhikr with their references, Islamic news, and the prayer times of your city.'],
      ['Which languages is it in?', 'Fourteen languages, among them English, Arabic, Urdu, Tamil, Bengali, Indonesian, Turkish, French and Russian. A part that has no published translation in your language is shown in English.'],
      ['How do I subscribe or stop?', 'Write your email address on this page; it is free. Every email has a link to unsubscribe or to change the language or city.'],
    ],
    ar: [
      ['ماذا في النشرة الإسلامية اليومية؟', 'آية وحديث ودعاء وذكر مع مراجعها، وأخبار إسلامية، ومواقيت الصلاة في مدينتك.'],
      ['بأي لغات تصدر؟', 'بأربع عشرة لغة، منها العربية والإنجليزية والأردية والتاميلية والبنغالية والإندونيسية والتركية والفرنسية والروسية، وما لا توجد له ترجمة منشورة يظهر بالإنجليزية.'],
      ['كيف أشترك أو ألغي الاشتراك؟', 'اكتب بريدك في هذه الصفحة، والاشتراك مجاني، وفي كل رسالة رابط لإلغاء الاشتراك أو تغيير اللغة أو المدينة.'],
    ],
  },
  '/quran-video-maker': {
    en: [
      ['How do I make a Quran video for TikTok, Reels or Shorts?', 'Sign in free and open the Creator Studio. Choose the surah and ayahs, choose a reciter or upload your own recitation, pick a template or background, check the timing of the words and export the video.'],
      ['What size and length are the videos?', 'Vertical 9:16 MP4 (1080×1920), from 30 seconds to 3 minutes, ready for Instagram Reels, TikTok, YouTube Shorts, Facebook Reels and Snapchat.'],
      ['Is the Quran video maker free?', 'Yes. Uploads and finished videos are kept for 24 hours, so download your video when it is ready.'],
    ],
    ar: [
      ['كيف أصنع مقطعًا قرآنيًا لـ TikTok أو Reels أو Shorts؟', 'سجّل الدخول مجانًا وافتح استوديو المبدعين، ثم اختر السورة والآيات، والقارئ أو ارفع تلاوتك، واختر قالبًا أو خلفية، وراجع توقيت الكلمات ثم صدّر المقطع.'],
      ['ما مقاس المقاطع ومدتها؟', 'مقاطع MP4 عمودية 9:16 (1080×1920) من 30 ثانية إلى 3 دقائق، جاهزة لـ Instagram Reels وTikTok وYouTube Shorts وFacebook Reels وSnapchat.'],
      ['هل صانع المقاطع القرآنية مجاني؟', 'نعم. وتُحفظ الملفات المرفوعة والمقاطع الجاهزة 24 ساعة، فنزّل مقطعك حين يكتمل.'],
    ],
  },
  '/99-names-of-allah': {
    en: [
      ['What does Asma ul Husna mean?', 'Asma ul Husna (al-Asma’ al-Husna) means “the Most Beautiful Names”. The expression is used in the Quran for the names of Allah, for example in 7:180, 17:110, 20:8 and 59:24.'],
      ['How many names of Allah are there?', 'A hadith in Sahih al-Bukhari and Sahih Muslim speaks of ninety-nine names, one hundred less one. This page shows the well-known list of 99.'],
    ],
    ar: [],
  },
  '/ayatul-kursi': {
    en: [
      ['Where is Ayatul Kursi in the Quran?', 'Ayatul Kursi is ayah 255 of Surah Al-Baqarah (2:255), in the third juz.'],
      ['What does Ayatul Kursi mean?', '“Kursi” is usually translated as footstool or chair, so the name means “the Verse of the Kursi”. The ayah speaks of the oneness of Allah, His life, knowledge and power over the heavens and the earth.'],
      ['How can I listen to Ayatul Kursi?', 'Open Surah Al-Baqarah at ayah 255 on Quran Studio, choose a reciter and press play. The words are lit as they are recited.'],
    ],
    ar: [],
  },
  '/quranic-duas': {
    en: [
      ['What are the Rabbana duas?', 'They are supplications in the Quran that begin with the word “Rabbana”, which means “our Lord”. One of the best known is in Surah Al-Baqarah, 2:201.'],
      ['Where do these duas come from?', 'Each one is taken from an ayah of the Quran. Its surah and ayah number stand under it, with a link to read and hear it in its place.'],
    ],
    ar: [],
  },
  '/40-hadith-nawawi': {
    en: [
      ['How many hadiths are in the 40 Hadith of an-Nawawi?', 'There are 42 hadiths, although the collection is known as the Forty.'],
      ['Who was Imam an-Nawawi?', 'Yahya ibn Sharaf an-Nawawi (631–676 AH / 1233–1277 CE) was a scholar of hadith and Shafi‘i law from Nawa in Syria. He also wrote Riyad as-Salihin.'],
    ],
    ar: [],
  },
  '/40-hadith-qudsi': {
    en: [
      ['What is a hadith qudsi?', 'A hadith in which the Prophet Muhammad ﷺ relates words of Allah.'],
      ['What is the difference between a hadith qudsi and the Quran?', 'The Quran is the word of Allah in its exact wording and is recited in prayer. A hadith qudsi is not part of the Quran and is not recited in prayer in its place.'],
    ],
    ar: [],
  },
};
