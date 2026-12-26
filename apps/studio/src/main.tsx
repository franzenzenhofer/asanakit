import { render } from 'preact';
import type { JSX } from 'preact';
import { placeOf, watchRoute } from './router.js';
import { Screen } from './screens/screen.js';
import { watchOwn } from './store/opened.js';
import { watchPlaces } from './ui/return-place.js';
import { Shell } from './ui/shell.js';
import { TypefaceGate } from './ui/typeface-gate.js';
import { Update } from './ui/update.js';
import './styles/studio.css';

watchPlaces();
const route = watchRoute();
const isOwn = watchOwn();

const App = (): JSX.Element => (
  <TypefaceGate>
    <Update />
    <Shell route={route.value} place={placeOf(route.value, isOwn.value)}>
      <Screen route={route.value} />
    </Shell>
  </TypefaceGate>
);

const mount = document.getElementById('app');
if (mount === null) throw new Error('asanakit Studio: the page has no element #app');

render(<App />, mount);
