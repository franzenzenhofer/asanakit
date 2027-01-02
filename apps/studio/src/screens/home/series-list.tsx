import type { JSX } from 'preact';
import type { FigureView } from '../../engine/render.js';
import { allSeries, type Series } from '../../engine/series.js';
import { formatRoute } from '../../router.js';
import { Card, CardName } from '../../ui/card.js';
import { Figure } from '../../ui/figure.js';
import { GroundUnder } from '../../ui/ground.js';
import { countWords } from '../words.js';

/** The same objects at every call, so that no figure is drawn again. */
const SAMPLES = new WeakMap<Series, readonly FigureView[]>();

const sampleOf = (series: Series): readonly FigureView[] => {
  const known = SAMPLES.get(series);
  if (known !== undefined) return known;
  const sample = series.sample.map((view): FigureView => ({ ...view, ground: 'page' }));
  SAMPLES.set(series, sample);
  return sample;
};

const SeriesFigure = ({ view, sample }: { readonly view: FigureView; readonly sample: readonly FigureView[] }): JSX.Element => (
  <span class="series-figure">
    <Figure view={view} place="sample" caption="beside" beside={sample} />
    <GroundUnder view={view} />
  </span>
);

/** The figures are silent here: the name of the series is what counts, and its page says them all. */
const SeriesCard = ({ series }: { readonly series: Series }): JSX.Element => {
  const sample = sampleOf(series);
  return (
    <li>
      <Card layout="above" figure={sample.map((view) => <SeriesFigure key={view.pose.id} view={view} sample={sample} />)} isSilent>
        <CardName href={formatRoute({ page: 'sheet', id: series.id })}>{series.name}</CardName>
        <span>{countWords(series.steps, 'step')}</span>
      </Card>
    </li>
  );
};

/** Every series that comes with the Studio, the easiest first. */
export const SeriesList = (): JSX.Element => <ul class="series-list">{allSeries().map((series) => <SeriesCard key={series.id} series={series} />)}</ul>;
