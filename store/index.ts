import { configureStore } from "@reduxjs/toolkit";
import sidebarReducer, { initialSidebarState } from "./slices/sidebar-slice";

export function createAppStore(sidebarCollapsed: boolean) {
  return configureStore({
    reducer: {
      sidebar: sidebarReducer,
    },
    preloadedState: {
      sidebar: { ...initialSidebarState, isCollapsed: sidebarCollapsed },
    },
  });
}

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
