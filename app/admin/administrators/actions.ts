"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export type PlatformAdminActionState={error?:string;message?:string};
async function authorizedAdmin(){
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)redirect("/admin/sign-in");
 const {data,error}=await supabase.rpc("is_platform_admin");
 if(error||data!==true)redirect("/admin/mfa");
 return supabase;
}
export async function grantPlatformAdminAction(_previous:PlatformAdminActionState,formData:FormData):Promise<PlatformAdminActionState>{
 const email=String(formData.get("email")??"").trim().toLowerCase();
 const reason=String(formData.get("reason")??"").trim();
 if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return {error:"Enter a valid account email address."};
 if(reason.length<5||reason.length>500)return {error:"Provide a reason between 5 and 500 characters."};
 const supabase=await authorizedAdmin();
 const {data,error}=await supabase.rpc("grant_platform_admin",{p_email:email,p_reason:reason});
 if(error)return {error:error.code==="23505"?"That account is already a platform administrator.":error.code==="P0002"?"No existing account with that confirmed email address was found.":"We couldn't grant platform administrator access. Verify the account and try again."};
 const granted=data as {email?:unknown}|null;
 revalidatePath("/admin/administrators");
 return {message:"Platform administrator access granted to "+(typeof granted?.email==="string"?granted.email:email)+". The recipient must complete authenticator verification before entering the console."};
}
export async function revokePlatformAdminAction(userId:string,_previous:PlatformAdminActionState,formData:FormData):Promise<PlatformAdminActionState>{
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId))return {error:"Choose a valid administrator account."};
 const reason=String(formData.get("reason")??"").trim();
 if(reason.length<5||reason.length>500)return {error:"Provide a reason between 5 and 500 characters."};
 const supabase=await authorizedAdmin();
 const {error}=await supabase.rpc("revoke_platform_admin",{p_target_user_id:userId,p_reason:reason});
 if(error)return {error:error.code==="23514"?"The last platform administrator cannot be removed.":error.code==="42501"?"Another administrator must revoke your own access.":"We couldn't revoke this platform administrator. Refresh and try again."};
 revalidatePath("/admin/administrators");
 return {message:"Platform administrator access was revoked."};
}
