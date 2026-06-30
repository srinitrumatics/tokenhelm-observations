import { redirect } from "next/navigation";

/** Default route → Runtime Workspace (FR-001). */
export default function Home() {
  redirect("/runtime");
}
