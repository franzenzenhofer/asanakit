export type IssueCode =
  | 'joint-range'
  | 'joint-cannot'
  | 'cervical-rotation'
  | 'cervical-bend'
  | 'below-ground'
  | 'no-ground-contact'
  | 'contact-off-ground';

export interface Issue {
  readonly code: IssueCode;
  readonly message: string;
  /** An error is a body that cannot exist. A warning is one that few people have. */
  readonly severity: 'error' | 'warning';
}
