"use client";
import Link from "next/link";
import {useActionState,useState} from "react";
import {requestPasswordResetAction,signInAction,signUpAction,updatePasswordAction,type AuthActionState} from "./actions";
type Mode="sign-in"|"sign-up"|"forgot"|"update-password";
type Portal="organizer"|"client"|"admin";
const actions:Record<Mode,(state:AuthActionState,formData:FormData)=>Promise<AuthActionState>>={"sign-in":signInAction,"sign-up":signUpAction,forgot:requestPasswordResetAction,"update-password":updatePasswordAction};
export function AuthForm({mode,portal="organizer",nextPath=""}:{mode:Mode;portal?:Portal;nextPath?:string}){
 const [state,formAction,pending]=useActionState(actions[mode],{}),[legalChecked,setLegalChecked]=useState(false),[legalReady,setLegalReady]=useState(false),isSignUp=mode==="sign-up",isSignIn=mode==="sign-in",isForgot=mode==="forgot";
 return <>
  {isSignIn&&!legalReady?<div className="auth-legal-overlay">
   <section className="auth-legal-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-legal-title">
    <div className="auth-legal-mark">✧</div>
    <div className="dash-eyebrow">BEFORE YOU SIGN IN</div>
    <h2 id="auth-legal-title">A little clarity<br/><em>before we begin.</em></h2>
    <p>Please review the current Evendia documents. They explain how account, workspace, event, guest, and invitation information is handled, and the rules for using the service.</p>
    <div className="auth-legal-links">
     <Link href="/privacy" target="_blank" rel="noreferrer">Read the Privacy Notice ↗</Link>
     <Link href="/terms" target="_blank" rel="noreferrer">Read the Terms of Service ↗</Link>
    </div>
    <label className="auth-legal-check">
     <input type="checkbox" checked={legalChecked} onChange={event=>setLegalChecked(event.target.checked)}/>
     <span>I have read the Privacy Notice and agree to the Terms of Service, version 2026-12-20-v1.</span>
    </label>
    <button className="dash-button auth-legal-continue" type="button" disabled={!legalChecked} onClick={()=>setLegalReady(true)}>Continue to sign in →</button>
    <p className="auth-legal-footnote">After a successful sign-in, Evendia records the accepted document versions and the date of your first acknowledgement for this portal. The Privacy Notice is an information notice, not blanket consent for every processing activity.</p>
    <Link className="auth-legal-back" href="/access">Back to portal selection</Link>
   </section>
  </div>:null}
  {(!isSignIn||legalReady)?<form className="auth-form" action={formAction}>
   {isSignIn?<><input type="hidden" name="portal" value={portal}/><input type="hidden" name="legalAccepted" value="yes"/>{nextPath?<input type="hidden" name="nextPath" value={nextPath}/>:null}</>:null}
   {isSignUp?<><label htmlFor="displayName">Your name</label><input id="displayName" name="displayName" autoComplete="name" minLength={2} maxLength={80} required/></>:null}
   {!isForgot&&mode!=="update-password"?<><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" maxLength={254} required/></>:null}
   {isSignIn||isSignUp||mode==="update-password"?<><label htmlFor="password">{mode==="update-password"?"New password":"Password"}</label><input id="password" name="password" type="password" autoComplete={isSignIn?"current-password":"new-password"} minLength={mode==="sign-in"?1:10} required/></>:null}
   {isSignUp||mode==="update-password"?<><label htmlFor="confirmPassword">Confirm password</label><input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} required/></>:null}
   {state.error?<p className="auth-feedback auth-feedback-error" role="alert">{state.error}</p>:null}
   {state.message?<p className="auth-feedback auth-feedback-success" role="status">{state.message}</p>:null}
   <button className="dash-button auth-submit" type="submit" disabled={pending}>{pending?"Please wait…":isSignIn?"Sign in →":isSignUp?"Create account →":isForgot?"Send reset link →":"Update password →"}</button>
   {isSignIn&&portal==="organizer"?<div className="auth-form-links"><Link href="/auth/forgot-password">Forgot your password?</Link></div>:null}
   {isSignIn?<div className="auth-legal-inline">By signing in, you acknowledge the <Link href="/privacy">Privacy Notice</Link> and agree to the <Link href="/terms">Terms of Service</Link>.</div>:null}
  </form>:null}
 </>;
}
