/** The phone screen for each Studio address (the computer keeps the full Studio). */
import { useSearchParams } from 'react-router-dom';
import { PhoneStudioAudio, PhoneStudioHome, PhoneStudioQuran, PhoneStudioSetup, PhoneStudioSync } from './StudioPhoneFlow.tsx';
import { PhoneStudioDesign, PhoneStudioEditor } from './StudioPhoneDesign.tsx';
import { PhoneStudioExport, PhoneStudioExports, PhoneStudioHelper, PhoneStudioProjects, PhoneStudioTemplates } from './StudioPhoneExport.tsx';

export default function StudioPhone({ path, accessToken }: { path: string; accessToken: string }) {
  const [sp] = useSearchParams();
  const p = { accessToken };
  switch (path) {
    case '/app/studio/new':
      return <PhoneStudioSetup {...p} />;
    case '/app/studio/quran':
      return <PhoneStudioQuran {...p} />;
    case '/app/studio/audio':
      return <PhoneStudioAudio {...p} />;
    case '/app/studio/sync':
      return <PhoneStudioSync {...p} />;
    case '/app/studio/design':
      return <PhoneStudioDesign {...p} />;
    case '/app/studio/editor':
      return <PhoneStudioEditor {...p} />;
    case '/app/studio/export':
      return <PhoneStudioExport {...p} />;
    case '/app/studio/assistant':
      return <PhoneStudioHelper {...p} />;
    default: {
      const section = sp.get('section');
      if (section === 'projects') return <PhoneStudioProjects {...p} />;
      if (section === 'exports') return <PhoneStudioExports {...p} />;
      if (section === 'templates') return <PhoneStudioTemplates />;
      return <PhoneStudioHome {...p} />;
    }
  }
}
