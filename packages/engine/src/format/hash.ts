import { z } from 'zod';

/** `sha256:` and 64 lowercase hexadecimal digits: which exact content a document has. */
export type ContentHash = `sha256:${string}`;

export const HASH_PATTERN = /^sha256:[0-9a-f]{64}$/;

/** The pattern sees to it that the text is a hash, which the type of a string cannot say. */
export const hashSchema = z.string().regex(HASH_PATTERN) as unknown as z.ZodType<ContentHash, ContentHash>;
