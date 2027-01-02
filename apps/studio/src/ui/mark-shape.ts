/**
 * The logo: a white person who sits before the whole red dot, with open arms and a notch between the knees. Each part is one half of
 * the body, and the other half is its mirror image. `npm run studio:pictures` makes the icons of it.
 */

/** The square the logo is drawn in. */
export const MARK_BOX = 100;

export const DOT = { cx: 50, cy: 50, r: 47 } as const;

export const HEAD = { cx: 50, cy: 25, r: 9 } as const;

/** From the left half to the right one. */
export const MIRROR = 'matrix(-1 0 0 1 100 0)';

/** With an opening between arm and body. */
export const HALF =
  'M50.3 37.2C42.5 37.2 37 38.8 34.5 43.5C32.3 47.8 30.8 53 28.2 57C26.2 60.2 23.3 62.3 20.5 64.3C17.6 66.4 16.8 69.6 16.8 72.3C16.8 78.3 21.7 82 28.6 82C37.5 82 44.8 79.8 50.3 73.8Z' +
  'M43.2 47.8C39.8 47.8 38.6 50.2 37.5 53.2C36.2 56.8 34.4 59.8 32 62.2C30 64.2 31 66.8 33.8 66.8L42 66.8C43.4 66.8 44 66 43.9 64.8C43.5 60 43.7 54 44.4 49.4C44.6 48.4 44.2 47.8 43.2 47.8Z';

/** For less than 20px, where an opening would be a grey spot. */
export const SMALL_HALF =
  'M50.3 36.5C41 36.5 37.5 41 35.5 48.5C33.6 55.5 29.5 60.5 22.5 63C15 65.6 12.8 70 14.2 74.5C15.8 79.6 22 81.5 30 81.5C38.5 81.5 45 79.5 50.3 76.5Z';
