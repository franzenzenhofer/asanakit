import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { openLink, type SharedLink } from '../lib/open-document.js';
import { navigate } from '../router.js';

/** The page of a share link: it goes on to what the link brought, or stays and says why that cannot be opened. */
export const SharedPage = ({ kind, data }: SharedLink): JSX.Element | null => {
  const [message, setMessage] = useState<string>();

  useEffect(() => {
    void openLink({ kind, data }).then((opened) => {
      if ('page' in opened) navigate({ page: opened.page });
      else setMessage(opened.message);
    });
  }, [kind, data]);

  if (message === undefined) return null;
  return (
    <div class="shared" role="alert">
      <h1 class="serif">This {kind} cannot be opened</h1>
      <p>{message}</p>
      <button class="btn primary" onClick={() => navigate({ page: 'library' })}>Go to the library</button>
    </div>
  );
};
