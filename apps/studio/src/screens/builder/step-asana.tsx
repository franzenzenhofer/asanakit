import type { ComponentChildren, ComponentProps, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { sheetStyle } from '../../engine/step-asana.js';
import { formatRoute, pageOf, type KnownRoute } from '../../router.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import type { SheetAsana } from '../../store/sheet-asana.js';
import { Checkbox } from '../../ui/checkbox.js';
import { SheetStyle } from '../../ui/figure.js';
import { EditorBody } from '../editor/asana-editor.js';
import { EditorBar } from '../editor/editor-head.js';
import { NotOpened } from '../sheet/not-opened.js';
import { noFigureWords } from '../words.js';
import { FirstChange, isUntouched } from '../work/first-change.js';
import { useSession } from '../work/use-work.js';
import { QuietMessages } from '../work/work-messages.js';
import { openStepAsana, type StepAsana } from './open-step-asana.js';
import { alsoWords, inSheetWords, scopeWords } from './scope-words.js';
import type { OpenWork, Workbench } from './workbench.js';

type AsanaRoute = Extract<KnownRoute, { readonly page: 'sheet-asana' }>;
type Opened = Answer<Awaited<ReturnType<typeof openStepAsana>>>;

/** Opens the asana when the sheet is open. The key of the screen is the step, so another step is another screen. */
const useStepAsana = (bench: Workbench | undefined, { section, step }: AsanaRoute): { readonly answer: Opened | undefined; readonly retry: () => void } => {
  const [answer, setAnswer] = useState<Opened>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (bench === undefined) return undefined;
    let isWanted = true;
    void answerFrom(() => openStepAsana(bench, { section, step })).then((opened) => isWanted && setAnswer(opened));
    return (): void => { isWanted = false; };
  }, [bench, attempt]);
  return { answer, retry: () => setAttempt(attempt + 1) };
};

/** What a change touches, always in view, and the other steps that it can count for. */
const Scope = ({ open: { asana, numbers, also, isKept } }: { readonly open: StepAsana }): JSX.Element => (
  <div class="scope">
    <p>{scopeWords({ numbers: asana.hasOthers ? [...numbers, ...also] : numbers, isKept })}</p>
    {also.length > 0 && <Checkbox label={alsoWords(also)} checked={asana.hasOthers} onToggle={() => asana.toggleOthers()} />}
  </div>
);

interface ClosedProps {
  readonly answer: Opened;
  readonly route: AsanaRoute;
  readonly onRetry: () => void;
}

/** Why there is nothing to change. */
const Closed = ({ answer, route: { id }, onRetry }: ClosedProps): JSX.Element => {
  if ('fault' in answer) return <NotOpened fault={answer.fault} onRetry={onRetry} />;
  const why = answer.value !== undefined && 'missing' in answer.value ? noFigureWords(answer.value.missing) : 'This sheet has no step at this place.';
  return (
    <>
      <p>{why}</p>
      <p><a class="page-link" href={formatRoute({ page: 'sheet-builder', id })}>Open the sheet</a></p>
    </>
  );
};

interface StepAsanaEditorProps {
  readonly route: AsanaRoute;
  /** The sheet. Undefined until it is open. */
  readonly work: OpenWork | undefined;
  readonly isWide: boolean;
  /** Back to the sheet. */
  readonly onLeave: () => void;
  /** Why the sheet cannot be opened. */
  readonly children: ComponentChildren;
}

/** Undefined until the asana is open, and when it cannot be. */
const openIn = (answer: Opened | undefined): StepAsana | undefined =>
  (answer !== undefined && 'value' in answer && answer.value !== undefined && 'asana' in answer.value ? answer.value : undefined);

interface OpenedProps {
  readonly work: OpenWork;
  readonly open: StepAsana;
  readonly state: SheetAsana['state'];
}

const Opened = ({ work: { bench: { session }, state: sheet }, open, state }: OpenedProps): JSX.Element => (
  <SheetStyle.Provider value={sheetStyle(sheet.document)}>
    <EditorBody session={open.asana} state={state}>
      <QuietMessages session={session} state={sheet} />
      <Scope open={open} />
    </EditorBody>
  </SheetStyle.Provider>
);

/** What the head of the editor says and does about the open asana. */
const barOf = ({ work: { bench, state: sheet }, open, state }: OpenedProps, onLeave: () => void): Omit<ComponentProps<typeof EditorBar>, 'isWide' | 'onBack'> => ({
  title: state.document.name,
  about: <><p class="editor-from">{inSheetWords(sheet.document.name, open.numbers)}</p>{isUntouched(sheet) && <FirstChange />}</>,
  open: { session: open.asana, state },
  // When it cannot be stored the editor stays and says why.
  onDone: (): void => void bench.save().then(({ saving }) => { if (saving !== 'failed') onLeave(); }),
});

/** The editor for the asana of a step. What is changed here is the sheet, and nothing that anybody finds elsewhere. */
export const StepAsanaEditor = ({ route, work, isWide, onLeave, children }: StepAsanaEditorProps): JSX.Element => {
  const { answer, retry } = useStepAsana(work?.bench, route);
  const open = openIn(answer);
  const state = useSession<SheetAsana['state']>(open?.asana);
  const opened = work && open && state && { work, open, state };
  const hasLeft = useRef(false);
  const leave = (): void => {
    if (!hasLeft.current) onLeave();
    hasLeft.current = true;
  };
  return (
    <div class="editor">
      <EditorBar title={pageOf(route).title} isWide={isWide} onBack={leave} {...(opened && barOf(opened, leave))} />
      {opened && <Opened {...opened} />}
      {open === undefined && <div class="editor-closed">{answer ? <Closed answer={answer} route={route} onRetry={retry} /> : children}</div>}
    </div>
  );
};
