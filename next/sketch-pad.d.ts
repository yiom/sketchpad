export interface Stroke {
  color: string;
  size: number;
  /**
   * Packed, as `value` returns them: x, y and milliseconds, each the difference
   * from the point before, with x and y in tenths. Or as plain points.
   */
  points: string | [x: number, y: number, time: number][];
}

export interface Drawing {
  version: 1;
  width: number;
  height: number;
  strokes: Stroke[];
}

export class SketchPad extends HTMLElement {
  value: string;
  defaultValue: string;
  name: string;
  required: boolean;
  readOnly: boolean;
  disabled: boolean;
  width: number;
  height: number;
  color: string;
  penSize: number;
  readonly type: 'sketch-pad';
  readonly form: HTMLFormElement | null;
  readonly labels: NodeList;
  readonly validity: ValidityState;
  readonly validationMessage: string;
  readonly willValidate: boolean;
  checkValidity(): boolean;
  reportValidity(): boolean;
  undo(): boolean;
  redo(): boolean;
  clear(): boolean;
  animate(options?: { speed?: number }): any;
  toBlob(type?: string, quality?: number): Promise<Blob | null>;
}

declare global {
  interface HTMLElementTagNameMap {
    'sketch-pad': SketchPad;
  }
}
