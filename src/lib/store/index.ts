import { config } from "../config";
import { MemoryStore } from "./memory";
import type { Store } from "./store";
import { SupabaseStore } from "./supabase";

let store: Store | undefined;

/** Supabase when its keys are set; otherwise an in-memory demo store (data is lost on restart). */
export function getStore(): Store {
  if (!store) {
    store = config.supabaseUrl && config.supabaseServiceRoleKey
      ? new SupabaseStore(config.supabaseUrl, config.supabaseServiceRoleKey)
      : new MemoryStore();
  }
  return store;
}

export type { Store } from "./store";
