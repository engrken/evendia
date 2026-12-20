"use server";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
export type PublicReportAdminState={error?:string;message?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function requireAal2Admin(){
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub)return null;
 const {data:isAdmin,error}=await supabase.rpc("is_platform_admin");
 if(error||isAdmin!==true)return null;
 return supabase;
}
export async function updatePublicEventSafetyReportAction(reportId:string,_previous:PublicReportAdminState,formData:FormData):Promise<PublicReportAdminState>{
 if(!uuid.test(reportId))return {error:"Choose a valid public report."};
 const status=String(formData.get("status")??""),priority=String(formData.get("priority")??""),note=String(formData.get("note")??"").trim();
 if(!["new","reviewing","resolved","dismissed"].includes(status))return {error:"Choose a valid report status."};
 if(!["normal","high","urgent"].includes(priority))return {error:"Choose a valid priority."};
 if(note.length<5||note.length>1500)return {error:"Record a review note between 5 and 1,500 characters."};
 const supabase=await requireAal2Admin();
 if(!supabase)return {error:"Platform administrator AAL2 verification is required."};
 const {error}=await supabase.rpc("update_platform_public_event_safety_report",{
  p_report_id:reportId,p_status:status,p_priority:priority,p_note:note
 });
 if(error)return {error:"The report could not be updated. Refresh and try again."};
 revalidatePath("/admin/reports/public");
 revalidatePath("/admin/reports/public/"+reportId);
 return {message:"Public visitor report review updated and audited."};
}
