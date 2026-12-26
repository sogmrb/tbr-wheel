import { SUPABASE_KEY, SUPABASE_URL } from "../config.js";

export const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true },
});

const LAST_USER_KEY = "tbr-user";
const homeUrl = () => location.origin + location.pathname;

/** Who used this browser last, so the app can open before the server has answered. */
export function lastUser() {
  try {
    return JSON.parse(localStorage.getItem(LAST_USER_KEY));
  } catch {
    return null;
  }
}

function rememberUser(user) {
  try {
    if (user) localStorage.setItem(LAST_USER_KEY, JSON.stringify({ id: user.id, email: user.email }));
    else localStorage.removeItem(LAST_USER_KEY);
  } catch {}
}

/**
 * Returns the signed-in user, if any, and the error the sign-in provider sent back, if any.
 * `unreachable` means the server couldn't be asked, so nobody was signed out.
 */
export async function restoreSession() {
  const providerError = new URLSearchParams(location.search).get("error");
  const { data, error } = await supabase.auth.getSession().catch((error) => ({ data: {}, error }));
  if (location.search) history.replaceState(null, "", location.pathname);

  const user = data.session?.user ?? null;
  const unreachable = !user && error?.name === "AuthRetryableFetchError";
  if (!unreachable) rememberUser(user);
  return { user, error: providerError, unreachable };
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

/** Deletes the account and everything saved in it, then forgets the session here. */
export async function deleteAccount() {
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw error;
  await signOut();
}

export async function signOut() {
  rememberUser(null);
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
}

export function onSignedOut(callback) {
  supabase.auth.onAuthStateChange((event) => event === "SIGNED_OUT" && callback());
}
