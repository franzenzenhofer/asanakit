import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { KnownRoute } from '../../router.js';
import { Tabs } from '../../ui/tabs.js';
import { useWide } from '../../ui/use-wide.js';
import { Unopened } from '../work/unopened.js';
import { useOpenWork } from '../work/use-work.js';
import { QuietMessages } from '../work/work-messages.js';
import { BodyCheck } from './body-check.js';
import { EditorHead, type OpenAsanaWork } from './editor-head.js';
import { EditorStage } from './editor-stage.js';
import { asanaDesk } from './open-work.js';
import type { EditedAsana } from './panel.js';
import { FIRST_PANEL, PANELS, TABS, type PanelName } from './panels.js';
import { UsedIn } from './used-in.js';
import { useMoving } from './use-moving.js';

interface EditorBodyProps extends EditedAsana {
  /** What there is to say about the work. */
  readonly children: ComponentChildren;
}

/** The figure with its dots, what there is to say, and the panel. What the body check says stands below the panel, so nothing moves when it comes or goes. Nothing else lies over the figure, and a dot that is taken opens Move. It is the same for an asana inside a sheet. */
export const EditorBody = ({ session, state, children }: EditorBodyProps): JSX.Element => {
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

/** One of My work, or the copy that becomes one. */
const OwnAsana = ({ open: { work: { session }, state } }: { readonly open: OpenAsanaWork }): JSX.Element => (
  <EditorBody session={session} state={state}>
    <QuietMessages session={session} state={state} />
    {state.stored && <UsedIn id={state.stored.id} />}
  </EditorBody>
);

interface AsanaEditorProps {
  readonly route: Extract<KnownRoute, { readonly page: 'asana-editor' }>;
}

/** Changes an asana of the teacher. One of the Library, or one that was received, stays as it is: the first change makes a copy. */
export const AsanaEditor = ({ route }: AsanaEditorProps): JSX.Element => {
  const { answer, retry, open, title } = useOpenWork(route, asanaDesk);
  const isWide = useWide();
  return (
    <div class="editor">
      <EditorHead title={title} open={open} id={route.id} isWide={isWide} />
      {answer && open === undefined && <div class="editor-closed"><Unopened kind="pose" answer={answer} onRetry={retry} /></div>}
      {open && <OwnAsana open={open} />}
    </div>
  );
};
