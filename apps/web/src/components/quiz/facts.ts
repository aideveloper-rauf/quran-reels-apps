/**
 * Questions with a fixed answer. Every one carries the ayah or hadith it rests on ("11:37", or "b:8@8" = Sahih Bukhari 8,
 * place 8 in our Hadith page; "m:" = Sahih Muslim), shown with a link after the answer. The first option is the right one.
 */
import type { Two } from '../media/media.ts';

export type FactCat = 'prophets' | 'seerah' | 'worship' | 'hadith' | 'stories';
export interface Fact {
  c: FactCat;
  q: Two;
  o: [Two, Two, Two, Two];
  ref: string;
}
const f = (c: FactCat, ref: string, q: Two, ...o: [Two, Two, Two, Two]): Fact => ({ c, ref, q, o });

const NUH: Two = ['Nuh (Noah)', 'نوح عليه السلام'];
const IBRAHIM: Two = ['Ibrahim (Abraham)', 'إبراهيم عليه السلام'];
const MUSA: Two = ['Musa (Moses)', 'موسى عليه السلام'];
const ISA: Two = ['Isa (Jesus)', 'عيسى عليه السلام'];
const YUNUS: Two = ['Yunus (Jonah)', 'يونس عليه السلام'];
const YUSUF: Two = ['Yusuf (Joseph)', 'يوسف عليه السلام'];
const YAQUB: Two = ['Yaqub (Jacob)', 'يعقوب عليه السلام'];
const DAWUD: Two = ['Dawud (David)', 'داود عليه السلام'];
const SULAYMAN: Two = ['Sulayman (Solomon)', 'سليمان عليه السلام'];
const HARUN: Two = ['Harun (Aaron)', 'هارون عليه السلام'];
const ISMAIL: Two = ['Ismail (Ishmael)', 'إسماعيل عليه السلام'];
const HUD: Two = ['Hud', 'هود عليه السلام'];
const SALIH: Two = ['Salih', 'صالح عليه السلام'];
const SHUAYB: Two = ['Shuayb', 'شعيب عليه السلام'];
const ZAKARIYYA: Two = ['Zakariyya (Zechariah)', 'زكريا عليه السلام'];
const YAHYA: Two = ['Yahya (John)', 'يحيى عليه السلام'];
const ADAM: Two = ['Adam', 'آدم عليه السلام'];
const IDRIS: Two = ['Idris', 'إدريس عليه السلام'];
const AYYUB: Two = ['Ayyub (Job)', 'أيوب عليه السلام'];
const num = (n: string): Two => [n, n];

export const FACTS: Fact[] = [
  // Prophets
  f('prophets', '11:37', ['Which prophet was told by Allah to build the ark?', 'من النبي الذي أمره الله ببناء السفينة؟'], NUH, MUSA, YUNUS, HUD),
  f('prophets', '29:14', ['How long did Nuh stay among his people, according to the Quran?', 'كم لبث نوح عليه السلام في قومه كما في القرآن؟'], ['1000 years less 50', 'ألف سنة إلا خمسين عامًا'], ['300 years', 'ثلاثمئة سنة'], ['500 years', 'خمسمئة سنة'], ['100 years', 'مئة سنة']),
  f('prophets', '37:142', ['Which prophet was swallowed by the fish?', 'من النبي الذي التقمه الحوت؟'], YUNUS, NUH, AYYUB, IDRIS),
  f('prophets', '21:69', ['For which prophet did Allah make the fire cool and safe?', 'من النبي الذي جعل الله النار عليه بردًا وسلامًا؟'], IBRAHIM, MUSA, SALIH, DAWUD),
  f('prophets', '20:20', ['Whose staff became a moving snake by the will of Allah?', 'من النبي الذي صارت عصاه حية تسعى بإذن الله؟'], MUSA, SULAYMAN, ZAKARIYYA, SHUAYB),
  f('prophets', '4:164', ['To which prophet did Allah speak directly, as Surah An-Nisa says?', 'من النبي الذي كلّمه الله تكليمًا كما في سورة النساء؟'], MUSA, YUSUF, SHUAYB, YAHYA),
  f('prophets', '20:30', ['Who was the brother of Musa?', 'من أخو موسى عليه السلام؟'], HARUN, YAHYA, ISMAIL, SALIH),
  f('prophets', '34:10', ['For which prophet did Allah make iron soft?', 'من النبي الذي ألان الله له الحديد؟'], DAWUD, SULAYMAN, NUH, IDRIS),
  f('prophets', '17:55', ['To which prophet was the Zabur (Psalms) given?', 'من النبي الذي آتاه الله الزبور؟'], DAWUD, ISA, MUSA, IBRAHIM),
  f('prophets', '27:16', ['Which prophet said he was taught the language of birds?', 'من النبي الذي قال: عُلّمنا منطق الطير؟'], SULAYMAN, YUSUF, YAQUB, YUNUS),
  f('prophets', '3:47', ['Which prophet was born to a mother whom no man had touched?', 'من النبي الذي وُلد لأم لم يمسسها بشر؟'], ISA, YAHYA, ISMAIL, MUSA),
  f('prophets', '19:7', ['Whose name had never been given to anyone before?', 'من النبي الذي لم يُجعل له من قبل سميّ؟'], YAHYA, IDRIS, YUNUS, AYYUB),
  f('prophets', '12:4', ['Who saw eleven stars, the sun and the moon prostrating in a dream?', 'من رأى في المنام أحد عشر كوكبًا والشمس والقمر ساجدين؟'], YUSUF, IBRAHIM, DAWUD, SULAYMAN),
  f('prophets', '12:84', ["Whose eyes turned white from grief over his son?", 'من ابيضّت عيناه من الحزن على ابنه؟'], YAQUB, NUH, ZAKARIYYA, ADAM),
  f('prophets', '7:73', ['Which prophet was sent to Thamud, with the she-camel as a sign?', 'من النبي الذي أُرسل إلى ثمود وكانت الناقة آيته؟'], SALIH, HUD, SHUAYB, YUNUS),
  f('prophets', '7:65', ["Which prophet was sent to the people of 'Ad?", 'من النبي الذي أُرسل إلى عاد؟'], HUD, SALIH, NUH, SHUAYB),
  f('prophets', '7:85', ['Which prophet was sent to Madyan?', 'من النبي الذي أُرسل إلى مدين؟'], SHUAYB, HUD, YUSUF, HARUN),
  f('prophets', '2:127', ['Who raised the foundations of the House together with Ibrahim?', 'من رفع قواعد البيت مع إبراهيم عليه السلام؟'], ISMAIL, YAQUB, HARUN, YUSUF),
  f('prophets', '2:31', ['Whom did Allah teach the names of all things?', 'من الذي علّمه الله الأسماء كلها؟'], ADAM, IDRIS, SULAYMAN, IBRAHIM),
  f('prophets', '3:37', ['Who was given the care of Maryam?', 'من كفل مريم عليها السلام؟'], ZAKARIYYA, YAHYA, HARUN, DAWUD),

  // Seerah
  f('seerah', 'b:3851@3672', ['How old was the Prophet ﷺ when revelation first came to him?', 'كم كان عمر النبي ﷺ عندما نزل عليه الوحي أول مرة؟'], num('40'), num('25'), num('35'), num('50')),
  f('seerah', 'b:3@3', ['In which cave did the first revelation come?', 'في أي غار نزل الوحي أول مرة؟'], ['Hira', 'غار حراء'], ['Thawr', 'غار ثور'], ['The cave of Uhud', 'غار أُحد'], ['The cave of Surah Al-Kahf', 'كهف أصحاب الكهف']),
  f('seerah', 'b:3@3', ['To whom did the Prophet ﷺ go first after the revelation in Hira?', 'إلى من ذهب النبي ﷺ أولًا بعد نزول الوحي في حراء؟'], ['Khadijah', 'خديجة رضي الله عنها'], ['Aishah', 'عائشة رضي الله عنها'], ['Abu Bakr', 'أبو بكر رضي الله عنه'], ['Umar', 'عمر رضي الله عنه']),
  f('seerah', 'b:3902@3723', ['How many years did the Prophet ﷺ stay in Makkah after revelation began?', 'كم سنة أقام النبي ﷺ في مكة بعد بدء الوحي؟'], num('13'), num('10'), num('7'), num('23')),
  f('seerah', 'b:3902@3723', ['How many years did the Prophet ﷺ live in Madinah after the Hijrah?', 'كم سنة عاش النبي ﷺ في المدينة بعد الهجرة؟'], num('10'), num('13'), num('5'), num('20')),
  f('seerah', 'b:3902@3723', ['At what age did the Prophet ﷺ pass away?', 'كم كان عمر النبي ﷺ حين توفي؟'], num('63'), num('60'), num('70'), num('53')),
  f('seerah', 'b:3653@3482', ['Who was with the Prophet ﷺ in the cave on the way to Madinah?', 'من كان مع النبي ﷺ في الغار في طريق الهجرة؟'], ['Abu Bakr', 'أبو بكر رضي الله عنه'], ['Ali', 'علي رضي الله عنه'], ['Umar', 'عمر رضي الله عنه'], ['Bilal', 'بلال رضي الله عنه']),
  f('seerah', '3:123', ['At which battle did Allah give the believers victory while they were few?', 'في أي غزوة نصر الله المؤمنين وهم قلة؟'], ['Badr', 'بدر'], ['Uhud', 'أُحد'], ['Hunayn', 'حنين'], ['Khaybar', 'خيبر']),
  f('seerah', '9:25', ['On which day did their great number please the believers but not help them?', 'في أي يوم أعجبت المؤمنين كثرتهم فلم تُغنِ عنهم شيئًا؟'], ['Hunayn', 'حنين'], ['Badr', 'بدر'], ['Uhud', 'أُحد'], ['The Trench', 'الخندق']),
  f('seerah', '17:1', ['To where was the Prophet ﷺ taken by night from al-Masjid al-Haram?', 'إلى أين أُسري بالنبي ﷺ من المسجد الحرام؟'], ['Al-Masjid al-Aqsa', 'المسجد الأقصى'], ['The mosque of Quba', 'مسجد قباء'], ["The Prophet's Mosque", 'المسجد النبوي'], ['Mount Sinai', 'جبل الطور']),
  f('seerah', '33:37', ['Which companion is mentioned by name in the Quran?', 'من الصحابي الذي ذُكر اسمه في القرآن؟'], ['Zayd', 'زيد رضي الله عنه'], ['Abu Bakr', 'أبو بكر رضي الله عنه'], ['Bilal', 'بلال رضي الله عنه'], ['Uthman', 'عثمان رضي الله عنه']),
  f('seerah', '61:6', ["By which name did Isa give good news of the Prophet ﷺ?", 'بأي اسم بشّر عيسى عليه السلام بالنبي ﷺ؟'], ['Ahmad', 'أحمد'], ['Mahmud', 'محمود'], ['Mustafa', 'مصطفى'], ['Taha', 'طه']),
  f('seerah', '33:40', ['What does Surah Al-Ahzab call the Prophet ﷺ, after “Messenger of Allah”?', 'بماذا وصفت سورة الأحزاب النبي ﷺ بعد «رسول الله»؟'], ['Last of the prophets', 'خاتم النبيين'], ['First of the prophets', 'أول النبيين'], ['Father of the believers', 'أبو المؤمنين'], ['King of the Arabs', 'ملك العرب']),
  f('seerah', '48:18', ['Where did the believers pledge allegiance in the ayah of Surah Al-Fath?', 'أين بايع المؤمنون النبي ﷺ في آية سورة الفتح؟'], ['Under the tree', 'تحت الشجرة'], ['In the cave', 'في الغار'], ['Beside the well', 'عند البئر'], ['On Mount Uhud', 'على جبل أُحد']),

  // Worship
  f('worship', 'b:8@8', ['On how many things is Islam built?', 'على كم بُني الإسلام؟'], num('5'), num('4'), num('6'), num('7')),
  f('worship', 'b:528@517', ['To what did the Prophet ﷺ compare the five daily prayers?', 'بماذا شبّه النبي ﷺ الصلوات الخمس؟'], ['Bathing in a river five times a day', 'الاغتسال في نهر خمس مرات كل يوم'], ['A tall mountain', 'جبل عالٍ'], ['A shady tree', 'شجرة ظليلة'], ['A strong wall', 'جدار متين']),
  f('worship', '2:185', ['In which month was the Quran sent down?', 'في أي شهر أُنزل القرآن؟'], ['Ramadan', 'رمضان'], ['Rajab', 'رجب'], ['Muharram', 'محرم'], ['Dhu al-Hijjah', 'ذو الحجة']),
  f('worship', '2:183', ["What is the purpose of fasting, in Surah Al-Baqarah?", 'ما الغاية من الصيام كما في سورة البقرة؟'], ['To gain taqwa', 'تحقيق التقوى'], ['To save food', 'توفير الطعام'], ['To gain wealth', 'كسب المال'], ['To rest from work', 'الراحة من العمل']),
  f('worship', '2:144', ['Towards which mosque do Muslims turn in prayer?', 'إلى أي مسجد يتوجه المسلمون في صلاتهم؟'], ['Al-Masjid al-Haram', 'المسجد الحرام'], ["The Prophet's Mosque", 'المسجد النبوي'], ['Al-Masjid al-Aqsa', 'المسجد الأقصى'], ['The mosque of Quba', 'مسجد قباء']),
  f('worship', '9:60', ['How many kinds of people can receive zakat, in Surah At-Tawbah?', 'كم عدد مصارف الزكاة في سورة التوبة؟'], num('8'), num('5'), num('6'), num('10')),
  f('worship', '62:9', ['What should believers leave when the Friday prayer is called?', 'ماذا يترك المؤمنون إذا نودي لصلاة الجمعة؟'], ['Trade', 'البيع'], ['Fasting', 'الصيام'], ['Reciting the Quran', 'تلاوة القرآن'], ['Giving charity', 'الصدقة']),
  f('worship', '5:6', ['What is washed first in the wudu ayah?', 'ما أول ما يُغسل في آية الوضوء؟'], ['The face', 'الوجه'], ['The feet', 'القدمان'], ['The head', 'الرأس'], ['The arms', 'اليدان إلى المرفقين']),
  f('worship', '3:97', ['On whom is Hajj a duty?', 'على من يجب الحج؟'], ['Whoever is able to make the journey', 'من استطاع إليه سبيلًا'], ['Only people of Makkah', 'أهل مكة فقط'], ['Only scholars', 'العلماء فقط'], ['Only the wealthy of Arabia', 'أغنياء العرب فقط']),
  f('worship', '97:3', ['Laylat al-Qadr is better than how many months?', 'ليلة القدر خير من كم شهر؟'], ['1000', 'ألف شهر'], ['100', 'مئة شهر'], ['12', 'اثني عشر شهرًا'], ['70', 'سبعين شهرًا']),
  f('worship', '2:158', ['Which two hills are “among the symbols of Allah”?', 'ما الموضعان اللذان هما «من شعائر الله»؟'], ['As-Safa and Al-Marwah', 'الصفا والمروة'], ['Uhud and Thawr', 'أُحد وثور'], ['Hira and Thawr', 'حراء وثور'], ['Sinai and Uhud', 'الطور وأُحد']),
  f('worship', '9:36', ['How many of the twelve months are sacred?', 'كم عدد الأشهر الحرم من الاثني عشر شهرًا؟'], num('4'), num('1'), num('3'), num('6')),
  f('worship', 'b:1773@1699', ['What is the reward of an accepted Hajj?', 'ما جزاء الحج المبرور؟'], ['Paradise', 'الجنة'], ['Long life', 'طول العمر'], ['Wealth', 'المال'], ['Knowledge', 'العلم']),

  // Hadith
  f('hadith', 'b:1@1', ['Complete the hadith: the reward of deeds depends upon…', 'أكمل الحديث: إنما الأعمال بـ…'], ['The intentions', 'النيات'], ['Their number', 'الكثرة'], ['The time', 'الوقت'], ['The place', 'المكان']),
  f('hadith', 'b:5027@4801', ['Who are the best among you, in the hadith?', 'من خيركم كما في الحديث؟'], ['Those who learn the Quran and teach it', 'من تعلّم القرآن وعلّمه'], ['Those who travel the most', 'من أكثر السفر'], ['Those who speak the most', 'من أكثر الكلام'], ['Those who own the most', 'من كثر ماله']),
  f('hadith', 'b:13@13', ['None of you truly believes until he wishes for his brother…', 'لا يؤمن أحدكم حتى يحب لأخيه…'], ['What he likes for himself', 'ما يحب لنفسه'], ['A long life', 'طول العمر'], ['A safe journey', 'سفرًا آمنًا'], ['Half of his wealth', 'نصف ماله']),
  f('hadith', 'b:10@10', ['From what are Muslims safe with a true Muslim?', 'ممَّ يسلم المسلمون من المسلم؟'], ['His tongue and his hand', 'لسانه ويده'], ['His questions', 'أسئلته'], ['His poverty', 'فقره'], ['His silence', 'صمته']),
  f('hadith', 'b:6114@5856', ['Who is the strong one, in the hadith?', 'من الشديد كما في الحديث؟'], ['The one who controls himself in anger', 'الذي يملك نفسه عند الغضب'], ['The best wrestler', 'الذي يصرع الناس'], ['The fastest runner', 'أسرع الناس'], ['The one with many helpers', 'من كثر أعوانه']),
  f('hadith', 'b:6464@6199', ['Which deeds are most beloved to Allah?', 'ما أحب الأعمال إلى الله؟'], ['The most constant, even if few', 'أدومها وإن قلّ'], ['The largest, done once', 'أكبرها ولو مرة'], ['Those people see', 'ما يراه الناس'], ['Those done while travelling', 'ما كان في السفر']),
  f('hadith', 'b:6018@5764', ['Whoever believes in Allah and the Last Day should speak good or…', 'من كان يؤمن بالله واليوم الآخر فليقل خيرًا أو…'], ['Keep quiet', 'ليصمت'], ['Leave the room', 'ليخرج'], ['Write it down', 'ليكتب'], ['Raise his voice', 'ليرفع صوته']),
  f('hadith', 'm:534@535', ['What is half of faith, in the hadith of Sahih Muslim?', 'ما شطر الإيمان في حديث صحيح مسلم؟'], ['Cleanliness', 'الطهور'], ['Travel', 'السفر'], ['Strength', 'القوة'], ['Trade', 'التجارة']),
  f('hadith', 'b:38@38', ['What is promised to one who fasts Ramadan with faith, hoping for reward?', 'ما جزاء من صام رمضان إيمانًا واحتسابًا؟'], ['His past sins are forgiven', 'غُفر له ما تقدم من ذنبه'], ['He will never be ill', 'لا يمرض أبدًا'], ['He will become rich', 'يصير غنيًا'], ['He need not pray', 'تسقط عنه الصلاة']),
  f('hadith', 'b:1903@1826', ['Which fasting does Allah have no need of?', 'أي صيام ليس لله حاجة فيه؟'], ['With false speech and bad deeds', 'مع قول الزور والعمل به'], ['Of a traveller', 'صيام المسافر'], ['In winter', 'الصيام في الشتاء'], ['Outside Ramadan', 'الصيام في غير رمضان']),

  // Stories and general knowledge from the Quran
  f('stories', '27:30', ["Whose letter began with “In the name of Allah, the Most Merciful”?", 'من صاحب الكتاب الذي بدأ بـ«بسم الله الرحمن الرحيم»؟'], SULAYMAN, YUSUF, MUSA, DAWUD),
  f('stories', '2:97', ["Which angel brought the Quran down to the Prophet's heart ﷺ?", 'من الملَك الذي نزّل القرآن على قلب النبي ﷺ؟'], ['Jibril (Gabriel)', 'جبريل عليه السلام'], ['Mikal (Michael)', 'ميكال عليه السلام'], ['Malik', 'مالك عليه السلام'], ['Harut', 'هاروت']),
  f('stories', '43:77', ['Which angel will the people of Hell call out to?', 'من الملَك الذي يناديه أهل النار؟'], ['Malik', 'مالك'], ['Jibril', 'جبريل'], ['Mikal', 'ميكال'], ['Marut', 'ماروت']),
  f('stories', '69:17', ['How many will carry the Throne on that Day?', 'كم يحمل العرش يومئذ؟'], num('8'), num('4'), num('7'), num('12')),
  f('stories', '15:44', ['How many gates does Hell have?', 'كم بابًا لجهنم؟'], num('7'), num('8'), num('5'), num('19')),
  f('stories', '7:54', ['In how many days did Allah create the heavens and the earth?', 'في كم يوم خلق الله السماوات والأرض؟'], num('6'), num('7'), num('3'), num('40')),
  f('stories', '28:76', ['Whose treasure keys were heavy even for a group of strong men?', 'من الذي كانت مفاتح كنوزه تنوء بالعصبة أولي القوة؟'], ['Qarun', 'قارون'], ['Haman', 'هامان'], ['Pharaoh', 'فرعون'], ['Abu Lahab', 'أبو لهب']),
  f('stories', '31:13', ['Who advised his son not to associate anything with Allah?', 'من الذي وعظ ابنه ألّا يشرك بالله؟'], ['Luqman', 'لقمان'], ['Dhul-Qarnayn', 'ذو القرنين'], ['Qarun', 'قارون'], ['Talut', 'طالوت']),
  f('stories', '18:94', ['Who was asked to build a barrier against Yajuj and Majuj?', 'من الذي طُلب منه بناء سد دون يأجوج ومأجوج؟'], ['Dhul-Qarnayn', 'ذو القرنين'], ['Sulayman', 'سليمان عليه السلام'], ['Luqman', 'لقمان'], ['Talut', 'طالوت']),
  f('stories', '18:25', ['How long did the People of the Cave stay in their cave?', 'كم لبث أصحاب الكهف في كهفهم؟'], ['309 years', '309 سنين'], ['100 years', '100 سنة'], ['40 years', '40 سنة'], ['950 years', '950 سنة']),
  f('stories', '18:18', ['Which animal was with the People of the Cave?', 'أي حيوان كان مع أصحاب الكهف؟'], ['A dog', 'كلب'], ['A camel', 'ناقة'], ['A horse', 'فرس'], ['A sheep', 'شاة']),
  f('stories', '27:22', ['Which bird brought Sulayman news from Saba (Sheba)?', 'أي طائر جاء سليمان بنبأ من سبأ؟'], ['The hoopoe', 'الهدهد'], ['The crow', 'الغراب'], ['The dove', 'الحمامة'], ['The falcon', 'الصقر']),
  f('stories', '3:96', ['Where is the first House of worship set up for mankind?', 'أين أول بيت وُضع للناس؟'], ['Makkah (Bakkah)', 'مكة (بكة)'], ['Madinah', 'المدينة'], ['Jerusalem', 'القدس'], ['Madyan', 'مدين']),
  f('stories', '16:68', ['Which creature did Allah inspire to make homes in mountains and trees?', 'أي مخلوق أوحى الله إليه أن يتخذ من الجبال والشجر بيوتًا؟'], ['The bee', 'النحل'], ['The ant', 'النمل'], ['The spider', 'العنكبوت'], ['The bird', 'الطير']),
  f('stories', '2:261', ['Charity in the way of Allah is like one seed that grows how many ears of grain?', 'الإنفاق في سبيل الله كحبة أنبتت كم سنبلة؟'], num('7'), num('10'), num('3'), num('100')),
  f('stories', '9:36', ['How many months are there in the register of Allah?', 'كم عدة الشهور عند الله؟'], num('12'), num('10'), num('13'), num('4')),
];
