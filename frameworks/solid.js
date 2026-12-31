// import SketchPad from 'sketchpad/solid';
// <SketchPad value={drawing()} onChange={(event) => setDrawing(event.currentTarget.value)} />
import { createComponent, createEffect, merge, omit } from 'solid-js';
import { Dynamic } from '@solidjs/web';
import '../sketch-pad.js';

export default function SketchPad(props) {
  let element;
  let mounted = false;

  createEffect(
    () => props.value,
    (value) => {
      if (value != null) {
        if (!mounted) element.defaultValue = value;
        element.value = value;
      }
      mounted = true;
    },
  );

  return createComponent(Dynamic, merge(omit(props, 'value', 'penSize', 'ref'), {
    component: 'sketch-pad',
    ref(node) {
      element = node;
      props.ref?.(node);
    },
    get 'pen-size'() { return props.penSize; },
  }));
}
