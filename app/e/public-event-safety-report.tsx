"use client";

import Script from "next/script";
import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import styles from "./public-event-report.module.css";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: {
        sitekey: string;
        action: string;
        cData: string;
        theme: "light";
        size: "flexible";
        callback: (token: string) => void;
        "expired-callback": () => void;
        "error-callback": () => void;
      }) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

type Props={slug:string;siteKey:string;supabaseUrl:string;publishableKey:string};

const categories=[
  ["privacy_concern","Privacy concern"],
  ["harassment_safety","Harassment or safety concern"],
  ["misleading_information","Misleading event information"],
  ["invitation_misuse","Invitation misuse"],
  ["other","Other concern"],
] as const;

export function PublicEventSafetyReport({slug,siteKey,supabaseUrl,publishableKey}:Props){
  const [open,setOpen]=useState(false);
  const [captchaToken,setCaptchaToken]=useState("");
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [sent,setSent]=useState(false);
  const widgetContainer=useRef<HTMLDivElement|null>(null);
  const widgetId=useRef<string|null>(null);

  const renderWidget=useCallback(()=>{
    if(!siteKey||!window.turnstile||!widgetContainer.current||widgetId.current)return;
    widgetId.current=window.turnstile.render(widgetContainer.current,{
      sitekey:siteKey,
      action:"public_event_report",
      cData:slug,
      theme:"light",
      size:"flexible",
      callback:(token)=>{setCaptchaToken(token);setError("");},
      "expired-callback":()=>setCaptchaToken(""),
      "error-callback":()=>{setCaptchaToken("");setError("Verification could not be completed. Please retry the challenge.");},
    });
  },[siteKey,slug]);

  useEffect(()=>()=>{if(widgetId.current)window.turnstile?.remove(widgetId.current);},[]);

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!captchaToken||pending||sent)return;
    const form=new FormData(event.currentTarget);
    const category=String(form.get("category")??"");
    const details=String(form.get("details")??"").trim();
    if(details.length<15||details.length>2000){
      setError("Describe the concern in 15 to 2,000 characters.");
      return;
    }
    if(!supabaseUrl||!publishableKey){
      setError("Public reporting is temporarily unavailable. Please try again later.");
      return;
    }
    setPending(true);
    setError("");
    setMessage("");
    try{
      const response=await fetch(new URL("/functions/v1/submit-public-event-safety-report",supabaseUrl),{
        method:"POST",
        headers:{"Content-Type":"application/json","apikey":publishableKey},
        credentials:"omit",
        referrerPolicy:"no-referrer",
        body:JSON.stringify({slug,category,details,turnstileToken:captchaToken}),
      });
      const result=await response.json() as {ok?:boolean;reason?:string};
      if(response.ok&&result.ok===true){
        setSent(true);
        setMessage("Thank you. Your concern has been sent privately to Evendia's platform review team.");
      }else if(response.status===429||result.reason==="rate_limited"){
        setError("This event has reached its public reporting limit for now. Please try again later.");
      }else if(response.status===404||result.reason==="unavailable"){
        setError("This public event page is no longer available for reporting.");
      }else if(response.status===503||result.reason==="reporting_not_configured"){
        setError("Public reporting is temporarily unavailable. Please try again later.");
      }else{
        setError("We could not verify this report. Complete a fresh challenge and try again.");
      }
      setCaptchaToken("");
      if(widgetId.current)window.turnstile?.reset(widgetId.current);
    }catch{
      setError("The report could not be submitted. Check your connection and try again.");
      setCaptchaToken("");
      if(widgetId.current)window.turnstile?.reset(widgetId.current);
    }finally{
      setPending(false);
    }
  }

  return <section className={styles.section} aria-label="Public event safety reporting">
    <div className={styles.intro}>
      <span>EVENDIA TRUST & SAFETY</span>
      <p>See something concerning on this event website? You can report it privately to Evendia.</p>
    </div>
    {!siteKey||!supabaseUrl||!publishableKey?(
      <p className={styles.unavailable}>Public visitor reporting is being configured. Guests with a private invitation can use its private report option.</p>
    ):(
      <>
        <button className={styles.toggle} type="button" aria-expanded={open} onClick={()=>setOpen(value=>!value)}>
          {open?"Close report form":"Report a concern privately"}
        </button>
        {open?(
          <form className={styles.form} onSubmit={submit}>
            {sent?(
              <p className={styles.success} role="status">{message}</p>
            ):(
              <>
                <p className={styles.privacy}>Reports are reviewed only by Evendia's platform team. The event host does not receive this report. We do not ask for your name, email, phone number, or IP address.</p>
                <label>
                  Concern category
                  <select name="category" defaultValue="privacy_concern" required>
                    {categories.map(([value,label])=><option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label>
                  What should Evendia review?
                  <textarea name="details" rows={4} minLength={15} maxLength={2000} required placeholder="Describe what happened or what seems concerning. Do not include passwords or payment information."/>
                </label>
                <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={renderWidget}/>
                <div className={styles.challenge}>
                  <span>Complete the security check before sending your report.</span>
                  <div ref={widgetContainer}/>
                </div>
                {error?<p className={styles.error} role="alert">{error}</p>:null}
                <button type="submit" disabled={!captchaToken||pending}>
                  {pending?"Submitting…":"Send private report"}
                </button>
              </>
            )}
          </form>
        ):null}
      </>
    )}
  </section>;
}
