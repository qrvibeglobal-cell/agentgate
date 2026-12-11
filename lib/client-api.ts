
import { getSupabase } from "./supabase";

export async function accountRequest(body?: Record<string, unknown>) {
  const supabase = getSupabase();

  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session) {
    throw new Error("Please sign in first.");
  }

  const response = await fetch("/api/account", {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${data.session.access_token}`
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error || "Request failed.");
  }

  return result;
}
