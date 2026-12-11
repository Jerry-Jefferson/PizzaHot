import {
  type MaybeRefOrGetter,
  onScopeDispose,
  readonly,
  type Ref,
  ref,
  toValue,
  watch,
} from "vue";

export function useObjectUrl(file: MaybeRefOrGetter<File | null>): Readonly<Ref<string | null>> {
  const url = ref<string | null>(null);

  function release(): void {
    if (url.value) {
      URL.revokeObjectURL(url.value);
      url.value = null;
    }
  }

  watch(
    () => toValue(file),
    (selected) => {
      release();
      if (selected) {
        url.value = URL.createObjectURL(selected);
      }
    },
    { immediate: true }
  );

  onScopeDispose(release);

  return readonly(url);
}
