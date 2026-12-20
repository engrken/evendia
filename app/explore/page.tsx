import { PublicExplorer, type ExplorerView } from "./public-explorer";
import "./explore.css";

const views: ExplorerView[] = [
  "overview", "events", "website", "guests", "seating",
  "client", "invitation", "admin", "verification", "privacy", "support",
];

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const params = await searchParams;
  const initialView = views.includes(params.view as ExplorerView)
    ? (params.view as ExplorerView)
    : "overview";
  return <PublicExplorer initialView={initialView} />;
}
