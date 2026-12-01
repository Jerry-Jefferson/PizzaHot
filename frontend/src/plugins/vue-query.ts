import { QueryClient, type VueQueryPluginOptions } from "@tanstack/vue-query";

import { registerStoreReset } from "@/stores/reset-stores";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export const vueQueryOptions: VueQueryPluginOptions = { queryClient };

registerStoreReset("vue-query", () => {
  queryClient.clear();
});
