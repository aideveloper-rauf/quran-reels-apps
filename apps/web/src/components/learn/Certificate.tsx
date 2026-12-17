/** A certificate on one sheet of paper: opens the print window, and is gone when that closes. */
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

export function Certificate({ ar, name, what, url, onDone }: { ar: boolean; /** Empty: a line to write the name on. */ name: string; what: string; url: string; onDone: () => void }) {
  useEffect(() => {
    window.addEventListener('afterprint', onDone);
    const t = window.setTimeout(() => window.print(), 100);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('afterprint', onDone);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(
    <div className="print-sheet" data-no-translate dir={ar ? 'rtl' : 'ltr'}>
      <div style={{ border: '6px double #B8860B', borderRadius: 18, padding: '46px 30px', textAlign: 'center' }}>
        <p style={{ fontSize: 17, color: '#0B6B4F', fontWeight: 700 }}>Quran Studio</p>
        <h1 style={{ fontSize: 36, fontWeight: 800, margin: '14px 0 22px' }}>{ar ? 'شهادة إنجاز' : 'Certificate of Achievement'}</h1>
        <p style={{ fontSize: 17 }}>{ar ? 'تُمنح هذه الشهادة إلى' : 'This certificate is given to'}</p>
        <p style={{ fontSize: 32, fontWeight: 700, margin: '12px 0' }}>{name || '………………………'}</p>
        <p style={{ fontSize: 17 }}>{ar ? 'لإكمال' : 'for completing'}</p>
        <p style={{ fontSize: 24, fontWeight: 700, margin: '10px 0 28px', color: '#0B6B4F' }}>{what}</p>
        <p style={{ fontSize: 14, color: '#555' }}>{new Date().toLocaleDateString(ar ? 'ar' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · {url}</p>
      </div>
    </div>,
    document.body,
  );
}
