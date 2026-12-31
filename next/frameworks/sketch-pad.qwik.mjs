// import SketchPad from 'sketchpad/qwik';
// <SketchPad bind:value={drawing} name="drawing" required />
//
// The .qwik.mjs ending tells Qwik's optimizer to process this file.
import { component$, jsx, useSignal, useVisibleTask$ } from '@builder.io/qwik';

export default component$((props) => {
  const element = useSignal();

  // A pad is ready to draw on as soon as the page is, so it doesn't wait to be
  // interacted with, as Qwik components otherwise do.
  useVisibleTask$(async ({ track }) => {
    const value = track(() => props['bind:value'] ? props['bind:value'].value : props.value);
    await import('../sketch-pad.js');
    const pad = element.value;
    if (!pad || value == null) return;
    if (!pad.hasAttribute('value')) pad.defaultValue = value;
    pad.value = value;
  }, { strategy: 'document-ready' });

  useVisibleTask$(({ cleanup }) => {
    const pad = element.value;
    const bound = props['bind:value'];
    if (!pad || !bound) return;
    const changed = () => { bound.value = pad.value; };
    pad.addEventListener('change', changed);
    cleanup(() => pad.removeEventListener('change', changed));
  }, { strategy: 'document-ready' });

  const { value, penSize, readonly, required, disabled, ref, 'bind:value': bound, ...rest } = props;
  return jsx('sketch-pad', {
    ...rest,
    ref: (node) => {
      element.value = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.value = node;
    },
    'pen-size': penSize,
    readonly: readonly ? 'true' : undefined,
    required: required ? 'true' : undefined,
    disabled: disabled ? 'true' : undefined,
  });
});
