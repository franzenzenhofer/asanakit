/** One of several values to choose from: in a segmented switch, a list of radio buttons, a select or a filter. */
export interface Choice<Value extends string> {
  readonly value: Value;
  readonly label: string;
  readonly disabled?: boolean;
}
