import Link from "next/link";
import type {ReactNode} from "react";
import "./legal.css";

export function LegalPage({title,description,children}:{title:string;description:string;children:ReactNode}) {
  return <main className="legal-page">
    <header className="legal-header">
      <Link className="legal-brand" href="/">✳ evendia</Link>
      <nav aria-label="Legal documents">
        <Link href="/privacy" aria-current={title==="Privacy Notice"?"page":undefined}>Privacy</Link>
        <Link href="/terms" aria-current={title==="Terms of Service"?"page":undefined}>Terms</Link>
        <Link href="/access">Account access</Link>
      </nav>
    </header>
    <article className="legal-document">
      <div className="dash-eyebrow">EVENDIA · LEGAL DOCUMENTS · VERSION 2026-12-20-v1</div>
      <h1>{title}</h1>
      <p className="legal-description">{description}</p>
      <p className="legal-meta">Last updated: 20 December 2026</p>
      {children}
      <div className="legal-document-end">
        <span>PLAN. CELEBRATE. REMEMBER.</span>
        <Link href="/access">Return to account access →</Link>
      </div>
    </article>
    <footer className="legal-footer">
      <span>EVENDIA</span>
      <span><Link href="/privacy">Privacy Notice</Link> · <Link href="/terms">Terms of Service</Link></span>
    </footer>
  </main>;
}
