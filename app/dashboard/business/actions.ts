"use server";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
import {getActiveWorkspaceId} from "@/lib/supabase/workspace-context";
export type BusinessActionState={error?:string;message?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function workspaceManager(workspaceId:string){
 if(!uuid.test(workspaceId))return null;
 const supabase=await createClient();
 const {data:claims,error}=await supabase.auth.getClaims(),userId=claims?.claims?.sub;
 if(error||!userId)return null;
 const activeWorkspaceId=await getActiveWorkspaceId(supabase,userId);
 if(activeWorkspaceId!==workspaceId)return null;
 const {data:member,error:memberError}=await supabase.from("workspace_members").select("role").eq("workspace_id",workspaceId).eq("user_id",userId).maybeSingle();
 if(memberError||!member||!["owner","admin"].includes(member.role))return null;
 return supabase;
}
export async function saveWorkspaceBusinessProfileAction(workspaceId:string,_previous:BusinessActionState,formData:FormData):Promise<BusinessActionState>{
 const fields={
  p_workspace_id:workspaceId,
  p_legal_name:String(formData.get("legalName")??"").trim(),
  p_display_name:String(formData.get("displayName")??"").trim(),
  p_entity_type:String(formData.get("entityType")??""),
  p_registration_authority:String(formData.get("authority")??""),
  p_registration_number:String(formData.get("registrationNumber")??"").trim(),
  p_business_address:String(formData.get("businessAddress")??"").trim(),
 };
 if(fields.p_legal_name.length<2||fields.p_legal_name.length>180||fields.p_display_name.length<2||fields.p_display_name.length>120||fields.p_registration_number.length<2||fields.p_registration_number.length>100||fields.p_business_address.length<5||fields.p_business_address.length>300)return {error:"Check the required business details and character limits."};
 if(!["sole_proprietorship","partnership","corporation","cooperative","other"].includes(fields.p_entity_type)||!["DTI","SEC","CDA","BIR","LGU","OTHER"].includes(fields.p_registration_authority))return {error:"Choose a valid business structure and registration authority."};
 const supabase=await workspaceManager(workspaceId);if(!supabase)return {error:"Only workspace owners and admins can update business verification."};
 const {error}=await supabase.rpc("save_workspace_business_profile",fields);
 if(error)return {error:error.code==="42501"?"Business details are locked at the current review stage.":"We couldn't save the business details. Check the fields and try again."};
 revalidatePath("/dashboard/business");
 return {message:"Business details saved."};
}
export async function addWorkspaceBusinessDocumentAction(workspaceId:string,objectPath:string,fileName:string,mimeType:string,fileSize:number,documentType:string):Promise<BusinessActionState>{
 if(!uuid.test(workspaceId)||!objectPath.startsWith(workspaceId+"/")||objectPath.includes("..")||fileName.length<1||fileName.length>180||!["application/pdf","image/jpeg","image/png"].includes(mimeType)||!Number.isInteger(fileSize)||fileSize<1||fileSize>10*1024*1024||!["business_registration","tax_registration","local_permit","supporting_document"].includes(documentType))return {error:"The selected file or document details are invalid."};
 const supabase=await workspaceManager(workspaceId);if(!supabase)return {error:"Only workspace owners and admins can upload business documents."};
 const {error}=await supabase.rpc("add_workspace_business_document",{p_workspace_id:workspaceId,p_object_path:objectPath,p_original_file_name:fileName,p_mime_type:mimeType,p_file_size:fileSize,p_document_type:documentType});
 if(error){await supabase.storage.from("evendia-business-verification").remove([objectPath]);return {error:error.message.includes("maximum of five")?"A maximum of five supporting documents is allowed.":"We couldn't attach that document. Try again or check the file limit."};}
 revalidatePath("/dashboard/business");
 return {message:"Document attached."};
}
export async function removeWorkspaceBusinessDocumentAction(workspaceId:string,documentId:string):Promise<BusinessActionState>{
 if(!uuid.test(documentId))return {error:"The selected document could not be found."};
 const supabase=await workspaceManager(workspaceId);if(!supabase)return {error:"Only workspace owners and admins can remove business documents."};
 const {data:verification,error:readError}=await supabase.rpc("get_workspace_business_verification",{p_workspace_id:workspaceId});
 if(readError||!verification||typeof verification!=="object")return {error:"Unable to load the document before removal."};
 const docs=(verification as {documents?:{id:string;object_path:string}[]}).documents??[];
 const document=docs.find(item=>item.id===documentId);
 if(!document)return {error:"This document could not be found in the workspace."};
 const {error:storageError}=await supabase.storage.from("evendia-business-verification").remove([document.object_path]);
 if(storageError)return {error:"The private file could not be deleted. Refresh and try again."};
 const {error}=await supabase.rpc("remove_workspace_business_document",{p_document_id:documentId});
 if(error)return {error:"The file was removed, but its document record could not be updated. Contact platform support."};
 revalidatePath("/dashboard/business");
 return {message:"Document removed."};
}
export async function submitWorkspaceBusinessVerificationAction(workspaceId:string,_previous:BusinessActionState,_formData:FormData):Promise<BusinessActionState>{
 const supabase=await workspaceManager(workspaceId);if(!supabase)return {error:"Only workspace owners and admins can submit business verification."};
 const {error}=await supabase.rpc("submit_workspace_business_verification",{p_workspace_id:workspaceId});
 if(error)return {error:error.message.includes("at least one")?"Upload at least one supporting document before submitting.":error.message.includes("submitted at the current stage")?"This verification is already under review or has been approved.":"Complete and save your business details before submitting."};
 revalidatePath("/dashboard/business");
 return {message:"Your business verification request was submitted for review."};
}
