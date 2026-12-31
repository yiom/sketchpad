// In assets/js/app.js:
//
//   import { SketchPad } from "sketchpad"
//   const liveSocket = new LiveSocket("/live", Socket, { hooks: { SketchPad }, ... })
//
// Without LiveView, `import "sketchpad"` is all a page needs.
import './sketch-pad.js';

// LiveView writes the form's value back to the page after every phx-change. By
// then there may be another stroke, which that older value must not erase. So
// values the pad itself sent are recognised and skipped, and anything else (a
// cleared form, another drawing) is the server's own change and is shown.
export const SketchPad = {
  mounted() {
    this.sent = [];
    this.shown = this.el.defaultValue;
    this.onInput = () => this.sent.push(this.el.value);
    this.onSubmit = (event) => {
      if (event.target === this.el.form) this.sent = [this.el.value];
    };
    this.el.addEventListener('input', this.onInput);
    window.addEventListener('submit', this.onSubmit, true);
  },

  updated() {
    const value = this.el.defaultValue;
    if (value === this.shown) return;
    this.shown = value;
    const echo = this.sent.indexOf(value);
    if (echo === -1) {
      this.sent = [];
      this.el.value = value;
    } else {
      this.sent.splice(0, echo + 1);
    }
  },

  // LiveView recovers forms from the page's HTML, which lacks what was drawn
  // while disconnected.
  reconnected() {
    if (this.el.value !== this.el.defaultValue) {
      this.el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  },

  destroyed() {
    window.removeEventListener('submit', this.onSubmit, true);
  },
};
