
import {
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
} from "../supabase-config.js";

export async function loginAdmin(email, password) {
  const response = await fetch(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    }
  );

  if (!response.ok) {
    throw new Error("Invalid login or authentication error.");
  }

  const session = await response.json();

  const adminResponse = await fetch(
    `${SUPABASE_URL}/rest/v1/mm_admins?select=user_id`,
    {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${session.access_token}`
      }
    }
  );

  if (!adminResponse.ok) {
    throw new Error("Admin verification failed.");
  }

  const admins = await adminResponse.json();

  if (!admins.some(a => a.user_id === session.user.id)) {
    throw new Error("Admin access denied.");
  }

  return session;
}

export async function logoutAdmin(session) {
  const response = await fetch(
    `${SUPABASE_URL}/auth/v1/logout`,
    {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${session.access_token}`
      }
    }
  );

  if (!response.ok) {
    throw new Error("Logout failed.");
  }
}
