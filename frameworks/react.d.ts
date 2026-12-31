import type { ForwardRefExoticComponent, HTMLAttributes, RefAttributes } from 'react';
import type { SketchPad as SketchPadElement, SketchPadProps } from '../sketch-pad.js';

type SketchPadEvent = Event & { currentTarget: SketchPadElement };

export interface Props
  extends SketchPadProps, Omit<HTMLAttributes<SketchPadElement>, 'color' | 'defaultValue' | 'onChange' | 'onInput' | 'children'> {
  value?: string;
  defaultValue?: string;
  readOnly?: boolean;
  onChange?: (event: SketchPadEvent) => void;
  onInput?: (event: SketchPadEvent) => void;
}

declare const SketchPad: ForwardRefExoticComponent<Props & RefAttributes<SketchPadElement>>;
export default SketchPad;
