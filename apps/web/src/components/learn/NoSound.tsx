import { useSay } from '../app/ui.tsx';

export function NoSound() {
  const { say } = useSay();
  return (
    <p role="alert" className="mt-2 text-center text-[15px] text-rose-200">
      {say(['The recitation could not be played. Please check your connection.', 'تعذّر تشغيل التلاوة. تحقق من الاتصال.'])}
    </p>
  );
}
