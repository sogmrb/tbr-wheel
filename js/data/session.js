import { SUPABASE_KEY, SUPABASE_URL } from "../config.js";

export const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true },
});

const homeUrl = () => location.origin + location.pathname;

/** Returns the signed-in user, if any, and the error the sign-in provider sent back, if any. */
export async function restoreSession() {
  const error = new URLSearchParams(location.search).get("error");
  const { data } = await supabase.auth.getSession().catch(() => ({ data: {} }));
  if (location.search) history.replaceState(null, "", location.pathname);
  return { user: data.session?.user ?? null, error };
}

/** Leaves for the provider's own sign-in page, which comes back here. */
export async function signInWith(provider) {
  const queryParams = provider === "google" ? { prompt: "select_account" } : undefined;
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: homeUrl(), queryParams },
  });
  if (error) throw error;
}

export async function signOut() {
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
}

export function onSignedOut(callback) {
  supabase.auth.onAuthStateChange((event) => event === "SIGNED_OUT" && callback());
}
