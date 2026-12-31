// import SketchPad from 'sketchpad/vue';
// <SketchPad v-model="drawing" name="drawing" required />
//
// A template ref's `$el` is the <sketch-pad> element.
import { defineComponent, h, onMounted, shallowRef, watch } from 'vue';
import '../sketch-pad.js';

export default defineComponent({
  name: 'SketchPad',
  props: { modelValue: String, penSize: Number, readonly: Boolean, required: Boolean, disabled: Boolean },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const element = shallowRef(null);
    const write = (value) => {
      if (value != null) element.value.value = value;
    };
    onMounted(() => {
      if (props.modelValue != null) element.value.defaultValue = props.modelValue;
      write(props.modelValue);
    });
    watch(() => props.modelValue, write, { flush: 'post' });

    return () => h('sketch-pad', {
      ref: element,
      'pen-size': props.penSize,
      readonly: props.readonly,
      required: props.required,
      disabled: props.disabled,
      onChange: (event) => emit('update:modelValue', event.currentTarget.value),
    });
  },
});
