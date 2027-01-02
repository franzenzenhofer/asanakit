import type { ComponentChildren, JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { formatRoute, pageOf } from '../../router.js';
import { Tabs } from '../../ui/tabs.js';
import { useWide } from '../../ui/use-wide.js';
import { useCloseDialog } from '../use-close-dialog.js';
import { useAddress } from '../work/use-address.js';
import { useSession, useWork } from '../work/use-work.js';
import { Unopened } from '../work/unopened.js';
import { showSaved } from '../work/way.js';
import { BodyCheck } from './body-check.js';
import { DraftMessages } from './draft-messages.js';
import { EditorHead } from './editor-head.js';
import { EditorStage } from './editor-stage.js';
import { draftDesk, draftKey, editorPage, type EditorRoute, type OpenDraft } from './open-draft.js';
import type { EditedAsana } from './panel.js';
import { FIRST_PANEL, PANELS, TABS, type PanelName } from './panels.js';
import { SaveDraft } from './save-draft.js';
import { useDraftSaving } from './use-draft-saving.js';
import { useMoving } from './use-moving.js';

interface EditorBodyProps extends EditedAsana {
  /** What there is to say about the work. */
  readonly children: ComponentChildren;
}

/** The figure with its dots, what there is to say, and the panel. What the body check says stands below the panel, so nothing moves when it comes or goes. Nothing else lies over the figure, and a dot that is taken opens Move. */
const EditorBody = ({ session, state, children }: EditorBodyProps): JSX.Element => {
  const [chosen, setChosen] = useState<PanelName>(FIRST_PANEL);
  const moving = useMoving(() => setChosen('move'));
  const { Content } = PANELS[chosen];
  return (
    <>
      <EditorStage session={session} state={state} moving={moving} />
      <div class="editor-messages">{children}</div>
      <section class="editor-panel" aria-label="Change it">
        <Tabs label="Ways to change it" tabs={TABS} chosen={chosen} onChoose={setChosen}>
          <Content session={session} state={state} moving={moving} />
        </Tabs>
        <div class="editor-body-check"><BodyCheck session={session} state={state} /></div>
      </section>
    </>
  );
};

interface OpenedProps {
  readonly open: OpenDraft;
  readonly state: EditedAsana['state'];
  readonly route: EditorRoute;
  readonly isWide: boolean;
}

/** The asana while it is changed. Only Save, here or in the list, puts it into a sheet. */
const Opened = ({ open, state, route, isWide }: OpenedProps): JSX.Element => {
  const { session } = open;
  const isListOpen = route.page.endsWith('save');
  const hasEditorBehind = useRef(!isListOpen);
  const close = useCloseDialog({ isOpen: isListOpen, parent: editorPage(route) });
  const saving = useDraftSaving({ open, state, route });
  const [undoDiscard, setUndoDiscard] = useState<() => void>();
  const discard = (): void => {
    const undo = session.discard();
    saving.now.dismiss();
    setUndoDiscard(() => undo);
  };
  if (!isListOpen) hasEditorBehind.current = true;
  return (
    <>
      <EditorHead route={route} open={open} state={state} saving={saving} isWide={isWide} onDiscard={discard} />
      <EditorBody session={session} state={state}>
        <DraftMessages session={session} state={state} saving={saving} undoDiscard={undoDiscard} onSeen={() => setUndoDiscard(undefined)} />
      </EditorBody>
      {isListOpen && (
        <SaveDraft
          open={open} state={state} route={route} unchanged={saving.now} onClose={close}
          onSaved={(id) => showSaved({ kind: 'pose', id }, { isOverEditor: hasEditorBehind.current })}
        />
      )}
    </>
  );
};

/** Changes an asana, whoever it is from. What is done here is a draft, which is there again whenever somebody comes back, until it is saved or discarded. */
export const AsanaEditor = ({ route }: { readonly route: EditorRoute }): JSX.Element => {
  const { answer, retry, holds } = useWork(draftKey(route), draftDesk);
  const isWide = useWide();
  const open = answer && 'value' in answer ? answer.value : undefined;
  const state = useSession<EditedAsana['state']>(open?.session);
  useAddress(route, { name: state?.document.name, storedAs: undefined, isOpen: () => open !== undefined && holds(open) });
  return (
    <div class="editor">
      {/* One heading from the start: the focus is on it when the asana is opened. */}
      <h1 class="visually-hidden" tabIndex={-1}>{state === undefined ? pageOf(route).title : `Edit ${state.document.name}`}</h1>
      {open && state && <Opened key={draftKey(route)} open={open} state={state} route={route} isWide={isWide} />}
      {(open === undefined || state === undefined) && <EditorHead route={route} isWide={isWide} />}
      {answer && open === undefined && <div class="editor-closed"><Closed route={route} answer={answer} onRetry={retry} /></div>}
    </div>
  );
};

interface ClosedProps {
  readonly route: EditorRoute;
  readonly answer: Parameters<typeof Unopened>[0]['answer'];
  readonly onRetry: () => void;
}

/** Why there is nothing to change. */
const Closed = ({ route, answer, onRetry }: ClosedProps): JSX.Element => {
  if ('fault' in answer || !('step' in route)) return <Unopened kind="pose" answer={answer} onRetry={onRetry} />;
  return (
    <>
      <p>This sheet has no asana to change at this step.</p>
      <p><a class="page-link" href={formatRoute({ page: 'sheet', id: route.id })}>Open the sheet</a></p>
    </>
  );
};
