import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PublicEventSafetyReport } from "../public-event-safety-report";

type PublicContent = {
  template: string;
  siteTitle: string;
  headline: string;
  hostNames: string | null;
  welcomeMessage: string;
  eventKind: string;
  eventDate: string | null;
  venue: string | null;
  timezone: string;
  coverImagePath?: string;
};

export const dynamic = "force-dynamic";

function isValidPublicMediaPath(path: string | undefined): path is string {
  const parts = path?.split("/") ?? [];
  return parts.length === 3
    && /^[0-9a-f-]{36}$/i.test(parts[0])
    && /^[0-9a-f-]{36}$/i.test(parts[1])
    && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(jpg|png|webp)$/i.test(parts[2]);
}

function unavailableMetadata(): Metadata {
  return {
    title: "Invitation unavailable",
    robots: { index: false, follow: false },
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return unavailableMetadata();

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .rpc("get_public_event_website", { p_slug: slug })
    .maybeSingle();
  const data = row as { slug: string; content: PublicContent; published_at: string } | null;
  const content = error ? null : data?.content;
  if (!content) return unavailableMetadata();

  const title = content.siteTitle.trim() || "Event website";
  const description = content.welcomeMessage.trim().replace(/\\s+/g, " ").slice(0, 155)
    || "Event details shared by the hosts through Evendia.";
  const pagePath = `/e/${slug}`;
  const coverImageUrl = isValidPublicMediaPath(content.coverImagePath)
    ? supabase.storage.from("evendia-public-event-media").getPublicUrl(content.coverImagePath).data.publicUrl
    : null;

  return {
    title,
    description,
    alternates: { canonical: pagePath },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      url: pagePath,
      siteName: "Evendia",
      title,
      description,
      ...(coverImageUrl
        ? { images: [{ url: coverImageUrl, alt: `${title} event cover` }] }
        : {}),
    },
    twitter: {
      card: coverImageUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(coverImageUrl ? { images: [coverImageUrl] } : {}),
    },
  };
}

export default async function PublicEventWebsite({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .rpc("get_public_event_website", { p_slug: slug })
    .maybeSingle();
  const data = row as { slug: string; content: PublicContent; published_at: string } | null;
  if (error || !data?.content) notFound();

  const content = data.content;
  const date = content.eventDate
    ? new Intl.DateTimeFormat("en", {
        dateStyle: "full",
        timeZone: content.timezone || "Asia/Manila",
      }).format(new Date(content.eventDate + "T12:00:00"))
    : null;
  const coverImageUrl = isValidPublicMediaPath(content.coverImagePath)
    ? supabase.storage.from("evendia-public-event-media").getPublicUrl(content.coverImagePath).data.publicUrl
    : null;

  return (
    <main className={"public-event-site public-template-" + content.template}>
      <div className="public-event-frame">
        {coverImageUrl ? (
          <img className="public-event-cover" src={coverImageUrl} alt={content.siteTitle + " event cover"} />
        ) : null}
        <span className="public-event-ornament">✳</span>
        <div className="public-event-eyebrow">YOU ARE INVITED</div>
        <h1>{content.headline}</h1>
        <div className="public-event-hosts">{content.hostNames ?? content.siteTitle}</div>
        <div className="public-event-divider" />
        {date ? <p className="public-event-date">{date}</p> : null}
        {content.venue ? <p className="public-event-venue">{content.venue}</p> : null}
        <p className="public-event-welcome">{content.welcomeMessage}</p>
        <span className="public-event-footer">MADE WITH EVENDIA</span>
        <PublicEventSafetyReport
          slug={slug}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""}
          supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}
          publishableKey={process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ""}
        />
      </div>
    </main>
  );
}
