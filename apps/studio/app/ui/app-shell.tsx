import type { JSX } from 'preact';
import { navigate, route } from '../router.js';
import { EditorPage } from '../editor/editor-page.js';
import { LibraryPage } from '../library/library-page.js';
import { PoseDetail } from '../library/pose-detail.js';
import { SheetBuilderPage } from '../sheet/sheet-builder-page.js';
import { EditIcon, LibraryIcon, SheetIcon } from './icons.js';
import { SharedPage } from './shared-page.js';
import { StorageNotices } from './storage-notices.js';

const TABS = [
  { page: 'library', label: 'Library', icon: LibraryIcon },
  { page: 'editor', label: 'Editor', icon: EditIcon },
  { page: 'sheet', label: 'Sheets', icon: SheetIcon },
] as const;

export const AppShell = (): JSX.Element => {
  const current = route.value;
  const active = 'id' in current || current.page === 'shared' ? 'library' : current.page;

  return (
    <div class="shell">
      <main class="shell-main">
        {/* Above the page and not beside it: on a wide screen the shell is a row. */}
        <StorageNotices />
        {(current.page === 'library' || 'id' in current) && <LibraryPage />}
        {current.page === 'editor' && <EditorPage />}
        {current.page === 'sheet' && <SheetBuilderPage />}
        {current.page === 'shared' && <SharedPage key={current.data} kind={current.kind} data={current.data} />}
        {'id' in current && <PoseDetail page={current.page} id={current.id} />}
      </main>
      <nav class="tabbar" aria-label="Main">
        {TABS.map((tab) => (
          <button
            key={tab.page}
            class={active === tab.page ? 'active' : ''}
            onClick={() => navigate({ page: tab.page })}
            aria-current={active === tab.page ? 'page' : undefined}
          >
            <tab.icon />
            {tab.label}
          </button>
        ))}
      </nav>
    </div>
  );
};
