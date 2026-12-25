import { z } from 'zod';

/** A day as `YYYY-MM-DD`, and only one the calendar has. It is a string in a file and in the data: a day has no hour and no time zone. */
export const dateSchema = z.iso.date();
