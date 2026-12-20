const allowedOrigin="https://evendia.vercel.app";
const allowedHostname="evendia.vercel.app";
const categories=new Set(["privacy_concern","harassment_safety","misleading_information","invitation_misuse","other"]);
const maxBodyBytes=8192;

function reply(status:number,body:Record<string,unknown>,origin:string|null):Response{
 const headers=new Headers({"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Vary":"Origin"});
 if(origin===allowedOrigin){
  headers.set("Access-Control-Allow-Origin",allowedOrigin);
  headers.set("Access-Control-Allow-Methods","POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers","apikey, authorization, content-type, x-client-info");
  headers.set("Access-Control-Max-Age","600");
 }
 return new Response(status===204?null:JSON.stringify(body),{status,headers});
}

function getDatabaseCredential():{key:string;legacyJwt:boolean}|null{
 const keyMapRaw=Deno.env.get("SUPABASE_SECRET_KEYS");
 if(keyMapRaw){
  try{
   const keyMap=JSON.parse(keyMapRaw) as Record<string,string>;
   const key=keyMap.default;
   if(typeof key==="string"&&key.length>0)return {key,legacyJwt:false};
  }catch{return null;}
 }
 const legacy=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 return legacy?{key:legacy,legacyJwt:true}:null;
}

Deno.serve(async(request:Request):Promise<Response>=>{
 const origin=request.headers.get("origin");
 if(request.method==="OPTIONS"){
  if(origin!==allowedOrigin)return reply(403,{ok:false,reason:"origin_not_allowed"},origin);
  return reply(204,{},origin);
 }
 if(request.method!=="POST")return reply(405,{ok:false,reason:"method_not_allowed"},origin);
 if(origin!==allowedOrigin)return reply(403,{ok:false,reason:"origin_not_allowed"},origin);
 if(!request.headers.get("content-type")?.toLowerCase().includes("application/json")){
  return reply(415,{ok:false,reason:"invalid_content_type"},origin);
 }

 const turnstileSecret=Deno.env.get("EVENDIA_TURNSTILE_SECRET_KEY");
 const supabaseUrl=Deno.env.get("SUPABASE_URL");
 const databaseCredential=getDatabaseCredential();
 if(!turnstileSecret||!supabaseUrl||!databaseCredential){
  return reply(503,{ok:false,reason:"reporting_not_configured"},origin);
 }

 const declaredLength=Number(request.headers.get("content-length")??"0");
 if(declaredLength>maxBodyBytes)return reply(413,{ok:false,reason:"payload_too_large"},origin);
 let payload:Record<string,unknown>;
 try{
  const raw=await request.text();
  if(new TextEncoder().encode(raw).length>maxBodyBytes)return reply(413,{ok:false,reason:"payload_too_large"},origin);
  payload=JSON.parse(raw) as Record<string,unknown>;
 }catch{return reply(400,{ok:false,reason:"invalid_payload"},origin);}

 const slug=typeof payload.slug==="string"?payload.slug:"";
 const category=typeof payload.category==="string"?payload.category:"";
 const details=typeof payload.details==="string"?payload.details.trim():"";
 const token=typeof payload.turnstileToken==="string"?payload.turnstileToken:"";
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>80){
  return reply(400,{ok:false,reason:"invalid_report"},origin);
 }
 if(!categories.has(category)||details.length<15||details.length>2000){
  return reply(400,{ok:false,reason:"invalid_report"},origin);
 }
 if(token.length<1||token.length>2048)return reply(400,{ok:false,reason:"verification_required"},origin);

 let verification:{success?:boolean;hostname?:string;action?:string;cdata?:string};
 try{
  const siteverify=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({secret:turnstileSecret,response:token,idempotency_key:crypto.randomUUID()}),
   signal:AbortSignal.timeout(8000),
  });
  if(!siteverify.ok)return reply(503,{ok:false,reason:"verification_unavailable"},origin);
  verification=await siteverify.json();
 }catch{return reply(503,{ok:false,reason:"verification_unavailable"},origin);}

 if(verification.success!==true||verification.hostname!==allowedHostname||
   verification.action!=="public_event_report"||verification.cdata!==slug){
  return reply(400,{ok:false,reason:"verification_failed"},origin);
 }

 let databaseResponse:Response;
 try{
  const headers:Record<string,string>={
   "apikey":databaseCredential.key,
   "Content-Type":"application/json",
  };
  if(databaseCredential.legacyJwt)headers.Authorization=`Bearer ${databaseCredential.key}`;
  databaseResponse=await fetch(new URL("/rest/v1/rpc/submit_public_event_safety_report",supabaseUrl),{
   method:"POST",headers,
   body:JSON.stringify({p_slug:slug,p_category:category,p_details:details}),
   signal:AbortSignal.timeout(8000),
  });
 }catch{return reply(503,{ok:false,reason:"submission_unavailable"},origin);}
 if(!databaseResponse.ok)return reply(503,{ok:false,reason:"submission_unavailable"},origin);

 let result:{ok?:boolean;reason?:string};
 try{result=await databaseResponse.json();}catch{return reply(503,{ok:false,reason:"submission_unavailable"},origin);}
 if(result.ok===true)return reply(200,{ok:true},origin);
 if(result.reason==="rate_limited")return reply(429,{ok:false,reason:"rate_limited"},origin);
 if(result.reason==="unavailable")return reply(404,{ok:false,reason:"unavailable"},origin);
 return reply(400,{ok:false,reason:"invalid_report"},origin);
});
