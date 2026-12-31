import type { Component } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { SketchPad as SketchPadElement, SketchPadProps } from '../sketch-pad.js';

export interface Props extends SketchPadProps, Omit<HTMLAttributes<SketchPadElement>, keyof SketchPadProps | 'children'> {
  value?: string;
  readonly?: boolean;
  /** The <sketch-pad> element, for `bind:element`. */
  element?: SketchPadElement;
}

declare const SketchPad: Component<Props, {}, 'value' | 'element'>;
export default SketchPad;
