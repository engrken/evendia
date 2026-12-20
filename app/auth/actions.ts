"use server";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export type AuthActionState={error?:string;message?:string};
type Portal="organizer"|"client"|"admin";
const SITE_URL=process.env.NEXT_PUBLIC_SITE_URL??"https://evendia.vercel.app";
const TERMS_VERSION="2026-12-20-v1";
const PRIVACY_VERSION="2026-12-20-v1";
function readEmail(formData:FormData){return String(formData.get("email")??"").trim().toLowerCase();}
function safeClientInvitePath(value:string){return /^\/client-invites\/[A-Za-z0-9_-]{43}$/.test(value);}
function safeOrganizerNextPath(value:string){return /^\/workspace-invites\/[A-Za-z0-9_-]{43}$/.test(value);}
export async function signInAction(_previous:AuthActionState,formData:FormData):Promise<AuthActionState>{
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")return {error:"Sign-in is temporarily disabled while the public Evendia system preview is open."};
 const email=readEmail(formData),password=String(formData.get("password")??""),portalValue=String(formData.get("portal")??"organizer");
 if(String(formData.get("legalAccepted")??"")!=="yes")return {error:"Review the Privacy Notice and accept the Terms of Service before signing in."};
 if(!email||!email.includes("@")||!password)return {error:"Enter a valid email address and password."};
 if(!["organizer","client","admin"].includes(portalValue))return {error:"Choose a valid Evendia portal."};
 const portal=portalValue as Portal,supabase=await createClient();
 const {data,error}=await supabase.auth.signInWithPassword({email,password});
 if(error||!data.user?.id)return {error:"We couldn't sign you in with those details. Check your email and password, then try again."};
 const {error:acceptanceError}=await supabase.rpc("record_user_legal_acceptance",{
  p_terms_version:TERMS_VERSION,p_privacy_version:PRIVACY_VERSION,p_portal:portal
 });
 if(acceptanceError){
  await supabase.auth.signOut();
  return {error:"We couldn't record your acknowledgement. Please try again; your account has not been kept signed in."};
 }
 if(portal==="organizer"){
  const nextPath=String(formData.get("nextPath")??"");
  if(safeOrganizerNextPath(nextPath))redirect(nextPath);
 }
 if(portal==="client"){
  const nextPath=String(formData.get("nextPath")??"");
  if(safeClientInvitePath(nextPath))redirect(nextPath);
  const {data:memberships,error:membershipError}=await supabase.from("event_client_members").select("event_id").eq("user_id",data.user.id).eq("status","active").limit(1);
  if(membershipError||!memberships?.length){await supabase.auth.signOut();return {error:"This account does not have an active client invitation for Evendia."};}
  redirect("/client");
 }
 if(portal==="admin"){
  const {data:hasGrant,error:grantError}=await supabase.rpc("has_platform_admin_grant");
  if(grantError||hasGrant!==true){await supabase.auth.signOut();return {error:"This account is not assigned to the Evendia platform administration team."};}
  const {data:isAdmin,error:adminError}=await supabase.rpc("is_platform_admin");
  if(adminError){await supabase.auth.signOut();return {error:"We couldn't verify platform administrator access. Please sign in again."};}
  if(isAdmin!==true)redirect("/admin/mfa");
  redirect("/admin");
 }
 redirect("/dashboard");
}
export async function signUpAction(_previous:AuthActionState,formData:FormData):Promise<AuthActionState>{
 if(process.env.EVENDIA_AUTH_SIGNUP_ENABLED!=="true")return {error:"Registration is temporarily closed while verified email delivery is being configured."};
 const displayName=String(formData.get("displayName")??"").trim(),email=readEmail(formData),password=String(formData.get("password")??""),confirmPassword=String(formData.get("confirmPassword")??"");
 if(displayName.length<2||displayName.length>80)return {error:"Enter a name between 2 and 80 characters."};
 if(!email||!email.includes("@"))return {error:"Enter a valid email address."};
 if(password.length<10)return {error:"Use a password with at least 10 characters."};
 if(password!==confirmPassword)return {error:"The passwords do not match."};
 const supabase=await createClient();
 const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name:displayName},emailRedirectTo:SITE_URL+"/auth/callback"}});
 if(error)return {error:"We couldn't complete registration. Check the information and try again."};
 if(data.session)redirect("/dashboard");
 return {message:"Your account request was received. Check your inbox for the verification email before signing in."};
}
export async function requestPasswordResetAction(_previous:AuthActionState,formData:FormData):Promise<AuthActionState>{
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")return {message:"Account recovery is unavailable while the public Evendia system preview is open."};
 if(process.env.EVENDIA_AUTH_EMAIL_DELIVERY_ENABLED!=="true")return {message:"Email-based account recovery is temporarily unavailable. Contact the platform operator through the published support channel once onboarding is open."};
 const email=readEmail(formData);if(!email||!email.includes("@"))return {error:"Enter a valid email address."};
 const supabase=await createClient(),callback=new URL("/auth/callback",SITE_URL);callback.searchParams.set("next","/auth/update-password");
 const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:callback.toString()});
 if(error)return {error:"We couldn't send a reset request right now. Please try again later."};
 return {message:"If an account matches that address, a password reset email will be sent."};
}
export async function updatePasswordAction(_previous:AuthActionState,formData:FormData):Promise<AuthActionState>{
 if(process.env.EVENDIA_AUTH_LOGIN_ENABLED!=="true")return {error:"Password updates are unavailable while the public Evendia system preview is open."};
 const password=String(formData.get("password")??""),confirmPassword=String(formData.get("confirmPassword")??"");
 if(password.length<10)return {error:"Use a password with at least 10 characters."};
 if(password!==confirmPassword)return {error:"The passwords do not match."};
 const supabase=await createClient(),{data,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!data?.claims?.sub)return {error:"Your password reset session is no longer valid. Request a new reset link."};
 const {error}=await supabase.auth.updateUser({password});
 if(error)return {error:"We couldn't update your password. Request a new reset link and try again."};
 redirect("/dashboard");
}
export async function signOutAction(){const supabase=await createClient();await supabase.auth.signOut();redirect("/explore");}
export async function signOutClientAction(){const supabase=await createClient();await supabase.auth.signOut();redirect("/explore?view=client");}
export async function signOutAdminAction(){const supabase=await createClient();await supabase.auth.signOut();redirect("/explore?view=admin");}
