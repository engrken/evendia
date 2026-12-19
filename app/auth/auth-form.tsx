"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  requestPasswordResetAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
  type AuthActionState,
} from "./actions";

type Mode = "sign-in" | "sign-up" | "forgot" | "update-password";
const actions: Record<Mode, (state: AuthActionState, formData: FormData) => Promise<AuthActionState>> = {
  "sign-in": signInAction,
  "sign-up": signUpAction,
  forgot: requestPasswordResetAction,
  "update-password": updatePasswordAction,
};

export function AuthForm({ mode }: { mode: Mode }) {
  const [state, formAction, pending] = useActionState(actions[mode], {});
  const isSignUp = mode === "sign-up";
  const isSignIn = mode === "sign-in";
  const isForgot = mode === "forgot";
  return <form className="auth-form" action={formAction}>
    {isSignUp ? <><label htmlFor="displayName">Your name</label><input id="displayName" name="displayName" autoComplete="name" minLength={2} maxLength={80} required/></> : null}
    {!isForgot && mode !== "update-password" ? <><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" maxLength={254} required/></> : null}
    {isSignIn || isSignUp || mode === "update-password" ? <><label htmlFor="password">{mode === "update-password" ? "New password" : "Password"}</label><input id="password" name="password" type="password" autoComplete={isSignIn ? "current-password" : "new-password"} minLength={mode === "sign-in" ? 1 : 10} required/></> : null}
    {isSignUp || mode === "update-password" ? <><label htmlFor="confirmPassword">Confirm password</label><input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} required/></> : null}
    {state.error ? <p className="auth-feedback auth-feedback-error" role="alert">{state.error}</p> : null}
    {state.message ? <p className="auth-feedback auth-feedback-success" role="status">{state.message}</p> : null}
    <button className="dash-button auth-submit" type="submit" disabled={pending}>{pending ? "Please wait…" : isSignIn ? "Sign in →" : isSignUp ? "Create account →" : isForgot ? "Send reset link →" : "Update password →"}</button>
    {isSignIn ? <div className="auth-form-links"><Link href="/auth/forgot-password">Forgot your password?</Link></div> : null}
  </form>;
}
