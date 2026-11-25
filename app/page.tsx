import { HackRadarApp } from "@/components/hackathon-app";
import { getPublicHackathons } from "@/lib/data";
import type { HackathonRow } from "@/lib/types";

export const dynamic = "force-dynamic";

// The home page ships every open event to the browser, so send only what the list and the
// goal search read. The detail page loads the full row.
function slim(h: HackathonRow): HackathonRow {
  const row = { ...h };
  delete row.image;
  delete row.sources;
  delete row.updated_at;
  delete row.prize_amount;
  return {
    ...row,
    linkedin_post_link: null,
    github_link: null,
    description: h.description.length > 180 ? `${h.description.slice(0, 177)}...` : h.description,
  };
}

export default async function Page() {
  const hackathons = await getPublicHackathons();
  return <HackRadarApp initialHackathons={hackathons.map(slim)} />;
}
