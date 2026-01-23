import { redirect } from "next/navigation";

// The homepage now redirects to the dashboard (Experiences)
// This creates a single-page app feel where the dashboard IS the home
export default function Home() {
  redirect("/dashboard/experience");
}
