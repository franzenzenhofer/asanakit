import type { DocumentKind } from '@franzenzenhofer/asanakit-engine';
import * as fc from 'fast-check';
import { sheets, unroundedPoses, variations } from './documents.js';

/** Documents that are right, and the same with a wrong value at one place. */

export interface Made {
  readonly kind: DocumentKind;
  readonly document: unknown;
}

export const rightDocuments: fc.Arbitrary<Made> = fc.oneof(
  fc.record({ kind: fc.constant('pose' as const), document: fc.oneof(unroundedPoses, variations) }),
  fc.record({ kind: fc.constant('sheet' as const), document: sheets }),
);

/** Some of them are right at some places. */
const wrongValues = fc.constantFrom<unknown>(
  null, true, 0, 0.5, -1e300, 90, -90, '', 'zzzzz', 'Not An Id!', 'a\u000bb', [], [1], {}, { typo: 1 }, { type: 'mat' }, { flex: 1, extend: 1 }, { elevation: 90, azimuth: 1 },
);

type Path = readonly (string | number)[];

/** Where keys and entries are, but not in the values of other programs. */
const placesOf = (value: unknown): Path[] => {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).filter(([key]) => !key.startsWith('x-'))
    .flatMap(([key, inner]) => [[key], ...placesOf(inner).map((path) => [key, ...path])]);
};

const withValue = (value: unknown, [key, ...rest]: Path, put: unknown): unknown => {
  if (key === undefined) return put;
  if (Array.isArray(value)) return value.with(Number(key), withValue(value[Number(key)], rest, put));
  const map = value as Readonly<Record<string, unknown>>;
  return { ...map, [key]: withValue(map[key], rest, put) };
};

export const wrongDocuments: fc.Arbitrary<Made> = fc.record({ made: rightDocuments, at: fc.nat(), wrong: wrongValues }).map(({ made, at, wrong }) => {
  const places = placesOf(made.document);
  return { kind: made.kind, document: withValue(made.document, places[at % places.length] ?? [], wrong) };
});
