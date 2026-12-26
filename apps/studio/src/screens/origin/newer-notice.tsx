import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import { goTo } from '../../router.js';
import { MessagePlace } from '../../ui/message.js';
import { useFollowed } from '../use-stored.js';
import { newerNamesLoader } from './load-newer.js';
import { newerWords } from './words.js';

/** Says that an own asana or sheet was made with a drawing that has a newer one. Until somebody says yes to that, the old one stays. */
export const NewerNotice = ({ kind, id }: { readonly kind: DocumentKind; readonly id: string }): JSX.Element | null => {
  const { answer } = useFollowed(useMemo(() => newerNamesLoader(kind, id), [kind, id]));
  // What is wrong with the store is said by the page.
  if (answer === undefined || 'fault' in answer || answer.value.length === 0) return null;
  const review = (): void => goTo({ page: kind === 'pose' ? 'asana-review' : 'sheet-review', id });
  return <MessagePlace message={{ text: newerWords(answer.value), tone: 'decision', actions: [{ label: 'Review', run: review }] }} />;
};
