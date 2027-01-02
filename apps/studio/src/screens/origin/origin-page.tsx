import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { DrawnKind } from '../../engine/documents.js';
import { goBack } from '../../go-back.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { Toolbar } from '../../ui/toolbar.js';
import { viewOf } from '../object-route.js';

interface OriginPageProps {
  readonly kind: DrawnKind;
  readonly id: string;
  /** What the page is about. */
  readonly title: string;
  /** The name of the object, when it is known. */
  readonly name: string | undefined;
  readonly message: Message | undefined;
  readonly children: ComponentChildren;
}

/** A page about one asana or one sheet, with the name of that as its heading. */
export const OriginPage = ({ kind, id, title, name, message, children }: OriginPageProps): JSX.Element => {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => nameWindow(name === undefined ? title : `${title} of ${name}`), [title, name]);
  // The pressed button goes away, and the focus would fall out of the page with it. The message and the figures are at the top.
  useEffect(() => {
    if (message?.tone === 'done') heading.current?.focus();
  }, [message]);
  return (
    <div class="origin">
      <header class="origin-head">
        <Toolbar onBack={() => goBack(viewOf({ kind, id }))} lead={name !== undefined && <p>{title}</p>} />
        <h1 ref={heading} tabIndex={-1}>{name ?? title}</h1>
        <MessagePlace message={message} />
      </header>
      {children}
    </div>
  );
};
