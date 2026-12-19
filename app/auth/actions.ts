"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AuthActionState = { error?: string; message?: string };
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://evendia.vercel.app";

function readEmail(formData: FormData) {
  return String(formData.get("email") ?? "").trim().toLowerCase();
}

export async function signInAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = readEmail(formData);
  const password = String(formData.get("password") ?? "");
  if (!email || !email.includes("@") || !password) return { error: "Enter a valid email address and password." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "We couldn't sign you in with those details. Check your email and password, then try again." };
  redirect("/dashboard");
}

export async function signUpAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  if (process.env.EVENDIA_AUTH_SIGNUP_ENABLED !== "true") return { error: "Registration is temporarily closed while verified email delivery is being configured." };
  const displayName = String(formData.get("displayName") ?? "").trim();
  const email = readEmail(formData);
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  if (displayName.length < 2 || displayName.length > 80) return { error: "Enter a name between 2 and 80 characters." };
  if (!email || !email.includes("@")) return { error: "Enter a valid email address." };
  if (password.length < 10) return { error: "Use a password with at least 10 characters." };
  if (password !== confirmPassword) return { error: "The passwords do not match." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { display_name: displayName }, emailRedirectTo: SITE_URL + "/auth/callback" },
  });
  if (error) return { error: "We couldn't complete registration. Check the information and try again." };
  if (data.session) redirect("/dashboard");
  return { message: "Your account request was received. Check your inbox for the verification email before signing in." };
}

export async function requestPasswordResetAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = readEmail(formData);
  if (!email || !email.includes("@")) return { error: "Enter a valid email address." };
  const supabase = await createClient();
  const callback = new URL("/auth/callback", SITE_URL);
  callback.searchParams.set("next", "/auth/update-password");
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback.toString() });
  if (error) return { error: "We couldn't send a reset request right now. Please try again later." };
  return { message: "If an account matches that address, a password reset email will be sent." };
}

export async function updatePasswordAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  if (password.length < 10) return { error: "Use a password with at least 10 characters." };
  if (password !== confirmPassword) return { error: "The passwords do not match." };
  const supabase = await createClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !data?.claims?.sub) return { error: "Your password reset session is no longer valid. Request a new reset link." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "We couldn't update your password. Request a new reset link and try again." };
  redirect("/dashboard");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/auth/sign-in");
}
