# Sketchpad

A drawing field for HTML forms. No dependencies.

<img src=".github/sketch.svg" width="640" alt="A sailboat on the sea, drawing itself">

That picture was drawn on a `<sketch-pad>` and saved with `toSVG()`. It replays
itself without any JavaScript.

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
Mouse, touch and pen all work, and lines stay sharp on every screen.

> **2.0 is in development** and not on npm yet. Until it is, copy
> [`sketch-pad.js`](sketch-pad.js) into your project: that one file is all of it.
> The package names below are the ones it will have.

| Attributes | `name` `value` `required` `readonly` `disabled` `width` `height` `color` `pen-size` |
|---|---|
| Properties | the same, and `eraser` |
| Methods | `undo()` `redo()` `clear()` `replay({ speed })` `toBlob({ type, quality, background })` `toSVG({ animated, speed, label })` |
| Button commands | `--undo` `--redo` `--clear` `--replay` `--eraser` |
| Events | `input` and `change`, after each stroke |

Drawing needs a pointer, so offer another way to answer when one is required.

## What it can do

**Save an SVG that draws itself.** Strokes remember how they were drawn. An
animated SVG plays them back at the same pace, in an `<img>` or right in the
page, and stays still for people who prefer less motion.

```js
pad.toSVG(); // a still picture
pad.toSVG({ animated: true, speed: 2 });
```

It also works on a server, from a posted value. It throws if that is not a drawing.

```js
import { toSVG } from 'sketchpad';

const svg = toSVG(formData.get('drawing'), { animated: true });
```

**Erase.** A `--eraser` button switches between pen and eraser, and the other end
of a pen erases where the browser reports it. It takes whole strokes, and undo
brings them back. Style the pad while erasing with `sketch-pad:state(eraser)`.

```html
<button type="button" commandfor="pad" command="--eraser">Pen / eraser</button>
```

**Draw over a picture.** Give the pad a CSS background. It is never part of the
value, so undo and clear leave it alone. To export both together, pass it along:

```html
<sketch-pad id="pad" style="background: url(map.png) 0 0 / 100% 100%"></sketch-pad>
```

```js
await pad.toBlob({ background: document.querySelector('img') }); // or a color, such as 'white'
```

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

## Backends

The plain tag already posts from any server's forms. These packages add a form
helper, a `Drawing` that rejects anything a pad would not have sent, and an SVG
to show it with, which needs no JavaScript and suits emails and PDFs too.

**Rails** 8+, in [`backends/rails`](backends/rails). Add `import "sketchpad"` to `application.js`.

```ruby
class Post < ApplicationRecord
  attribute :drawing, :sketchpad # a text column
  validates :drawing, presence: true, sketchpad: true
end
```

```erb
<%= form.sketch_pad :drawing, width: 600, pen_size: 5, required: true %>
<%= @post.drawing.to_svg %>
```

**Phoenix** 1.8+, with or without **LiveView**, in [`backends/phoenix`](backends/phoenix)

```elixir
field :drawing, Sketchpad.Drawing # a text column
```

```heex
<.sketch_pad field={@form[:drawing]} width={600} pen_size={5} required />
<.drawing value={@post.drawing} />
```

Add `import Sketchpad` where you use them, and the hook to `app.js`. Strokes
drawn while LiveView is busy or reconnecting are kept.

```js
import { SketchPad } from "sketchpad"
const liveSocket = new LiveSocket("/live", Socket, { hooks: { SketchPad } })
```

**Laravel** 12+, in [`backends/laravel`](backends/laravel). Put `@sketchpadScripts` in the page's head.

```php
protected function casts(): array { return ['drawing' => Drawing::class]; } // a text column

$request->validate(['drawing' => ['required', new ValidDrawing]]);
```

```blade
<x-sketch-pad name="drawing" :value="$post->drawing" width="600" :pen-size="5" required />
{{ $post->drawing->svg() }}
```

**Django** 5.2+, in [`backends/django`](backends/django). Add `"sketchpad"` to `INSTALLED_APPS`. It works in the admin too.

```python
from sketchpad.models import DrawingField

class Post(models.Model):
    drawing = DrawingField()
```

```django
{{ form.media }} {{ form.drawing }}
{{ post.drawing.svg }}
```

## Upgrading from 0.1

`new Sketchpad({ element })` and jQuery are gone: use the `<sketch-pad>` tag.
Saved drawings still load, by setting them as its `value`. `animate()` is now
`replay()`, at the speed it was drawn. The npm version of 0.1 needed jQuery.

## Development

```sh
npm install
npx playwright install chromium firefox webkit
npm test       # the element, in all three browsers
npm run demo   # a form to try it with
npm run build  # after changing sketch-pad.js: updates the backends' copies
```

`backends/fixtures.json` holds what every backend must accept, reject and
render. Each one tests itself against it.

## Credits

Made by [Nihey Takizawa](https://github.com/nihey), [Jean Lucas](https://github.com/jeanleonino)
and [everyone who has contributed](https://github.com/yiom/sketchpad/graphs/contributors).
MIT licensed.

## Backers

Thank you to all our backers! 🙏 [[Become a backer](https://opencollective.com/sketchpad#backer)]

<a href="https://opencollective.com/sketchpad#backers" target="_blank"><img src="https://opencollective.com/sketchpad/backers.svg?width=890"></a>


## Sponsors

Support this project by becoming a sponsor. Your logo will show up here with a link to your website. [[Become a sponsor](https://opencollective.com/sketchpad#sponsor)]

<a href="https://opencollective.com/sketchpad/sponsor/0/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/0/avatar.svg"></a>
<a href="https://opencollective.com/sketchpad/sponsor/1/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/1/avatar.svg"></a>
<a href="https://opencollective.com/sketchpad/sponsor/2/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/2/avatar.svg"></a>
<a href="https://opencollective.com/sketchpad/sponsor/3/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/3/avatar.svg"></a>
<a href="https://opencollective.com/sketchpad/sponsor/4/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/4/avatar.svg"></a>
<a href="https://opencollective.com/sketchpad/sponsor/5/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/5/avatar.svg"></a>
<a href="https://opencollective.com/sketchpad/sponsor/6/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/6/avatar.svg"></a>
<a href="https://opencollective.com/sketchpad/sponsor/7/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/7/avatar.svg"></a>
<a href="https://opencollective.com/sketchpad/sponsor/8/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/8/avatar.svg"></a>
<a href="https://opencollective.com/sketchpad/sponsor/9/website" target="_blank"><img src="https://opencollective.com/sketchpad/sponsor/9/avatar.svg"></a>
