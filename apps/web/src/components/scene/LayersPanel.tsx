import { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Hash,
  Languages,
  Lock,
  Shapes,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import type { LayerRow } from './designLayers.ts';

interface LayersPanelProps {
  layers: LayerRow[]; // top first
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggleVisible: (row: LayerRow) => void;
  onToggleLock: (row: LayerRow) => void;
  onDelete: (row: LayerRow) => void;
  onDuplicate: (row: LayerRow) => void;
  /** Move to a TOP-FIRST index, or one step / to the front / back. */
  onMove: (row: LayerRow, to: 'forward' | 'backward' | 'front' | 'back' | number) => void;
  className?: string;
}

const KIND_ICON = {
  arabic: BookOpen,
  translation: Languages,
  ayahBadge: Hash,
  element: Shapes,
  clip: Type,
} as const;

/**
 * Photoshop / Canva-style layer list: top of the list = front of the video.
 * Drag a row to restack, or use the arrows; eye = show/hide, lock = not selectable on canvas.
 */
export function LayersPanel({ layers, selectedId, onSelect, onToggleVisible, onToggleLock, onDelete, onDuplicate, onMove, className = '' }: LayersPanelProps) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const selected = layers.find((l) => l.id === selectedId) ?? null;

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#D4AF6A]">Layers ({layers.length})</p>
        <div className="flex items-center gap-0.5">
          {(
            [
              ['front', ArrowUpToLine, 'Bring to front'],
              ['forward', ChevronUp, 'Bring forward'],
              ['backward', ChevronDown, 'Send backward'],
              ['back', ArrowDownToLine, 'Send to back'],
            ] as const
          ).map(([to, Icon, label]) => (
            <button
              key={to}
              type="button"
              title={label}
              aria-label={label}
              disabled={!selected}
              onClick={() => selected && onMove(selected, to)}
              className="rounded p-1 text-[#AAB5C3] hover:bg-[#101C2C] hover:text-[#F5F1E8] disabled:opacity-30"
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      </div>

      <ul role="listbox" aria-label="Layers, top is front" className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        {layers.map((row, idx) => {
          const Icon = KIND_ICON[row.kind];
          const active = row.id === selectedId;
          return (
            <li
              key={row.id}
              role="option"
              aria-selected={active}
              draggable
              onDragStart={(e) => {
                setDragId(row.id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/x-qr-layer', row.id);
              }}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                setOverIdx(idx);
              }}
              onDragLeave={() => setOverIdx((v) => (v === idx ? null : v))}
              onDrop={(e) => {
                e.preventDefault();
                const src = layers.find((l) => l.id === dragId);
                if (src && src.id !== row.id) onMove(src, idx);
                setDragId(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragId(null);
                setOverIdx(null);
              }}
              onClick={() => onSelect(row.id)}
              className={`group flex cursor-pointer items-center gap-1.5 rounded-lg border px-1.5 py-1.5 text-[11px] transition ${
                active
                  ? 'border-[#D4AF6A] bg-[#D4AF6A]/10 text-[#F5F1E8]'
                  : 'border-[#D4AF6A]/15 bg-[#07111F]/70 text-[#D5DCE6] hover:border-[#D4AF6A]/45'
              } ${overIdx === idx && dragId !== row.id ? 'ring-2 ring-[#34D399]/70' : ''} ${dragId === row.id ? 'opacity-40' : ''} ${
                row.visible ? '' : 'opacity-60'
              }`}
            >
              <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-[#AAB5C3]/60" aria-hidden="true" />
              <Icon className="h-3.5 w-3.5 shrink-0 text-[#D4AF6A]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate font-medium">{row.label}</span>
              <span className="flex shrink-0 items-center gap-0.5">
                {row.removable && (
                  <>
                    <button
                      type="button"
                      title="Duplicate"
                      aria-label={`Duplicate ${row.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicate(row);
                      }}
                      className="rounded p-0.5 text-[#AAB5C3] opacity-0 hover:text-[#F5F1E8] focus:opacity-100 group-hover:opacity-100"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      aria-label={`Delete ${row.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(row);
                      }}
                      className="rounded p-0.5 text-rose-300/80 hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  title={row.locked ? 'Unlock' : 'Lock'}
                  aria-label={`${row.locked ? 'Unlock' : 'Lock'} ${row.label}`}
                  aria-pressed={row.locked}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLock(row);
                  }}
                  className="rounded p-0.5 hover:text-[#F5F1E8]"
                >
                  {row.locked ? <Lock className="h-3 w-3 text-[#D4AF6A]" /> : <Unlock className="h-3 w-3 text-[#AAB5C3]/60" />}
                </button>
                <button
                  type="button"
                  title={row.visible ? 'Hide' : 'Show'}
                  aria-label={`${row.visible ? 'Hide' : 'Show'} ${row.label}`}
                  aria-pressed={!row.visible}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleVisible(row);
                  }}
                  className="rounded p-0.5 hover:text-[#F5F1E8]"
                >
                  {row.visible ? <Eye className="h-3 w-3 text-[#34D399]" /> : <EyeOff className="h-3 w-3 text-[#AAB5C3]" />}
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[10px] leading-snug text-[#AAB5C3]/80">
        Top of the list is in front. Drag rows to restack. Locked layers can’t be clicked on the canvas.
      </p>
    </div>
  );
}
