import type { JSX } from 'preact';
import { DEFAULT_STYLE_ID, ORIENTATIONS, PAPER_IDS, STYLE_IDS, STYLE_NAMES } from '@franzenzenhofer/asanakit-engine';
import { patchPrint, patchSheet, sheet } from '../state/sheet-doc.js';

const SHOW_FLAGS = [
  { key: 'sanskrit', label: 'Sanskrit names' },
  { key: 'numbers', label: 'Numbers' },
  { key: 'breath', label: 'Breath' },
  { key: 'count', label: 'Count & time' },
  { key: 'side', label: 'Side' },
  { key: 'notes', label: 'Notes' },
  { key: 'cues', label: 'Cues' },
] as const;

/** Paper, density and what prints - the sheet's presentation half. */
export const SheetOptions = (): JSX.Element => {
  const doc = sheet.value;
  const { print = {} } = doc;
  const show = { sanskrit: true, breath: true, numbers: true, cues: false, notes: true, count: true, side: true, ...print.show };

  return (
    <div>
      <div class="field-row">
        <div class="field">
          <label>Paper</label>
          <div class="segmented">
            {PAPER_IDS.map((p) => (
              <button key={p} class={(print.paper ?? 'a4') === p ? 'active' : ''} onClick={() => patchPrint({ paper: p })}>
                {p.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div class="field">
          <label>Orientation</label>
          <div class="segmented">
            {ORIENTATIONS.map((o) => (
              <button key={o} class={(print.orientation ?? 'portrait') === o ? 'active' : ''} onClick={() => patchPrint({ orientation: o })}>
                {o}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div class="field">
        <label>Poses per row</label>
        <div class="segmented">
          {[2, 3, 4, 5, 6].map((c) => (
            <button key={c} class={(print.columns ?? 4) === c ? 'active' : ''} onClick={() => patchPrint({ columns: c })}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div class="field">
        <label>Style</label>
        <div class="segmented">
          {STYLE_IDS.map((s) => (
            <button key={s} class={(print.style ?? DEFAULT_STYLE_ID) === s ? 'active' : ''} onClick={() => patchPrint({ style: s })}>
              {STYLE_NAMES[s]}
            </button>
          ))}
        </div>
      </div>

      <div class="field">
        <label>Print</label>
        {SHOW_FLAGS.map((flag) => (
          <label key={flag.key} style="display:flex;gap:8px;align-items:center;font-weight:400;font-size:14px;color:var(--ink)">
            <input
              type="checkbox"
              checked={show[flag.key]}
              onChange={(e) => patchPrint({ show: { ...show, [flag.key]: (e.target as HTMLInputElement).checked } })}
            />
            {flag.label}
          </label>
        ))}
      </div>

      <div class="field">
        <label>Footer</label>
        <input
          value={doc.footer ?? ''}
          placeholder="Studio name, date…"
          onChange={(e) => patchSheet({ footer: (e.target as HTMLInputElement).value || undefined })}
        />
      </div>
    </div>
  );
};
