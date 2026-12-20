import { redirect } from "next/navigation";
import "./admin.css";

export default function AdminLayout() {
  redirect("/explore?view=admin");
}
