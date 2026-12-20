"use client";
import Link from "next/link";
import {useActionState} from "react";
import {requestPasswordResetAction,signInAction,signUpAction,updatePasswordAction,type AuthActionState} from "./actions";
type Mode="sign-in"|"sign-up"|"forgot"|"update-password";
type Portal="organizer"|"client"|"admin";
const actions:Record<Mode,(state:AuthActionState,formData:FormData)=>Promise<AuthActionState>>={"sign-in":signInAction,"sign-up":signUpAction,forgot:requestPasswordResetAction,"update-password":updatePasswordAction};
export function AuthForm({mode,portal="organizer",nextPath=""}:{mode:Mode;portal?:Portal;nextPath?:string}){
 const [state,formAction,pending]=useActionState(actions[mode],{}),isSignUp=mode==="sign-up",isSignIn=mode==="sign-in",isForgot=mode==="forgot";
 return <form className="auth-form" action={formAction}>
  {isSignIn?<><input type="hidden" name="portal" value={portal}/>{portal==="client"&&nextPath?<input type="hidden" name="nextPath" value={nextPath}/>:null}</>:null}
  {isSignUp?<><label htmlFor="displayName">Your name</label><input id="displayName" name="displayName" autoComplete="name" minLength={2} maxLength={80} required/></>:null}
  {!isForgot&&mode!=="update-password"?<><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" maxLength={254} required/></>:null}
  {isSignIn||isSignUp||mode==="update-password"?<><label htmlFor="password">{mode==="update-password"?"New password":"Password"}</label><input id="password" name="password" type="password" autoComplete={isSignIn?"current-password":"new-password"} minLength={mode==="sign-in"?1:10} required/></>:null}
  {isSignUp||mode==="update-password"?<><label htmlFor="confirmPassword">Confirm password</label><input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} required/></>:null}
  {state.error?<p className="auth-feedback auth-feedback-error" role="alert">{state.error}</p>:null}
  {state.message?<p className="auth-feedback auth-feedback-success" role="status">{state.message}</p>:null}
  <button className="dash-button auth-submit" type="submit" disabled={pending}>{pending?"Please wait…":isSignIn?"Sign in →":isSignUp?"Create account →":isForgot?"Send reset link →":"Update password →"}</button>
  {isSignIn&&portal==="organizer"?<div className="auth-form-links"><Link href="/auth/forgot-password">Forgot your password?</Link></div>:null}
 </form>;
}
