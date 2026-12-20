"use client";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";
type Enrollment={id:string;qrCode:string;secret:string};
export function AdminMfaChallenge(){
 const [supabase]=useState(()=>createClient());
 const [loading,setLoading]=useState(true),[verifiedFactorId,setVerifiedFactorId]=useState(""),[unverifiedFactorIds,setUnverifiedFactorIds]=useState<string[]>([]);
 const [enrollment,setEnrollment]=useState<Enrollment|null>(null),[code,setCode]=useState(""),[pending,setPending]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true;async function loadFactors(){const {data,error:factorError}=await supabase.auth.mfa.listFactors();if(!active)return;if(factorError)setError("We couldn't load your authenticator settings. Refresh the page and try again.");else{const verified=data.totp.find(f=>f.status==="verified");setVerifiedFactorId(verified?.id??"");setUnverifiedFactorIds(data.totp.filter(f=>f.status==="unverified").map(f=>f.id));}setLoading(false);}void loadFactors();return()=>{active=false;};},[supabase]);
 async function startEnrollment(){setPending(true);setError("");for(const factorId of unverifiedFactorIds){const {error:removeError}=await supabase.auth.mfa.unenroll({factorId});if(removeError){setError("An unfinished authenticator setup could not be reset. Please try again or contact platform support.");setPending(false);return;}}
  const {data,error:enrollError}=await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:"Evendia platform administrator"});
  if(enrollError||!data?.totp){setError("We couldn't start authenticator setup. Check that authenticator verification is enabled, then try again.");setPending(false);return;}
  setVerifiedFactorId("");setUnverifiedFactorIds([]);setEnrollment({id:data.id,qrCode:data.totp.qr_code,secret:data.totp.secret});setPending(false);
 }
 async function verifyCode(event:React.FormEvent<HTMLFormElement>){event.preventDefault();const normalizedCode=code.replace(/\s/g,"");if(!/^\d{6}$/.test(normalizedCode)){setError("Enter the six-digit code from your authenticator app.");return;}
  const factorId=verifiedFactorId||enrollment?.id;if(!factorId){setError("Start authenticator setup or refresh your existing factor.");return;}
  setPending(true);setError("");const {error:verifyError}=await supabase.auth.mfa.challengeAndVerify({factorId,code:normalizedCode});
  if(verifyError){setError("That authenticator code could not be verified. Check the current six-digit code and try again.");setPending(false);return;}
  window.location.assign("/admin");
 }
 return <section className="admin-mfa-card"><div className="admin-mfa-mark">✦</div><div className="dash-eyebrow">ADDITIONAL IDENTITY CHECK</div><h1>Verify your<br/><em>administrator access.</em></h1><p>Platform administration requires a time-based code from an authenticator app. Your platform role is checked again after verification.</p>
  {loading?<p className="admin-mfa-note">Checking authenticator status…</p>:null}
  {!loading&&!verifiedFactorId&&!enrollment?<div className="admin-mfa-setup"><p>{unverifiedFactorIds.length?"An unfinished authenticator setup was found. Reset it and create a fresh QR code.":"Set up an authenticator app such as Google Authenticator, Microsoft Authenticator, or 1Password."}</p><button type="button" className="dash-button" disabled={pending} onClick={()=>void startEnrollment()}>{pending?"Preparing…":unverifiedFactorIds.length?"Restart authenticator setup":"Set up authenticator"}</button></div>:null}
  {enrollment?<div className="admin-mfa-setup"><p>Scan this QR code with your authenticator app. Keep the secret private and do not share it.</p><img className="admin-mfa-qr" src={enrollment.qrCode} alt="Authenticator setup QR code"/><div className="admin-mfa-secret"><span>Manual setup key</span><code>{enrollment.secret}</code></div><form className="auth-form" onSubmit={verifyCode}><label htmlFor="admin-totp-code">Six-digit authenticator code</label><input id="admin-totp-code" value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,8}" maxLength={8} required/><button className="dash-button auth-submit" type="submit" disabled={pending}>{pending?"Verifying…":"Verify and continue →"}</button></form></div>:null}
  {verifiedFactorId?<form className="auth-form admin-mfa-verify" onSubmit={verifyCode}><label htmlFor="admin-totp-code">Six-digit authenticator code</label><input id="admin-totp-code" value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,8}" maxLength={8} required/><button className="dash-button auth-submit" type="submit" disabled={pending}>{pending?"Verifying…":"Verify and continue →"}</button></form>:null}
  {error?<p className="auth-feedback auth-feedback-error" role="alert">{error}</p>:null}<p className="admin-mfa-footnote">Lost access to your authenticator? Contact the Evendia platform owner for a verified recovery process.</p>
 </section>;
}
