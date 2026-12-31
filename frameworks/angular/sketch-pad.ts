// import { SketchPad } from 'sketchpad/angular';
//
// @Component({ imports: [SketchPad], template: `<sketch-pad [formControl]="drawing" required />` })
//
// Works with reactive forms, ngModel and [(value)]. The component's host is the
// <sketch-pad> element itself, so no CUSTOM_ELEMENTS_SCHEMA is needed.
import {
  Component, ElementRef, afterRenderEffect, booleanAttribute, forwardRef, inject, input, model, signal,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import type { SketchPad as SketchPadElement } from 'sketchpad';
import 'sketchpad';

@Component({
  selector: 'sketch-pad',
  template: '',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SketchPad), multi: true }],
  host: {
    '[attr.width]': 'width()',
    '[attr.height]': 'height()',
    '[attr.color]': 'color()',
    '[attr.pen-size]': 'penSize()',
    '[attr.readonly]': 'readonly() ? "" : null',
    '[attr.required]': 'required() ? "" : null',
    '[attr.disabled]': 'disabled() || disabledByForm() ? "" : null',
    '(change)': 'changed()',
    '(blur)': 'touched()',
  },
})
export class SketchPad implements ControlValueAccessor {
  readonly value = model<string | undefined>();
  readonly width = input<number | string>();
  readonly height = input<number | string>();
  readonly color = input<string>();
  readonly penSize = input<number | string>();
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });

  /** The <sketch-pad> element, for undo(), replay() and the rest. */
  readonly element: SketchPadElement = inject(ElementRef).nativeElement;

  protected readonly disabledByForm = signal(false);
  protected touched: () => void = () => {};
  private report: (value: string) => void = () => {};
  private rendered = false;

  constructor() {
    afterRenderEffect(() => {
      const value = this.value();
      if (value != null) {
        if (!this.rendered) this.element.defaultValue = value;
        this.element.value = value;
      }
      this.rendered = true;
    });
  }

  protected changed() {
    this.value.set(this.element.value);
    this.report(this.element.value);
  }

  writeValue(value: string | null) { this.value.set(value ?? ''); }
  registerOnChange(report: (value: string) => void) { this.report = report; }
  registerOnTouched(touched: () => void) { this.touched = touched; }
  setDisabledState(disabled: boolean) { this.disabledByForm.set(disabled); }
}
