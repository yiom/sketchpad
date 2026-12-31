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

/** What every framework component accepts, besides ordinary HTML attributes. */
export interface SketchPadProps {
  name?: string;
  form?: string;
  /** The drawing's own units, and its natural size in CSS pixels. */
  width?: number;
  height?: number;
  color?: string;
  penSize?: number;
  required?: boolean;
  disabled?: boolean;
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
  /** Whether the pointer erases, a whole stroke at a time, instead of drawing. */
  eraser: boolean;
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
  replay(options?: { speed?: number }): void;
  toBlob(options?: {
    type?: string;
    quality?: number;
    /** A color, or a picture to stretch behind the drawing. */
    background?: string | CanvasImageSource;
  }): Promise<Blob | null>;
  toSVG(options?: SVGOptions): string;
}

export interface SVGOptions {
  /** What a screen reader calls the image. Default: "Drawing". */
  label?: string;
  /** Draws itself, as `replay()` would, without scripts. Works in an `<img>`. */
  animated?: boolean;
  /** How fast an animated one plays. Default: 1, the speed it was drawn. */
  speed?: number;
}

/** Turns a value into an `<svg>`, on a server too. Throws if it is not a drawing. */
export function toSVG(value: string, options?: SVGOptions): string;

declare global {
  interface HTMLElementTagNameMap {
    'sketch-pad': SketchPad;
  }
}
