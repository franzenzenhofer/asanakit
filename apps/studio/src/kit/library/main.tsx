/**
 * Every bundled asana in one grid, as the Library will show them: `npm run studio:next`, then
 * http://localhost:5184/kit/library/. It is here to see and to measure that only the figures near the screen are drawn.
 */
import { render } from 'preact';
import { libraryPoses } from '../../engine/library.js';
import { TypefaceGate } from '../../ui/typeface-gate.js';
import { FigureCard } from '../figure-card.js';
import '../../styles/studio.css';
import '../kit.css';

const mount = document.getElementById('app');
if (mount === null) throw new Error('asanakit Studio: the page has no element #app');

const asanas = await libraryPoses();

render(
  <TypefaceGate>
    <main>
      <h1>Every asana</h1>
      <div class="cards">{asanas.map((asana) => <FigureCard key={asana.pose.id} asana={asana} />)}</div>
    </main>
  </TypefaceGate>,
  mount,
);
