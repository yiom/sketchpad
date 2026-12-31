import type { JSX } from '@solidjs/web';
import type { SketchPad as SketchPadElement, SketchPadProps } from '../sketch-pad.js';

type SketchPadEvent = Event & { currentTarget: SketchPadElement };

export interface Props
  extends SketchPadProps, Omit<JSX.HTMLAttributes<SketchPadElement>, keyof SketchPadProps | 'ref' | 'onChange' | 'onInput' | 'children'> {
  value?: string;
  readonly?: boolean;
  ref?: SketchPadElement | ((element: SketchPadElement) => void);
  onChange?: (event: SketchPadEvent) => void;
  onInput?: (event: SketchPadEvent) => void;
}

export default function SketchPad(props: Props): JSX.Element;
