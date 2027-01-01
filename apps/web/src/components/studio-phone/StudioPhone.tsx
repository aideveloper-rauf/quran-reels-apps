/** The Studio on a phone: every address opens in the same sideways editor (the computer keeps its own). */
import { useSearchParams } from 'react-router-dom';
import { LandscapeStage } from './editor/stage.tsx';
import { PhoneEditor, type Tool } from './editor/PhoneEditor.tsx';
import { PhoneHome, PhoneNew } from './editor/PhoneHome.tsx';

/** The computer Studio has a page per step; here each is a tool of the one editor. */
const TOOL_OF: Record<string, Tool> = {
  '/app/studio/new': 'format',
  '/app/studio/quran': 'quran',
  '/app/studio/audio': 'reciter',
  '/app/studio/sync': 'sync',
  '/app/studio/design': 'template',
};

export default function StudioPhone({ path, accessToken }: { path: string; accessToken: string }) {
  const [sp] = useSearchParams();
  const projectId = sp.get('projectId');
  const section = sp.get('section');
  const isHome = path === '/app/studio' || path === '/app/studio/assistant';
  return (
    <LandscapeStage>
      {isHome ? (
        <PhoneHome accessToken={accessToken} section={section === 'exports' || section === 'templates' ? section : 'home'} />
      ) : projectId ? (
        <PhoneEditor key={projectId} accessToken={accessToken} projectId={projectId} openTool={TOOL_OF[path] ?? null} openExport={path === '/app/studio/export'} />
      ) : (
        <PhoneNew accessToken={accessToken} />
      )}
    </LandscapeStage>
  );
}
