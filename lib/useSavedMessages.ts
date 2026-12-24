"use client";

import { useMemo, useSyncExternalStore } from "react";
import { getSavedMessagesSnapshot, parseSavedMessages, subscribeToSavedMessages } from "@/lib/localStorage";
import { type SavedMessage } from "@/lib/types";

function getServerSnapshot(): null {
  return null;
}

/** Returns null until local storage can be read, which is during server rendering and hydration. */
export function useSavedMessages(): SavedMessage[] | null {
  const snapshot = useSyncExternalStore<string | null>(subscribeToSavedMessages, getSavedMessagesSnapshot, getServerSnapshot);
  return useMemo(() => (snapshot === null ? null : parseSavedMessages(snapshot)), [snapshot]);
}
