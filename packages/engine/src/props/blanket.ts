/**
 * A folded blanket, as one sits or lies on it. The defaults of the format, for a figure 1.70 m tall, are a cotton yoga
 * blanket of 203 x 153 cm (https://www.yogikuti.com/us/product/iyengar-cotton-yoga-blanket-set-of-two/), folded in half
 * three times as in https://www.yogajournal.com/poses/shoulderstand-2/. That gives 77 x 51 cm in 8 layers, about 3 cm
 * thick when one layer has 4 mm.
 */
import type { Box } from './primitives.js';
import type { PropModule } from './shapes.js';
import { inRoom, turnOf } from './standing.js';

export const blanketShapes: PropModule<'blanket'> = (prop) => {
  const { width, length, thickness } = prop;
  const folded: Box = {
    kind: 'box',
    centre: inRoom(prop, [0, thickness / 2, 0]),
    size: [width, thickness, length],
    turn: turnOf(prop),
  };
  return { drawn: [folded], solid: [folded] };
};
