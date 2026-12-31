<!--
  import SketchPad from 'sketchpad/svelte';
  <SketchPad bind:value={drawing} name="drawing" required />
-->
<script>
  import { onMount } from 'svelte';
  import '../sketch-pad.js';

  let { value = $bindable(), element = $bindable(), penSize, readonly, required, disabled, onchange, ...rest } = $props();

  onMount(() => {
    if (value != null) element.defaultValue = value;
  });

  $effect(() => {
    if (value != null) element.value = value;
  });

  function changed(event) {
    value = event.currentTarget.value;
    onchange?.(event);
  }
</script>

<!-- 'true' reads as true both as an attribute and as a property. -->
<sketch-pad
  {...rest}
  bind:this={element}
  pen-size={penSize}
  readonly={readonly ? 'true' : undefined}
  required={required ? 'true' : undefined}
  disabled={disabled ? 'true' : undefined}
  onchange={changed}
></sketch-pad>
