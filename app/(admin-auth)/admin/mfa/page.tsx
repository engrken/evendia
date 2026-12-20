import { redirect } from "next/navigation";
export default function AdminMfaPage() {
  redirect("/explore?view=admin");
}
