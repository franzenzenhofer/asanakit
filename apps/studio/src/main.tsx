import { render } from 'preact';
import type { JSX } from 'preact';
import '../../../docs/design/tokens.css';
import './engine/fonts.css';
import './styles/frame.css';
import { watchRoute } from './router.js';
import { Screen } from './screens/screen.js';
import { Shell } from './ui/shell.js';

const route = watchRoute();

const App = (): JSX.Element => (
  <Shell route={route.value}>
    <Screen route={route.value} />
  </Shell>
);

const mount = document.getElementById('app');
if (mount === null) throw new Error('asanakit Studio: the page has no element #app');

render(<App />, mount);
