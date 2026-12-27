/** The "Sadaka Now" button: opens the page where people can support Quran Studio itself. */
import { HandHeart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLang } from '../site/lang.ts';

export const SADAKA_PATH = '/sadaqah';
export function SadakaNowButton({ className, labelClass }: { className: string; labelClass?: string }) {
  const label = useLang().lang === 'ar' ? 'تصدّق الآن' : 'Sadaka Now';
  return (
    <Link to={SADAKA_PATH} data-no-translate aria-label={label} title={label} className={className}>
      <HandHeart className="h-[18px] w-[18px] shrink-0" aria-hidden="true" /> <span className={labelClass}>{label}</span>
    </Link>
  );
}
