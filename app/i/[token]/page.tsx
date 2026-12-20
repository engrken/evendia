import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LiveInvitation, type GuestRightsRequestItem, type PublicInvitationPayload } from "./live-invitation";

type InvitationPageProps = {
  params: Promise<{ token: string }>;
};

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your Evendia invitation",
  description: "A private guest invitation.",
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

export default async function GuestInvitationPage({ params }: InvitationPageProps) {
  const { token } = await params;
  if (!tokenPattern.test(token)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_event_invitation", {
    p_token: token,
  });
  if (error || !data || typeof data !== "object") notFound();

  // A second narrowly scoped RPC returns only request status and requester-facing
  // responses for this same active invitation. Failure must not hide the invitation.
  const {data:rightsData,error:rightsError}=await supabase.rpc("get_guest_data_rights_requests",{p_token:token});
  const rightsRequests=rightsError?[]:((rightsData as {requests?:GuestRightsRequestItem[]}|null)?.requests??[]);

  return <LiveInvitation token={token} invitation={data as PublicInvitationPayload} dataRightsRequests={rightsRequests} />;
}
