import type { FunctionComponent, HTMLAttributes, Ref } from 'preact';
import type { SketchPad as SketchPadElement, SketchPadProps } from '../sketch-pad.js';

type SketchPadEvent = Event & { currentTarget: SketchPadElement };

export interface Props
  extends SketchPadProps, Omit<HTMLAttributes<SketchPadElement>, keyof SketchPadProps | 'ref' | 'onChange' | 'onInput' | 'children'> {
  value?: string;
  defaultValue?: string;
  readOnly?: boolean;
  ref?: Ref<SketchPadElement>;
  onChange?: (event: SketchPadEvent) => void;
  onInput?: (event: SketchPadEvent) => void;
}

declare const SketchPad: FunctionComponent<Props>;
export default SketchPad;
