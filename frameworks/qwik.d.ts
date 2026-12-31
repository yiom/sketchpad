import type { Component, HTMLAttributes, QRL, Signal } from '@builder.io/qwik';
import type { SketchPad as SketchPadElement, SketchPadProps } from '../sketch-pad.js';

export interface Props
  extends SketchPadProps, Omit<HTMLAttributes<SketchPadElement>, keyof SketchPadProps | 'ref' | 'children' | 'onChange$' | 'onInput$'> {
  value?: string;
  'bind:value'?: Signal<string | undefined>;
  readonly?: boolean;
  ref?: Signal<SketchPadElement | undefined> | ((element: SketchPadElement) => void);
  onChange$?: QRL<(event: Event, element: SketchPadElement) => void>;
  onInput$?: QRL<(event: Event, element: SketchPadElement) => void>;
}

declare const SketchPad: Component<Props>;
export default SketchPad;
