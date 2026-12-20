import { redirect } from "next/navigation";
import "./client.css";

export default function ClientLayout() {
  redirect("/explore?view=client");
}
