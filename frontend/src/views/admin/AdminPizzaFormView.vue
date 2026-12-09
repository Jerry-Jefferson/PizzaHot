<script setup lang="ts">
import { storeToRefs } from "pinia";
import Skeleton from "primevue/skeleton";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { onBeforeRouteLeave, useRoute, useRouter } from "vue-router";

import AdminPageHeader from "@/components/admin/AdminPageHeader.vue";
import PizzaBasicInfoCard from "@/components/admin/PizzaBasicInfoCard.vue";
import PizzaImageCard from "@/components/admin/PizzaImageCard.vue";
import PizzaIngredientsCard from "@/components/admin/PizzaIngredientsCard.vue";
import BaseBackLink from "@/components/base/BaseBackLink.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import BaseFormAlert from "@/components/base/BaseFormAlert.vue";
import { usePizzaForm } from "@/composables/catalog/usePizzaForm";
import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useConfirmDanger } from "@/composables/common/useConfirmDanger";
import { useLoadState } from "@/composables/common/useLoadState";
import { useIngredientsStore } from "@/stores/ingredients";
import { usePizzasStore } from "@/stores/pizzas";
import type { Ingredient, Pizza } from "@/types/pizza.types";
import { ROUTES } from "@/utils/constants/routes.constants";
import { getErrorMessage } from "@/utils/errors";
import { logError } from "@/utils/logger";
import { toMediaUrl } from "@/utils/media";

const i18n = useI18n();
const { t } = i18n;

const route = useRoute();
const router = useRouter();
const { showSuccess, showError } = useAppToast();
const confirmDanger = useConfirmDanger();

const pizzaId = computed(() => (typeof route.params.id === "string" ? route.params.id : null));
const isEditing = computed(() => pizzaId.value !== null);

const pizzasStore = usePizzasStore();
const { selected, isSelectedLoading, selectedError } = storeToRefs(pizzasStore);
watch(pizzaId, (id) => (id === null ? undefined : pizzasStore.fetchPizza(id)), {
  immediate: true,
});
const editedPizza = computed(() => (isEditing.value ? (selected.value ?? undefined) : undefined));

const {
  form,
  ingredientIds,
  originalName,
  isDirty,
  errors,
  formError,
  touch,
  validate,
  toPayload,
  markSaved,
  applyServerError,
} = usePizzaForm(editedPizza);

const ingredientsStore = useIngredientsStore();
const { items: ingredients, isLoading: isLoadingIngredients } = storeToRefs(ingredientsStore);
ingredientsStore.ensureLoaded().catch(logError("Ingredients load"));
const { run: createIngredient, isRunning: isCreatingIngredient } = useAction(
  ingredientsStore.createIngredient
);

const imageFile = ref<File | null>(null);
const newIngredientName = ref("");
const ingredientError = ref<string | null>(null);
const skipLeaveGuard = ref(false);

const hasUnsavedChanges = computed(() => isDirty.value || imageFile.value !== null);
const pizzaLoadState = useLoadState({
  data: selected,
  isLoading: isSelectedLoading,
  error: selectedError,
});
const isLoadingPizza = computed(() => isEditing.value && pizzaLoadState.isPending.value);
const isPizzaMissing = computed(() => isEditing.value && pizzaLoadState.hasLoadError.value);
const currentImageUrl = computed(() =>
  editedPizza.value?.image ? toMediaUrl(editedPizza.value.image) : null
);

const title = computed(() =>
  isEditing.value ? t("admin.pizzaForm.editTitle") : t("admin.pizzaForm.addTitle")
);
const subtitle = computed(() =>
  isEditing.value
    ? t("admin.pizzaForm.editSubtitle", { name: originalName.value })
    : t("admin.pizzaForm.addSubtitle")
);
const submitLabel = computed(() =>
  isEditing.value ? t("common.saveChanges") : t("admin.pizzaForm.submitAdd")
);
const canSubmit = computed(() => !isEditing.value || hasUnsavedChanges.value);

function selectIngredient(id: string): void {
  if (!ingredientIds.value.includes(id)) {
    ingredientIds.value = [...ingredientIds.value, id];
  }
}

function findIngredientByName(name: string): Ingredient | undefined {
  const wanted = name.toLowerCase();
  return ingredients.value.find((ingredient) => ingredient.name.toLowerCase() === wanted);
}

async function addIngredient(name: string): Promise<void> {
  ingredientError.value = null;
  const existing = findIngredientByName(name);
  if (existing) {
    selectIngredient(existing.id);
    newIngredientName.value = "";
    return;
  }
  try {
    const created = await createIngredient(name);
    selectIngredient(created.id);
    newIngredientName.value = "";
  } catch (error) {
    ingredientError.value = getErrorMessage(error, i18n);
  }
}

async function leaveTo(location: Parameters<typeof router.push>[0]): Promise<void> {
  skipLeaveGuard.value = true;
  await router.push(location);
}

async function savePizza(): Promise<Pizza> {
  const payload = toPayload();
  const id = pizzaId.value;
  return id ? pizzasStore.updatePizza(id, payload) : pizzasStore.createPizza(payload);
}

async function handleImageFailure(savedPizza: Pizza | null, error: unknown): Promise<void> {
  const summary = isEditing.value
    ? t("admin.pizzaForm.imageFailedAfterUpdate")
    : t("admin.pizzaForm.imageFailedAfterAdd");
  showError(error, summary);
  if (!savedPizza) {
    return;
  }
  markSaved(savedPizza);
  if (!isEditing.value) {
    skipLeaveGuard.value = true;
    await router.replace({ name: ROUTES.ADMIN_PIZZAS_EDIT.NAME, params: { id: savedPizza.id } });
    skipLeaveGuard.value = false;
  }
}

async function saveAndLeave(): Promise<void> {
  const wasEditing = isEditing.value;
  const savedPizza = wasEditing && !isDirty.value ? null : await savePizza();
  const targetId = savedPizza?.id ?? pizzaId.value;
  if (imageFile.value && targetId) {
    try {
      await pizzasStore.uploadImage(targetId, imageFile.value);
    } catch (error) {
      await handleImageFailure(savedPizza, error);
      return;
    }
  }
  showSuccess(wasEditing ? t("admin.pizzaForm.updated") : t("admin.pizzaForm.added"));
  await leaveTo({ name: ROUTES.ADMIN_PIZZAS.NAME });
}

const { run: save, isRunning: isSaving } = useAction(saveAndLeave);

async function submit(): Promise<void> {
  if (isSaving() || !canSubmit.value || !(await validate())) {
    return;
  }
  try {
    await save();
  } catch (error) {
    applyServerError(error);
  }
}

async function cancel(): Promise<void> {
  await router.push({ name: ROUTES.ADMIN_PIZZAS.NAME });
}

function confirmDiscard(): Promise<boolean> {
  return new Promise((resolve) => {
    confirmDanger({
      title: t("admin.pizzaForm.discard.title"),
      message: t("admin.pizzaForm.discard.message"),
      confirmLabel: t("admin.pizzaForm.discard.confirm"),
      cancelLabel: t("admin.pizzaForm.discard.cancel"),
      onConfirm: () => {
        resolve(true);
      },
      onCancel: () => {
        resolve(false);
      },
    });
  });
}

onBeforeRouteLeave(() => {
  if (skipLeaveGuard.value || !hasUnsavedChanges.value) {
    return true;
  }
  return confirmDiscard();
});
</script>

<template>
  <section class="flex flex-col gap-6">
    <BaseBackLink
      :to="{ name: ROUTES.ADMIN_PIZZAS.NAME }"
      :label="t('admin.pizzaForm.backToList')"
    />

    <div v-if="isLoadingPizza" class="grid gap-6 lg:grid-cols-[3fr_2fr]" data-test="form-skeleton">
      <Skeleton height="24rem" border-radius="1rem" />
      <Skeleton height="18rem" border-radius="1rem" />
    </div>

    <BaseEmptyState
      v-else-if="isPizzaMissing"
      icon="pi pi-exclamation-circle"
      :title="t('admin.pizzaForm.notFoundTitle')"
      :description="t('admin.pizzaForm.notFoundDescription')"
    />

    <form v-else class="flex flex-col gap-6" novalidate @submit.prevent="submit">
      <AdminPageHeader :title="title" :subtitle="subtitle" />

      <BaseFormAlert v-if="formError" :message="formError" />

      <div class="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div class="flex flex-col gap-6">
          <PizzaBasicInfoCard
            v-model:name="form.name"
            v-model:description="form.description"
            v-model:price="form.price"
            :errors="errors"
            :disabled="isSaving()"
            @blur="touch"
          />
          <PizzaIngredientsCard
            v-model:selected-ids="ingredientIds"
            v-model:new-ingredient-name="newIngredientName"
            :ingredients="ingredients"
            :loading="isLoadingIngredients"
            :adding="isCreatingIngredient()"
            :add-error="ingredientError"
            :disabled="isSaving()"
            @add="addIngredient"
          />
        </div>
        <PizzaImageCard
          v-model:file="imageFile"
          :current-image-url="currentImageUrl"
          :disabled="isSaving()"
        />
      </div>

      <div class="flex justify-end gap-3 border-t border-border pt-6">
        <BaseButton
          variant="secondary"
          :label="t('common.cancel')"
          :disabled="isSaving()"
          @click="cancel"
        />
        <BaseButton
          type="submit"
          :label="submitLabel"
          :loading="isSaving()"
          :disabled="!canSubmit"
          data-test="submit-pizza"
        />
      </div>
    </form>
  </section>
</template>
