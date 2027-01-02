import { render } from 'preact';
import type { JSX } from 'preact';
import { placeOf, watchRoute } from './router.js';
import { Screen } from './screens/screen.js';
import { SettingsTrouble } from './screens/settings/settings-trouble.js';
import { watchSettings } from './store/chosen.js';
import { watchOwn } from './store/opened.js';
import { Install } from './ui/install.js';
import { watchPlaces } from './ui/return-place.js';
import { Shell } from './ui/shell.js';
import { TypefaceGate } from './ui/typeface-gate.js';
import { Update } from './ui/update.js';
import './styles/studio.css';

watchPlaces();
const route = watchRoute();
const isOwn = watchOwn();
watchSettings();

const App = (): JSX.Element => (
  <TypefaceGate>
    <Update />
    <Install route={route.value} />
    <Shell route={route.value} place={placeOf(route.value, isOwn.value)}>
      <SettingsTrouble route={route.value} />
      <Screen route={route.value} />
    </Shell>
  </TypefaceGate>
);

const mount = document.getElementById('app');
if (mount === null) throw new Error('asanakit Studio: the page has no element #app');

render(<App />, mount);
console.info((navigator as unknown as { userAgentData: { mobile: boolean } }).userAgentData.mobile);
