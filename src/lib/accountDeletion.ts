import { supabase } from "./supabase";

export const accountDeletionEnabled = import.meta.env.VITE_ACCOUNT_DELETION_ENABLED === "true";

type DeletionStatus = "none" | "pending" | "completed";

async function deletionRequest(userId: string, body: { action: "status" } | { action: "delete"; password: string }): Promise<DeletionStatus> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session || data.session.user.id !== userId) {
    throw new Error("Your account session changed. Sign in again.");
  }
  const functionName = import.meta.env.VITE_ACCOUNT_DELETION_FUNCTION || "account-deletion";
  if (!/^[a-zA-Z0-9_-]+$/.test(functionName)) {
    throw new Error("Account deletion is not configured correctly.");
  }
  const endpoint = new URL(`/functions/v1/${functionName}`, import.meta.env.VITE_SUPABASE_URL);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${data.session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error("The deletion service returned an invalid response. Retry or contact support.");
  }
  if (!response.ok) {
    if (typeof result === "object" && result !== null && "error" in result && typeof result.error === "string") {
      throw new Error(result.error);
    }
    throw new Error("The deletion service could not complete the request. Retry or contact support.");
  }
  if (typeof result !== "object" || result === null || !("status" in result) ||
    (result.status !== "none" && result.status !== "pending" && result.status !== "completed")) {
    throw new Error("The deletion service returned an invalid status. Retry or contact support.");
  }
  if (body.action === "delete" && result.status !== "completed") {
    throw new Error("Account deletion has not completed. Retry or contact support.");
  }
  return result.status;
}

export function getAccountDeletionStatus(userId: string) {
  return deletionRequest(userId, { action: "status" });
}

export async function deleteAccount(userId: string, password: string) {
  await deletionRequest(userId, { action: "delete", password });
}
