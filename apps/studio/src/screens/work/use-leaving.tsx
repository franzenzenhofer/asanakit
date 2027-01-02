import { useEffect, useRef } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import { goBack } from '../../go-back.js';
import { replaceRoute, type KnownRoute } from '../../router.js';
import type { SessionState } from '../../store/session.js';
import { viewOf, type Addressed } from '../object-route.js';
import { follow } from './use-address.js';
import { pageBehind, showCopyBehind, showEdited } from './way.js';

type Saved = Pick<SessionState<DocumentKind>, 'saving' | 'stored'>;

interface Left extends Addressed {
  /** Undefined until it is open. */
  readonly work: { readonly save: () => Promise<Saved> } | undefined;
  /** The id of what was changed, which is another one for a copy. Undefined before the first change. */
  readonly changedAs: string | undefined;
  /** Where Back leads when nothing is behind the editor. */
  readonly parent: KnownRoute;
}

interface Leaving {
  /** Stores everything and shows it. When it cannot be stored the editor stays and says why. */
  readonly done: () => void;
  /** To where somebody came from. After the first change that is the copy, and not the original that looks as if nothing had happened. */
  readonly back: () => void;
}

const useCopyBehind = (kind: Addressed['kind'], changedAs: string | undefined): void => {
  // Asked while the editor is shown, because the entry of the page behind it does not say it any more.
  const behind = pageBehind();
  useEffect(() => {
    if (behind === undefined || changedAs === undefined) return undefined;
    const back = (event: PopStateEvent): void => showCopyBehind(behind, { kind, id: changedAs }, event);
    window.addEventListener('popstate', back);
    return (): void => window.removeEventListener('popstate', back);
  }, [kind, behind, changedAs]);
};

/** The two ways out of an editor. An unchanged copy is stored nowhere, so then its original is shown. */
export const useLeaving = ({ kind, id, work, changedAs, parent }: Left): Leaving => {
  useCopyBehind(kind, changedAs);
  const left = useRef<string>();
  const leaveBy = async (way: (stored: string, saving: Saved['saving']) => boolean): Promise<void> => {
    const { saving, stored } = await work?.save() ?? { saving: 'saved' };
    const storedAs = stored?.id ?? id;
    // Somebody may have gone elsewhere meanwhile, or tapped twice.
    if (left.current === storedAs || !follow(id, storedAs)) return;
    if (way(storedAs, saving)) left.current = storedAs;
  };
  const done = (storedAs: string, saving: Saved['saving']): boolean => {
    if (saving === 'failed') return false;
    showEdited({ kind, id: storedAs });
    return true;
  };
  const back = (storedAs: string): boolean => {
    const behind = pageBehind();
    if (behind !== undefined && behind !== storedAs) replaceRoute(viewOf({ kind, id: storedAs }));
    else goBack(parent);
    return true;
  };
  return { done: () => void leaveBy(done), back: () => void leaveBy(back) };
};
