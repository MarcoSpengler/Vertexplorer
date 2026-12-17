<script setup lang="ts">
import { computed } from "vue";
import { Moon, Sun } from "lucide-vue-next";
import { algorithmGroups, getAlgorithm, groupOf } from "../algorithms/registry";
import { useAppStore } from "../store/useAppStore";

const store = useAppStore();
const algorithm = computed(() => getAlgorithm(store.algorithmId));
const examples = computed(() => algorithm.value?.examples ?? []);
const example = computed(() => examples.value.find((item) => item.id === store.exampleId));
const algorithmValue = computed(() => (store.mode === "hollow-heap" ? "hollow-heap" : store.algorithmId));
const blurb = computed(() =>
  store.mode === "hollow-heap"
    ? "Insert a key, extract the minimum, or click a node to decrease its key or delete it."
    : (example.value?.description ?? algorithm.value?.description),
);

function onAlgorithmChange(event: Event) {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement)) {
    return;
  }
  if (target.value === "hollow-heap") {
    store.showHollowHeap();
    return;
  }
  store.setAlgorithm(target.value);
}

function onExampleChange(event: Event) {
  const target = event.target;
  if (target instanceof HTMLSelectElement) {
    store.setExample(target.value);
  }
}
</script>

<template>
  <header class="flex flex-wrap items-end gap-x-4 gap-y-3 border-b border-[var(--app-line)] px-4 py-3">
    <div class="mr-auto min-w-48">
      <p class="text-xs font-semibold tracking-wide text-[var(--app-muted)] uppercase">
        {{ store.mode === "hollow-heap" ? "Data structures · Priority queue" : (groupOf(store.algorithmId)?.label ?? "Graph algorithms") }}
      </p>
      <p class="max-w-xl text-sm text-[var(--app-muted)]">
        {{ blurb }}
      </p>
    </div>
    <label class="flex flex-col gap-1 text-xs text-[var(--app-muted)]">
      Algorithm
      <select
        class="h-9 min-w-48 rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] px-2 text-sm text-[var(--app-ink)]"
        :value="algorithmValue"
        aria-label="Algorithm"
        @change="onAlgorithmChange"
      >
        <optgroup v-for="group in algorithmGroups" :key="group.label" :label="group.label">
          <option v-for="item in group.algorithms" :key="item.id" :value="item.id">
            {{ item.name }}
          </option>
        </optgroup>
        <optgroup label="Data structures">
          <option value="hollow-heap">Hollow heap</option>
        </optgroup>
      </select>
    </label>
    <label v-if="store.mode !== 'hollow-heap'" class="flex flex-col gap-1 text-xs text-[var(--app-muted)]">
      Example
      <select
        class="h-9 min-w-56 rounded-md border border-[var(--app-line)] bg-[var(--app-surface)] px-2 text-sm text-[var(--app-ink)]"
        :value="store.exampleId"
        aria-label="Example graph"
        @change="onExampleChange"
      >
        <option v-for="item in examples" :key="item.id" :value="item.id">
          {{ item.name }}{{ store.edited && item.id === store.exampleId ? " (edited)" : "" }}
        </option>
      </select>
    </label>
    <button
      type="button"
      class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--app-line)] bg-[var(--app-surface)]"
      :aria-label="store.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
      @click="store.toggleTheme"
    >
      <Sun v-if="store.theme === 'dark'" aria-hidden="true" :size="16" />
      <Moon v-else aria-hidden="true" :size="16" />
    </button>
  </header>
</template>
