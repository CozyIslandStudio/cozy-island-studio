import { createClient } from "npm:@supabase/supabase-js@2";

type StoredObject = { object_id: string; bucket: string; path: string; owner: string | null };
type DeletionStatus = "pending" | "completed" | null;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

class DeletionError extends Error {}

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

function equalBytes(a: ArrayBuffer, b: ArrayBuffer) {
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });
  if (request.method !== "POST") return reply(405, { error: "Method not allowed." });

  let releaseLease: (() => Promise<void>) | null = null;
  try {
    const url = requiredEnv("SUPABASE_URL");
    const anonKey = requiredEnv("SUPABASE_ANON_KEY");
    const serviceKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) throw new DeletionError("Sign in again before deleting your account.");
    const token = authorization.slice(7);
    const authOptions = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
    const verifier = createClient(url, anonKey, { auth: authOptions });
    const { data: claimsData, error: claimsError } = await verifier.auth.getClaims(token);
    const claims = claimsData?.claims;
    if (claimsError || !claims || claims.role !== "authenticated" || typeof claims.sub !== "string") {
      throw new DeletionError("Your account session could not be verified. Sign in again.");
    }

    const userId = claims.sub;
    const scoped = createClient(url, anonKey, {
      auth: authOptions,
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const admin = createClient(url, serviceKey, { auth: authOptions });
    const { data: statusData, error: statusError } = await scoped.rpc("cozy_deletion_status");
    if (statusError) throw new DeletionError("Deletion service is not ready. Contact support.");
    const status: DeletionStatus = statusData;
    if (status === "completed") return reply(200, { status: "completed" });

    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || !("action" in body)) {
      return reply(400, { error: "Invalid request." });
    }
    if (body.action === "status") return reply(200, { status: status ?? "none" });
    if (body.action !== "delete" || !("password" in body) ||
      typeof body.password !== "string" || body.password.length < 1 || body.password.length > 1024) {
      return reply(400, { error: "Enter your current password to delete your account." });
    }

    const { data: current, error: currentError } = await verifier.auth.getUser(token);
    if (currentError || !current.user) {
      const { error: lookupError } = await admin.auth.admin.getUserById(userId);
      if (status !== "pending" || lookupError?.status !== 404) {
        throw new DeletionError("Your account session could not be verified. Sign in again.");
      }
    } else {
      if (current.user.id !== userId || !current.user.email) {
        throw new DeletionError("Your account could not be verified.");
      }
      const { data: verified, error: passwordError } = await verifier.auth.signInWithPassword({
        email: current.user.email,
        password: body.password,
      });
      if (passwordError || verified.user?.id !== userId) {
        throw new DeletionError("The password could not be verified.");
      }
    }

    const leaseId = crypto.randomUUID();
    const args = { p_user_id: userId, p_lease_id: leaseId };
    const { data: acquired, error: leaseError } = await admin.rpc("cozy_begin_deletion", args);
    if (leaseError || !acquired) {
      throw new DeletionError("Deletion is already running or cannot start. Wait up to 15 minutes and retry.");
    }
    releaseLease = async () => {
      const { error } = await admin.rpc("cozy_finish_deletion", { ...args, p_completed: false });
      if (error) console.error("Could not release the account deletion lease.");
    };

    const started = Date.now();
    let previousObjects = "";
    while (true) {
      if (Date.now() - started > 90_000) {
        throw new DeletionError("Deletion needs more time. Retry to continue.");
      }
      const { data, error } = await admin.rpc("cozy_deletion_objects", args);
      if (error || !Array.isArray(data)) {
        throw new DeletionError("Account images could not be checked. Contact support if retrying fails.");
      }
      const objects: StoredObject[] = data;
      if (objects.length === 0) break;
      const objectIds = objects.map((object) => object.object_id).join(",");
      if (objectIds === previousObjects) throw new DeletionError("Account images could not be removed. Retry.");
      previousObjects = objectIds;

      for (const object of objects) {
        if (object.bucket === "feedback-images") {
          if (object.owner !== userId || !/^[a-zA-Z0-9._-]+$/.test(object.path)) {
            throw new DeletionError("A feedback image needs manual assistance before deletion. Contact support.");
          }
          const bucket = admin.storage.from("feedback-images");
          const destination = `retained/${object.object_id}`;
          const { error: copyError } = await bucket.copy(object.path, destination);
          if (copyError) {
            const [source, retained] = await Promise.all([
              bucket.download(object.path),
              bucket.download(destination),
            ]);
            if (source.error || retained.error || !source.data || !retained.data ||
              source.data.size !== retained.data.size ||
              source.data.type !== retained.data.type ||
              !equalBytes(
                await crypto.subtle.digest("SHA-256", await source.data.arrayBuffer()),
                await crypto.subtle.digest("SHA-256", await retained.data.arrayBuffer()),
              )) {
              throw new DeletionError("A feedback image could not be safely retained. Retry or contact support.");
            }
          }
          const { error: retainError } = await admin.rpc("cozy_retain_feedback_image", {
            ...args, p_object_id: object.object_id,
          });
          if (retainError) throw new DeletionError("A feedback image could not be safely retained. Retry or contact support.");
        } else if (object.bucket !== "cozy-studio-user-images") {
          throw new DeletionError("Account storage needs manual assistance before deletion. Contact support.");
        }
        const { error: removeError } = await admin.storage.from(object.bucket).remove([object.path]);
        if (removeError) throw new DeletionError("Account images could not be removed. Retry.");
      }
    }

    const { error: deletionError } = await admin.auth.admin.deleteUser(userId);
    if (deletionError) {
      const { error: lookupError } = await admin.auth.admin.getUserById(userId);
      if (lookupError?.status !== 404) throw new DeletionError("The account could not be removed. Retry.");
    }
    const { error: finishError } = await admin.rpc("cozy_finish_deletion", { ...args, p_completed: true });
    if (finishError) throw new DeletionError("Deletion could not be confirmed. Retry or contact support.");
    releaseLease = null;
    return reply(200, { status: "completed" });
  } catch (error) {
    if (releaseLease) await releaseLease();
    if (error instanceof DeletionError) return reply(409, { error: error.message });
    console.error("Account deletion request failed.");
    return reply(500, { error: "Deletion could not be completed. Retry or contact support." });
  }
});
