import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { KnownRoute } from '../../router.js';
import { Tabs } from '../../ui/tabs.js';
import { useWide } from '../../ui/use-wide.js';
import { Unopened } from '../work/unopened.js';
import { useOpenWork } from '../work/use-work.js';
import { WorkMessages } from '../work/work-messages.js';
import { BodyCheck } from './body-check.js';
import { EditorHead, type OpenAsanaWork } from './editor-head.js';
import { EditorStage } from './editor-stage.js';
import { asanaDesk } from './open-work.js';
import { FIRST_PANEL, PANELS, TABS, type PanelName } from './panels.js';

/** The figure, what there is to say about the work, and the panel. Nothing lies over the figure. */
const Body = ({ open: { work: { session }, state } }: { readonly open: OpenAsanaWork }): JSX.Element => {
  const [seenMove, setSeenMove] = useState<unknown>();
  const [chosen, setChosen] = useState<PanelName>(FIRST_PANEL);
  const { Content } = PANELS[chosen];
  return (
    <>
      <EditorStage session={session} state={state} />
      <div class="editor-messages">
        <WorkMessages session={session} state={state} seenMove={seenMove} onSeenMove={() => setSeenMove(state.moved)} />
        <BodyCheck session={session} state={state} />
      </div>
      <section class="editor-panel" aria-label="Change it">
        <Tabs label="Ways to change it" tabs={TABS} chosen={chosen} onChoose={setChosen}>
          <Content session={session} state={state} />
        </Tabs>
      </section>
    </>
  );
};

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
      {open && <Body open={open} />}
    </div>
  );
};
