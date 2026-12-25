/**
 * Every building block in its states, to look at: `npm run studio:next`, then http://localhost:5184/kit/.
 * It is a page of its own that no build asks for, so it never leaves this machine.
 */
import { render } from 'preact';
import type { JSX } from 'preact';
import { TypefaceGate } from '../ui/typeface-gate.js';
import { ChoiceBlocks } from './choice-blocks.js';
import { ContainerBlocks } from './container-blocks.js';
import { FieldBlocks } from './field-blocks.js';
import '../styles/studio.css';
import './kit.css';

const Kit = (): JSX.Element => (
  <TypefaceGate>
    <main>
      <h1>Building blocks</h1>
      <ContainerBlocks />
      <FieldBlocks />
      <ChoiceBlocks />
    </main>
  </TypefaceGate>
);

const mount = document.getElementById('app');
if (mount === null) throw new Error('asanakit Studio: the page has no element #app');

render(<Kit />, mount);
