"use server";

import { revalidatePath } from "next/cache";
import { PROSPECT_STATUSES, type ProspectStatus } from "@/lib/domain/services";
import { getStore } from "@/lib/store";

/** Peter updates a prospect after messaging them. The dashboard (and this action) sit behind the password. */
export async function updateProspectStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as ProspectStatus;
  if (!/^p\d{2,4}$/.test(id) || !PROSPECT_STATUSES.includes(status)) return;
  await getStore().setProspectStatus(id, status);
  revalidatePath("/");
}
