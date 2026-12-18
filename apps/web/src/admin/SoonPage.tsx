/** Admin sections that come in the next rounds: an honest note, and where the current tool lives meanwhile. */
import { useParams } from 'react-router-dom';
import { BrainCircuit, Bell, ChartNoAxesColumn, CloudUpload, ExternalLink, FolderOpen, Library, Settings, type LucideIcon } from 'lucide-react';
import { SITE } from './data.ts';
import { BTN_VIOLET, Banner, Panel } from './ui.tsx';

const STUDIO_ADMIN = `${SITE}/app/studio?section=admin`;
const SECTIONS: Record<string, { icon: LucideIcon; title: string; what: string[]; now?: string }> = {
  analytics: { icon: ChartNoAxesColumn, title: 'Analytics & Reports', what: ['Visitors, page views and countries from Cloudflare', 'Most read surahs, most heard reciters', 'Reports to download'] },
  content: { icon: Library, title: 'Content Management', what: ['Quran editions, translations and reciters', 'Hadith, duas, adhkar, talks, news and nasheeds', 'Templates and Ummah moderation'], now: STUDIO_ADMIN },
  media: { icon: FolderOpen, title: 'Media & Files', what: ['Uploaded backgrounds and audio', 'Video files and storage use'] },
  ai: { icon: BrainCircuit, title: 'AI & Training', what: ['Word-sync training data and jobs', 'Model versions and their accuracy'], now: STUDIO_ADMIN },
  notifications: { icon: Bell, title: 'Notifications', what: ['Messages to users', 'Account emails and their delivery'] },
  settings: { icon: Settings, title: 'Settings', what: ['Platform, email server and AI keys', 'Studio limits and defaults'], now: STUDIO_ADMIN },
  backup: { icon: CloudUpload, title: 'Backup & Maintenance', what: ['Database backups', 'Maintenance mode and cache clearing'] },
};

export function SoonPage() {
  const { key = '' } = useParams();
  const s = SECTIONS[key] ?? { icon: Settings, title: 'Admin Panel', what: ['This page does not exist.'] };
  return (
    <>
      <Banner icon={s.icon} title={s.title} sub="This section is being built and comes in the next round." />
      <Panel icon={s.icon} title="What this section will hold">
        <ul className="mb-4 list-disc space-y-1 ps-6 text-[15px] text-[#DCE3F2]">
          {s.what.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
        {s.now && (
          <>
            <p className="mb-3 text-[14.5px] text-[#C9D3EA]">Until then, the same tools are available in the Studio's system settings.</p>
            <a href={s.now} className={BTN_VIOLET}>
              Open the Studio system settings <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </>
        )}
      </Panel>
    </>
  );
}
