"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const afterHydration = () => true;
const serverSnapshot = () => false;

// Keep private inputs disabled until React has installed their submit handlers.
export function useAuthorityFormReady() {
  return useSyncExternalStore(subscribe, afterHydration, serverSnapshot);
}
