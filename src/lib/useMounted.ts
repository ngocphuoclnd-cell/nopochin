"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** true sau khi client đã hydrate — tránh lệch hydrate khi đọc localStorage */
export function useMounted() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
