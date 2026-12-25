/**
 * Loaded before a program (`node --import`): when the program ends, the address of every script it loaded
 * is in the file that LOADED_SCRIPTS names, one per line. The list comes from V8's own debugger.
 */
import { writeFileSync } from 'node:fs';
import { type Debugger, Session } from 'node:inspector';

const file = process.env['LOADED_SCRIPTS'];
if (file === undefined) throw new Error('LOADED_SCRIPTS must name the file for the list');

const loaded: string[] = [];
const session = new Session();
session.connect();
session.on('Debugger.scriptParsed', ({ params }: { params: Debugger.ScriptParsedEventDataType }) => {
  loaded.push(params.url);
});
session.post('Debugger.enable');

process.on('exit', () => writeFileSync(file, loaded.join('\n')));
