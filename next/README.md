# Sketchpad

A drawing field for HTML forms. No dependencies.

```html
<script type="module" src="sketch-pad.js"></script>

<form method="post">
  <label for="pad">Your drawing</label>
  <sketch-pad id="pad" name="drawing" required></sketch-pad>

  <button type="button" commandfor="pad" command="--undo">Undo</button>
  <button type="button" commandfor="pad" command="--clear">Clear</button>
  <button>Send</button>
</form>
```

It behaves like a `<textarea>` you draw in: it submits, resets, validates, and
can be `disabled` or `readonly`. Its value is a JSON string, or `''` when empty.

| Attributes | `name` `value` `required` `readonly` `disabled` `width` `height` `color` `pen-size` |
|---|---|
| Methods | `undo()` `redo()` `clear()` `replay({ speed })` `toBlob(type)` |
| Button commands | `--undo` `--redo` `--clear` `--replay` |
| Events | `input` and `change`, after each stroke |

Drawing needs a pointer, so offer another way to answer when one is required.

## Frameworks

Each component is a thin layer over the same element. All of them render on the
server, and pass other attributes and events straight through.

**React** 18+, including Next.js. Use `defaultValue` instead to leave it uncontrolled.

```jsx
import SketchPad from 'sketchpad/react'; // or 'sketchpad/preact'

<SketchPad name="drawing" value={drawing} onChange={(event) => setDrawing(event.currentTarget.value)} />
```

**Vue** 3.5+, including Nuxt

```vue
<script setup>
import SketchPad from 'sketchpad/vue';
const drawing = ref('');
</script>

<template><SketchPad v-model="drawing" name="drawing" /></template>
```

**Svelte** 5, including SvelteKit

```svelte
<script>
  import SketchPad from 'sketchpad/svelte';
  let drawing = $state('');
</script>

<SketchPad bind:value={drawing} name="drawing" />
```

**Angular** 22+, with reactive forms, `ngModel` or `[(value)]`

```ts
import { SketchPad } from 'sketchpad/angular';

@Component({
  imports: [SketchPad, ReactiveFormsModule],
  template: `<sketch-pad [formControl]="drawing" />`,
})
```

**Solid** 2

```jsx
import SketchPad from 'sketchpad/solid';

<SketchPad name="drawing" value={drawing()} onChange={(event) => setDrawing(event.currentTarget.value)} />
```

**Qwik** 1.20+

```tsx
import SketchPad from 'sketchpad/qwik';

const drawing = useSignal('');
<SketchPad bind:value={drawing} name="drawing" />
```

**Astro** 7+

```astro
---
import SketchPad from 'sketchpad/astro';
---
<SketchPad name="drawing" required />
```

**Lit, Alpine, htmx** and server-rendered sites need no component. Import
`sketchpad` once and use the tag like any other field:

```html
<!-- Lit -->    <sketch-pad .value=${this.drawing} @change=${(e) => (this.drawing = e.currentTarget.value)}></sketch-pad>
<!-- Alpine --> <sketch-pad x-model="drawing"></sketch-pad>
<!-- htmx -->   <form hx-post="/save"><sketch-pad name="drawing" required></sketch-pad></form>
```

## Development

`node demo.mjs` serves a demo form. `npm run build` compiles the Angular
component, the only part that needs a build step.
