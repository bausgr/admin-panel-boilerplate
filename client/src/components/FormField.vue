<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { inputClass } from '@/utils/styles';

// Labelled text/number input with its error message. Extra attributes (type, maxlength, autocomplete...)
// go to the <input>.
defineOptions({ inheritAttrs: false });
const model = defineModel<string | number>({ required: true });
const props = defineProps<{ id: string; label: string; error?: string; help?: string }>();
const attrs = useAttrs();

const describedBy = computed(
  () => [props.help && `${props.id}-help`, props.error && `${props.id}-error`].filter(Boolean).join(' ') || undefined,
);
</script>

<template>
  <div :class="attrs.class">
    <label :for="id" class="block text-sm font-medium text-slate-700"><slot name="label">{{ label }}</slot></label>
    <input
      :id="id"
      v-model="model"
      v-bind="{ ...attrs, class: undefined }"
      :class="inputClass"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
    />
    <p v-if="help" :id="`${id}-help`" class="mt-1 text-xs text-slate-500">{{ help }}</p>
    <p v-if="error" :id="`${id}-error`" class="mt-1 text-sm text-rose-700">{{ error }}</p>
  </div>
</template>
