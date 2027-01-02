/**
 * The blocks of `src/ui` that go or change their shape with the new design, each with the ticket in which its last user
 * leaves it. Until then such a block stays under its name. Nobody new begins to use one.
 */
export const BLOCKS_THAT_GO: Readonly<Record<string, { readonly ticket: string; readonly users: readonly string[] }>> = {
  dialog: {
    ticket: 'E17-31b',
    users: [
      'screens/asana/asana-dialog.tsx',
      'screens/builder/insert-parts.tsx',
      'screens/builder/insert.tsx',
      'screens/builder/only-here-dialog.tsx',
      'screens/builder/picker-dialog.tsx',
      'screens/builder/section-choice.tsx',
      'screens/builder/swap.tsx',
      'screens/collection/add-dialog.tsx',
      'screens/collection/share-collection.tsx',
      'screens/print/print-bar.tsx',
      'screens/save/save-to.tsx',
      'screens/share/share-dialog.tsx',
      'ui/install.tsx',
    ],
  },
  toolbar: {
    ticket: 'E17-29',
    users: [
      'screens/asana/asana-head.tsx',
      'screens/builder/builder-head.tsx',
      'screens/collection/collection-head.tsx',
      'screens/editor/editor-head.tsx',
      'screens/origin/origin-page.tsx',
      'screens/print/print-preview.tsx',
      'ui/page-head.tsx',
    ],
  },
  'top-bar': {
    ticket: 'E17-15a',
    users: [
      'ui/dialog.tsx',
      'ui/shell.tsx',
    ],
  },
  navigation: {
    ticket: 'E17-15a',
    users: [
      'ui/shell.tsx',
      'ui/top-bar.tsx',
    ],
  },
  select: {
    ticket: 'E17-29',
    users: [
      'screens/builder/insert-parts.tsx',
      'screens/builder/step-details.tsx',
      'screens/builder/target-select.tsx',
      'screens/editor/details.tsx',
      'screens/editor/move.tsx',
      'screens/editor/precise-angles.tsx',
      'screens/editor/precise-camera.tsx',
      'screens/print/print-tools.tsx',
    ],
  },
  disclosure: {
    ticket: 'E17-26',
    users: [
      'screens/builder/step-details.tsx',
      'screens/editor/precise.tsx',
    ],
  },
  tabs: {
    ticket: 'E17-23a',
    users: [
      'screens/collection/add-dialog.tsx',
      'screens/editor/asana-editor.tsx',
      'screens/my-work/my-work.tsx',
    ],
  },
  ground: {
    ticket: 'E17-25',
    users: [
      'screens/asana/variations.tsx',
      'screens/home/continue-row.tsx',
      'screens/home/series-list.tsx',
      'screens/save/save-to.tsx',
      'screens/sheet/reading-list.tsx',
    ],
  },
  tally: {
    ticket: 'E17-25',
    users: [
      'screens/builder/step.tsx',
      'screens/share/sheet-preview.tsx',
    ],
  },
  'picture-button': {
    ticket: 'E17-23b',
    users: [
      'screens/editor/borrow.tsx',
      'screens/editor/props.tsx',
      'screens/editor/take-variation.tsx',
    ],
  },
  'side-key': {
    ticket: 'E17-21',
    users: [
      'screens/asana/view-3d.tsx',
      'ui/figure.tsx',
    ],
  },
};
