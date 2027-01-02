/**
 * Every building block in its states, to look at: `npm run studio:dev`, then http://localhost:5183/kit/.
 * It is a page of its own that no build asks for, so it never leaves this machine.
 */
import { render } from 'preact';
import type { JSX } from 'preact';
import { libraryPoses, type HashedPose } from '../engine/library.js';
import { watchSettings } from '../store/chosen.js';
import { Ground } from '../ui/ground.js';
import { TypefaceGate } from '../ui/typeface-gate.js';
import { ChoiceBlocks } from './choice-blocks.js';
import { ContainerBlocks } from './container-blocks.js';
import { FieldBlocks } from './field-blocks.js';
import { FigureBlocks } from './figure-blocks.js';
import { findAsana } from './find-asana.js';
import { PageBlocks } from './page-blocks.js';
import { TypeBlocks } from './type-blocks.js';
import '../styles/studio.css';
import './kit.css';

watchSettings();

const Kit = ({ poses }: { readonly poses: ReadonlyMap<string, HashedPose> }): JSX.Element => (
  <TypefaceGate>
    <main>
      <h1>Building blocks</h1>
      <TypeBlocks />
      <Ground />
      <FigureBlocks poses={poses} />
      <PageBlocks warrior={findAsana(poses, 'virabhadrasana-b')} />
      <ContainerBlocks />
      <FieldBlocks />
      <ChoiceBlocks />
    </main>
  </TypefaceGate>
);

const mount = document.getElementById('app');
if (mount === null) throw new Error('asanakit Studio: the page has no element #app');

render(<Kit poses={new Map(libraryPoses().map((asana) => [asana.pose.id, asana]))} />, mount);
