import type { JSX } from 'preact';
import { Button } from '../../ui/button.js';
import type { Addressed } from '../object-route.js';
import { edit } from './way.js';

/** The first command of every asana, sheet and collection, whoever it is from. What is not one's own becomes a copy with the first change. */
export const EditButton = (object: Addressed): JSX.Element => <Button kind="primary" onClick={() => edit(object)}>Edit</Button>;
