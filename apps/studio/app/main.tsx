import { render } from 'preact';
import './styles/base.css';
import './styles/components.css';
import { guardAgainstStaleBuild } from './recover.js';
import { AppShell } from './ui/app-shell.js';
import { kv } from './state/app.js';
import { startPersistence } from './state/persist.js';

guardAgainstStaleBuild();

const flushDrafts = startPersistence(kv);
// Phones often end a hidden page without any further event, so hiding counts as leaving.
window.addEventListener('pagehide', flushDrafts);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushDrafts();
});

const mount = document.getElementById('app');
if (mount === null) throw new Error('asanakit studio: #app mount point missing');

render(<AppShell />, mount);
