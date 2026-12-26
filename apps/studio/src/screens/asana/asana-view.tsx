import type { ComponentChildren, JSX } from 'preact';
import { useCallback } from 'preact/hooks';
import { libraryPose } from '../../engine/library.js';
import { listWork } from '../../engine/listed-work.js';
import type { FigureView } from '../../engine/render.js';
import { formatRoute, goBack, pageOf } from '../../router.js';
import type { Answer } from '../../store/follow.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';
import { Figure } from '../../ui/figure.js';
import { MessagePlace } from '../../ui/message.js';
import { Toolbar } from '../../ui/toolbar.js';
import { useStored } from '../use-stored.js';
import { faultWords } from '../words.js';

type Reading = Answer<StoredObject | undefined> | undefined;

const ownView = (object: StoredObject): FigureView | undefined => {
  const { pose } = listWork(object);
  return pose && { pose, hash: object.hash };
};

/** An own asana goes before one of the library, and a damaged one is never replaced by it. The library needs no store. */
const viewOf = (id: string, reading: Reading): FigureView | undefined => {
  if (reading === undefined) return libraryPose(id);
  if ('fault' in reading) return reading.fault.code === 'unreadable' ? undefined : libraryPose(id);
  return reading.value === undefined ? libraryPose(id) : ownView(reading.value);
};

const Page = ({ title, children }: { readonly title: string; readonly children: ComponentChildren }): JSX.Element => (
  <div class="asana">
    <Toolbar onBack={() => goBack({ page: 'library' })} />
    <h1 tabIndex={-1}>{title}</h1>
    {children}
  </div>
);

const NotHere = (): JSX.Element => (
  <>
    <p>This asana is not on this device. If you deleted it, it may be in <a href={formatRoute({ page: 'deleted' })}>Recently deleted</a>.</p>
    <a class="page-link" href={formatRoute({ page: 'library' })}>Open the Library</a>
  </>
);

/** One asana: its names and its figure. Angles, facts, cues and commands come with E9-09. */
export const AsanaView = ({ id }: { readonly id: string }): JSX.Element => {
  const { answer, retry } = useStored(useCallback((store: ObjectStore) => store.read('pose', id), [id]));
  const view = viewOf(id, answer);
  if (view !== undefined) {
    const { name, sanskrit } = view.pose;
    return (
      <Page title={name}>
        {sanskrit !== undefined && <i class="index-sanskrit" lang="sa-Latn">{sanskrit}</i>}
        <Figure view={view} place="stage" caption="beside" sideKey />
      </Page>
    );
  }
  return (
    <Page title={pageOf({ page: 'asana', id }).title}>
      {answer !== undefined && 'fault' in answer && (
        <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />
      )}
      {answer !== undefined && 'value' in answer && <NotHere />}
    </Page>
  );
};
