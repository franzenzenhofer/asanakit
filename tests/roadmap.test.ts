/** Nothing that was asked for gets lost: every wish has a ticket, every ticket is there once, and every asana to make is on the list or in the library. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { files } from '@franzenzenhofer/asanakit-library';
import { describe, expect, it } from 'vitest';

const ROADMAP = fileURLToPath(new URL('../docs/roadmap/', import.meta.url));
const read = (path: string): string => readFileSync(`${ROADMAP}${path}`, 'utf8');

const epics = readdirSync(ROADMAP).filter((name) => /^E\d+-.*\.md$/.test(name)).map((name) => ({ name, text: read(name) }));
const ticketsIn = (text: string): string[] => [...text.matchAll(/^##+ (E\d+-\d+[a-z]?) /gm)].map(([, id = '']) => id);
const tickets = epics.flatMap(({ text }) => ticketsIn(text));
const namedIn = (text: string): string[] => [...text.matchAll(/\bE\d+-\d\d[a-z]?\b/g)].map(([id]) => id);

const wishes = read('wishes-2027-01.md').split('\n').filter((line) => line.startsWith('| ')).slice(1);

interface ToMake {
  readonly id: string;
  readonly nearest?: string;
  readonly ticket: string;
}

const toMake = JSON.parse(read('../library/to-make.json')) as readonly ToMake[];
const inLibrary = new Set(files.map(({ path }) => path.replace(/^.*\//, '').replace(/\.pose\.yaml$/, '')));

describe('the tickets', () => {
  it('have a number of their own, in the epic they belong to', () => {
    expect(tickets.filter((id, index) => tickets.indexOf(id) !== index)).toEqual([]);
    expect(epics.flatMap(({ name, text }) => ticketsIn(text).filter((id) => !name.startsWith(`${id.split('-')[0]}-`)))).toEqual([]);
  });

  it.each(epics.filter(({ name }) => /^E1[1-57]-/.test(name)))('of $name lead to tickets that exist', ({ text }) => {
    expect(namedIn(text).filter((id) => !tickets.includes(id))).toEqual([]);
  });
});

describe('the wishes of 2027-01-01', () => {
  it('are there', () => {
    expect(wishes.length).toBeGreaterThanOrEqual(28);
  });

  it.each(wishes)('%s', (wish) => {
    const named = namedIn(wish.split('|')[2] ?? '');
    expect(named).not.toEqual([]);
    expect(named.filter((id) => !tickets.includes(id))).toEqual([]);
  });

  it('are behind every new ticket', () => {
    const wished = wishes.flatMap(namedIn);
    const linked = epics.flatMap(({ text }) => namedIn(text));
    expect(tickets.filter((id) => /^E1[1-57]-/.test(id) && !wished.includes(id) && linked.filter((one) => one === id).length < 2)).toEqual([]);
  });
});

describe('the asanas to make', () => {
  it('leave the list when they are in the library', () => {
    expect(toMake.filter(({ id }) => inLibrary.has(id)).map(({ id }) => id)).toEqual([]);
  });

  it('name a neighbour that exists, and a ticket that names them', () => {
    expect(toMake.filter(({ nearest }) => nearest !== undefined && !inLibrary.has(nearest))).toEqual([]);
    const textOf = (ticket: string): string => epics.map(({ text }) => text.split(/^### /m).find((part) => part.startsWith(ticket))).find((part) => part !== undefined) ?? '';
    expect(toMake.filter(({ id, ticket }) => !textOf(ticket).includes(`\`${id}\``))).toEqual([]);
  });

  it('are as many as the tickets name, less those that are made', () => {
    const batches = epics.find(({ name }) => name.startsWith('E14-'))?.text.split('\n').filter((line) => line.startsWith('- Goal: in the library and checked')) ?? [];
    const named = batches.flatMap((line) => [...line.matchAll(/`([^`]+)`/g)].map(([, id = '']) => id));
    const waiting = new Set(toMake.map(({ id }) => id));
    expect(named).toHaveLength(129);
    expect(named.filter((id) => !waiting.has(id) && !inLibrary.has(id))).toEqual([]);
  });
});
