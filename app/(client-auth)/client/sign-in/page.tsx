import { redirect } from "next/navigation";
export default function ClientSignInPage() {
  redirect("/explore?view=client");
}
