import type { JSX } from 'preact';
import { formatRoute, goBack, type KnownRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { Toolbar } from '../../ui/toolbar.js';
import { NameField } from '../builder/name-field.js';
import { SaveButton } from '../save/save-button.js';
import { UndoRedo } from '../work/undo-redo.js';
import type { EditorRoute, OpenDraft } from './open-draft.js';
import type { EditedAsana } from './panel.js';
import type { DraftSaving } from './use-draft-saving.js';
import { inSheetWords } from './words.js';

/** On a phone the keyboard goes away with the focus. */
const leaveField = (): void => {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};

/** Whose the asana is, and from the first change on that it is a draft. It is one line all the time, so nothing moves under a finger. */
const State = ({ open, state, onDiscard }: { readonly open: OpenDraft; readonly state: EditedAsana['state']; readonly onDiscard: () => void }): JSX.Element => {
  const { sheet, origin, originalPage } = open;
  const isDraft = state.isChanged || state.typed !== undefined;
  const original = originalPage && formatRoute(originalPage);
  const owned = { kind: 'pose', origin, name: state.document.name };
  return (
    <div class="editor-state">
      {isDraft && <OwnerMark of="draft" original={original} />}
      {!isDraft && (sheet === undefined
        ? <OwnerMark of={owned} original={origin === 'made-here' ? original : undefined} />
        : <><OwnerMark of={owned} form="short" /><p>{inSheetWords(sheet.name, sheet.numbers)}</p></>)}
      {isDraft && <Button kind="link" onClick={onDiscard}>Discard changes</Button>}
    </div>
  );
};

/** Where Back leads when nothing is behind the editor. A draft whose step is gone has an address of its own, and only Home leads there. */
const parentOf = (route: EditorRoute, open: OpenDraft | undefined): KnownRoute => {
  if ('step' in route) return { page: 'sheet-builder', id: route.id };
  return open !== undefined && open.session.source.id !== route.id ? { page: 'home' } : { page: 'asana', id: route.id };
};

interface EditorHeadProps {
  readonly route: EditorRoute;
  readonly isWide: boolean;
  /** Undefined until the asana is open, as all of these. */
  readonly open?: OpenDraft;
  readonly state?: EditedAsana['state'];
  readonly saving?: DraftSaving;
  readonly onDiscard?: () => void;
}

/** Both buttons are as wide, so Undo and Redo stay where they are at the first change. */
const Commands = ({ open: { session }, state, saving }: Required<Pick<EditorHeadProps, 'open' | 'state' | 'saving'>>): JSX.Element => (
  <>
    <UndoRedo session={session} state={state} />
    {state.isChanged ? <Button kind="primary" busyLabel="Saving..." onClick={saving.save}>Save</Button> : <SaveButton {...saving.now} />}
  </>
);

/** Back, Undo, Redo and Save, and the name of the asana, which can be changed there. Back asks nothing, because a draft is kept. */
export const EditorHead = ({ route, isWide, open, state, saving, onDiscard }: EditorHeadProps): JSX.Element => {
  const lead = open && state && onDiscard && (
    <>
      <NameField label="Name" isLabelHidden name={state.document.name} session={open.session} rename={(asana, to) => ({ ...asana, name: to })} onEnter={leaveField} />
      <State open={open} state={state} onDiscard={onDiscard} />
    </>
  );
  return (
    <header class="editor-head">
      <Toolbar onBack={() => goBack(parentOf(route, open))} {...(isWide ? { lead } : {})}>
        {open && state && saving && <Commands open={open} state={state} saving={saving} />}
      </Toolbar>
      {!isWide && <div class="editor-title">{lead}</div>}
    </header>
  );
};
