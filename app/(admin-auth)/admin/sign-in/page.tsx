import { redirect } from "next/navigation";
export default function AdminSignInPage() {
  redirect("/explore?view=admin");
}
