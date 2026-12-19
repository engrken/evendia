import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvitationPreview } from "./invitation-preview";

type InvitationPageProps = {
  params: Promise<{ token: string }>;
};

export const metadata: Metadata = {
  title: "A special invitation",
  description: "A private celebration invitation preview from Evendia.",
  robots: { index: false, follow: false },
};

export default async function GuestInvitationPage({ params }: InvitationPageProps) {
  const { token } = await params;
  // This fixed token is a public demo fixture, not a production invitation token.
  if (token !== "sample-emma-liam") notFound();
  return <InvitationPreview />;
}