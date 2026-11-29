export type UiLocale = 'en' | 'ar';

export const UI_TEXT: Record<
  UiLocale,
  {
    appTitle: string;
    phaseBadge: string;
    principleTitle: string;
    principleBody: string;
    nav: {
      status: string;
      wizard: string;
      quran: string;
      alignment: string;
      render: string;
      workspace: string;
      account: string;
      accountSignedIn: string;
    };
  }
> = {
  en: {
    appTitle: 'AI Quran Reels Creator',
    phaseBadge: 'Phase 5 · Beta-Ready Studio',
    principleTitle: 'Non-Negotiable Quran Integrity Principle',
    principleBody:
      'AI may assist with search, recognition, alignment, recommendations, and editing. AI must never generate, rewrite, autocorrect, or silently alter canonical Quranic Arabic text.',
    nav: {
      status: 'Dashboard',
      wizard: 'Create Quran Reel',
      quran: 'Quran Library',
      alignment: 'Alignment Studio',
      render: 'Verify & Render',
      workspace: 'My Projects & Media',
      account: 'Sign In / Register',
      accountSignedIn: 'Account',
    },
  },
  ar: {
    appTitle: 'منشئ ريلز القرآن بالذكاء الاصطناعي',
    phaseBadge: 'المرحلة ٥ · استوديو جاهز للتجربة',
    principleTitle: 'مبدأ سلامة النص القرآني غير القابل للتفاوض',
    principleBody:
      'يساعد الذكاء الاصطناعي في البحث والتعرف والمزامنة والتوصيات والتحرير، ولا يُسمح له أبداً بتوليد النص القرآني أو إعادة كتابته أو تعديله.',
    nav: {
      status: 'لوحة التحكم',
      wizard: 'إنشاء ريل قرآني',
      quran: 'مكتبة القرآن',
      alignment: 'استوديو المزامنة',
      render: 'التحقق والإخراج',
      workspace: 'مشاريعي والوسائط',
      account: 'تسجيل الدخول / إنشاء حساب',
      accountSignedIn: 'الحساب',
    },
  },
};
