"use client";

import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { store, persistor } from "@/slices/store";

// Store-only provider: renders children immediately, with no
// rehydration gate. Used at the root so public routes (the (auth)
// group) server-render their real markup and first paint never
// waits on localStorage. Rehydration still runs in the background
// (persistStore starts with the store) and slices update in place.
export function StoreProvider({ children }: { children: React.ReactNode }) {
  return <Provider store={store}>{children}</Provider>;
}

// Gated provider for the authenticated (with-layout) shell: the
// shell reads persisted layout settings, so it keeps waiting for
// rehydration exactly as before.
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        {children}
      </PersistGate>
    </Provider>
  );
}
