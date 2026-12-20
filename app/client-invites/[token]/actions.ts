"use server";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {revalidatePath} from "next/cache";
export async function acceptClientInviteAction(token:string){
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))redirect("/client-invites/invalid");
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub){
  const next="/client-invites/"+token;
  redirect("/client/sign-in?next="+encodeURIComponent(next));
 }
 const {error}=await supabase.rpc("claim_event_client_invite",{p_token:token});
 if(error){
  const status=/verified email address|verify your email/i.test(error.message)?"email":"invalid";
  redirect("/client-invites/"+token+"?status="+status);
 }
 revalidatePath("/client");
 redirect("/client");
}
