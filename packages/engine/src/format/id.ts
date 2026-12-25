import { z } from 'zod';
import { ID_PATTERN } from './vocabulary.js';

/** Which object a document is, for ever: small letters and digits, with single hyphens between them. */
export const idSchema = z.string().regex(ID_PATTERN);
