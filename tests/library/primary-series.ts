import type { Breath, ExpandedStep } from '@franzenzenhofer/asanakit-engine';

/*
 * The Ashtanga Primary Series and its two sun salutations, figure by figure, as the tables in docs/library/references.md
 * give them. Sources there: https://ashtanga.yoga/primary-series-outline (order, gaze, breaths) and the pages under
 * https://ashtanga.yoga/asana/ (the counts, each with its breath).
 */

export interface Held {
  readonly id: string;
  readonly side: ExpandedStep['side'];
  /** The breath a posture is entered on. The first and the last posture of all have no count, and the breath is free. */
  readonly breath: Breath;
  /** Breaths held, 1 where the reference gives none. */
  readonly count: number;
}

const held = (id: string, breath: Breath, count = 1, side: Held['side'] = 'none'): Held => ({ id, side, breath, count });

const right = (id: string, breath: Breath, count = 1): Held => held(id, breath, count, 'right');
const left = (id: string, breath: Breath, count = 1): Held => held(id, breath, count, 'left');

/** Five breaths on the right side and then on the left, entered with an exhale. */
const bothSides = (id: string): Held[] => [right(id, 'exhale', 5), left(id, 'exhale', 5)];

const fold = (id: string): Held => held(id, 'exhale', 5);
const lift = (id: string): Held => held(id, 'inhale', 5);

/** Low plank, upward dog, downward dog. */
const vinyasa = (breaths = 1): Held[] => [
  held('chaturanga-dandasana', 'exhale'), held('urdhva-mukha-svanasana', 'inhale'), held('adho-mukha-svanasana', 'exhale', breaths),
];

/** Counts 1 to 9, between samasthiti and samasthiti. */
export const SURYA_A: readonly Held[] = [
  held('samasthiti', 'free'),
  held('urdhva-hastasana', 'inhale'), held('uttanasana', 'exhale'), held('ardha-uttanasana', 'inhale'),
  ...vinyasa(5),
  held('ardha-uttanasana', 'inhale'), held('uttanasana', 'exhale'), held('urdhva-hastasana', 'inhale'),
  held('samasthiti', 'exhale'),
];

/** Counts 1 to 17, between samasthiti and samasthiti. */
export const SURYA_B: readonly Held[] = [
  held('samasthiti', 'free'),
  held('utkatasana', 'inhale'), held('uttanasana', 'exhale'), held('ardha-uttanasana', 'inhale'),
  ...vinyasa(),
  right('virabhadrasana-a', 'inhale'), ...vinyasa(),
  left('virabhadrasana-a', 'inhale'), ...vinyasa(5),
  held('ardha-uttanasana', 'inhale'), held('uttanasana', 'exhale'), held('utkatasana', 'inhale'),
  held('samasthiti', 'exhale'),
];

const STANDING: readonly Held[] = [
  fold('padangusthasana'),
  fold('padahastasana'),
  ...bothSides('utthita-trikonasana'),
  ...bothSides('parivrtta-trikonasana'),
  ...bothSides('utthita-parsvakonasana'),
  ...bothSides('parivrtta-parsvakonasana'),
  fold('prasarita-padottanasana-a'),
  fold('prasarita-padottanasana-b'),
  fold('prasarita-padottanasana-c'),
  fold('prasarita-padottanasana-d'),
  ...bothSides('parsvottanasana'),
  // All three stages on one leg, then all three on the other: counts 2, 4, 7 and 9, 11, 14.
  right('utthita-hasta-padangusthasana', 'exhale', 5),
  right('utthita-hasta-padangusthasana-b', 'exhale', 5),
  right('utthita-hasta-padangusthasana-c', 'inhale', 5),
  left('utthita-hasta-padangusthasana', 'exhale', 5),
  left('utthita-hasta-padangusthasana-b', 'exhale', 5),
  left('utthita-hasta-padangusthasana-c', 'inhale', 5),
  ...bothSides('ardha-baddha-padmottanasana'),
  lift('utkatasana'),
  // Counts 7 to 10: the second side of Warrior I is the first of Warrior II.
  right('virabhadrasana-a', 'inhale', 5),
  left('virabhadrasana-a', 'exhale', 5),
  left('virabhadrasana-b', 'exhale', 5),
  right('virabhadrasana-b', 'exhale', 5),
];

const SEATED: readonly Held[] = [
  lift('dandasana'),
  fold('paschimottanasana'),
  // The reference has D in place of B here, so D is no step of its own before the backbends.
  fold('paschimottanasana-b'),
  lift('purvottanasana'),
  ...bothSides('ardha-baddha-padma-paschimottanasana'),
  ...bothSides('triang-mukha-eka-pada-paschimottanasana'),
  ...bothSides('janu-sirsasana-a'),
  ...bothSides('janu-sirsasana-b'),
  ...bothSides('janu-sirsasana-c'),
  ...bothSides('marichyasana-a'),
  ...bothSides('marichyasana-b'),
  ...bothSides('marichyasana-c'),
  ...bothSides('marichyasana-d'),
  lift('navasana'),
  fold('bhujapidasana'),
  lift('kurmasana'),
  lift('supta-kurmasana'),
  lift('garbha-pindasana'),
  lift('kukkutasana'),
  fold('baddha-konasana-a'),
  fold('baddha-konasana-b'),
  fold('upavistha-konasana'),
  lift('upavistha-konasana-b'),
  lift('supta-konasana'),
  right('supta-padangusthasana', 'exhale', 5),
  right('supta-padangusthasana-b', 'exhale', 5),
  left('supta-padangusthasana', 'exhale', 5),
  left('supta-padangusthasana-b', 'exhale', 5),
  lift('ubhaya-padangusthasana'),
  fold('urdhva-mukha-paschimottanasana'),
  lift('setu-bandhasana'),
];

const FINISHING: readonly Held[] = [
  lift('urdhva-dhanurasana'),
  held('paschimottanasana-d', 'exhale', 10),
  held('salamba-sarvangasana', 'inhale', 10),
  held('halasana', 'exhale', 8),
  held('karnapidasana', 'exhale', 8),
  held('urdhva-padmasana', 'inhale', 8),
  held('pindasana', 'exhale', 8),
  held('matsyasana', 'inhale', 8),
  held('uttana-padasana', 'inhale', 8),
  held('sirsasana', 'inhale', 15),
  held('ardha-sirsasana', 'exhale', 10),
  held('sirsasana-head-lifted', 'inhale', 10),
  held('balasana', 'free'),
  held('baddha-padmasana', 'inhale'),
  held('yoga-mudra', 'exhale', 10),
  held('padmasana', 'inhale', 10),
  held('utpluthih', 'inhale', 10),
  held('savasana', 'free'),
];

/** The three parts after the sun salutations, by the names of their sections. */
export const PRIMARY_SERIES: Readonly<Record<string, readonly Held[]>> = {
  'Standing sequence': STANDING,
  'Seated sequence': SEATED,
  'Finishing sequence': FINISHING,
};
