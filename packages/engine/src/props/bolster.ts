/**
 * A bolster: a firm round cushion that lies on its side. The defaults of the format are a common one, 9 inches thick
 * and 27 long (Hugger Mugger Round Yoga Bolster, https://www.gymtrainingsupply.com/products/hugger-mugger-round-yoga-bolster/),
 * for a figure 1.70 m tall.
 */
import type { Cylinder } from './primitives.js';
import type { PropModule } from './shapes.js';
import { inRoom } from './standing.js';

export const bolsterShapes: PropModule<'bolster'> = (prop) => {
  const radius = prop.diameter / 2;
  const cushion: Cylinder = {
    kind: 'cylinder',
    from: inRoom(prop, [0, radius, -prop.length / 2]),
    to: inRoom(prop, [0, radius, prop.length / 2]),
    radius,
  };
  return { drawn: [cushion], solid: [cushion] };
};
