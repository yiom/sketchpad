import type { DefineSetupFnComponent, HTMLAttributes } from 'vue';
import type { SketchPadProps } from '../sketch-pad.js';

export interface Props extends SketchPadProps, /* @vue-ignore */ Omit<HTMLAttributes, 'color'> {
  modelValue?: string;
  readonly?: boolean;
}

declare const SketchPad: DefineSetupFnComponent<Props, { 'update:modelValue': (value: string) => void }>;
export default SketchPad;
