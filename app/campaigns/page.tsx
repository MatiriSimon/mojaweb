import Link from "next/link";
import { redirect } from "next/navigation";
import CampaignsCard from "@/components/campaigns-card";
import { createClient } from "@/lib/supabase/server";

const CAMPAIGNS_PER_PAGE = 9;
const CAMPAIGN_FIELDS = "id, title, description, goal_amount, current_amount, cover_image_url, end_date";

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  const query = await searchParams;
  const searchTerm = typeof query.q === "string" ? query.q.trim() : "";
  const requestedPage = typeof query.page === "string" ? Number(query.page) : 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const supabase = await createClient();

  let campaignsQuery = supabase
    .from("campaigns")
    .select(CAMPAIGN_FIELDS, { count: "exact" })
    .order("current_amount", { ascending: false });

  if (searchTerm) {
    campaignsQuery = campaignsQuery.ilike("title", `%${searchTerm}%`);
  }

  const { data: campaigns, count, error } = await campaignsQuery
    .range((page - 1) * CAMPAIGNS_PER_PAGE, page * CAMPAIGNS_PER_PAGE - 1);

  const campaignCount = count ?? 0;
  const pageCount = Math.max(1, Math.ceil(campaignCount / CAMPAIGNS_PER_PAGE));

  if (page > pageCount) {
    const search = new URLSearchParams();
    if (searchTerm) search.set("q", searchTerm);
    if (pageCount > 1) search.set("page", String(pageCount));
    const queryString = search.toString();
    redirect(queryString ? `/campaigns?${queryString}` : "/campaigns");
  }

  const pageHref = (targetPage: number) => {
    const search = new URLSearchParams();
    if (searchTerm) search.set("q", searchTerm);
    if (targetPage > 1) search.set("page", String(targetPage));
    const queryString = search.toString();
    return queryString ? `/campaigns?${queryString}` : "/campaigns";
  };

  return (
    <main className="min-h-screen bg-background bg-slate-stripes text-foreground">
      <nav className="border-b border-gray-800 bg-background px-8 py-4 shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="text-xl font-bold tracking-tight">MojaWeb</Link>
          <Link href="/" className="text-sm text-gray-300 hover:text-white">Home</Link>
        </div>
      </nav>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6 lg:px-8">
        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-gray-400">Campaigns</p>
          <h1 className="mt-2 text-3xl font-semibold text-white">
            {searchTerm ? "Search results" : "Browse campaigns"}
          </h1>
          <p className="mt-2 text-gray-400">
            {searchTerm ? `Campaigns matching “${searchTerm}”` : "Find a cause you want to support."}
          </p>
        </div>

        <form action="/campaigns" className="mt-6 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="campaign-search" className="sr-only">Search campaigns by title</label>
          <input
            id="campaign-search"
            name="q"
            type="search"
            defaultValue={searchTerm}
            placeholder="Search campaigns by title"
            className="min-w-0 flex-1 rounded-xl border border-gray-700 bg-gray-900/70 px-4 py-3 text-white placeholder:text-gray-400 focus:border-brand-secondary focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand-secondary px-5 py-3 text-sm font-medium text-black hover:opacity-90"
          >
            Search campaigns
          </button>
        </form>

        {error ? (
          <p className="mt-8 rounded-2xl border border-red-900 bg-red-950/50 p-5 text-sm text-red-200">
            We could not load campaigns. Please try again later.
          </p>
        ) : campaigns?.length ? (
          <>
            <p className="mt-8 text-sm text-gray-400">
              {campaignCount} {campaignCount === 1 ? "campaign" : "campaigns"}
            </p>
            <div className="mt-4 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {campaigns.map((campaign) => (
                <CampaignsCard key={campaign.id} campaign={campaign} />
              ))}
            </div>
            {pageCount > 1 ? (
              <nav aria-label="Campaign pages" className="mt-8 flex items-center justify-between">
                {page > 1 ? (
                  <Link
                    href={pageHref(page - 1)}
                    className="rounded-xl border border-gray-700 px-4 py-2 text-sm text-white hover:bg-gray-900"
                  >
                    Previous
                  </Link>
                ) : <span />}
                <p className="text-sm text-gray-400">Page {page} of {pageCount}</p>
                {page < pageCount ? (
                  <Link
                    href={pageHref(page + 1)}
                    className="rounded-xl border border-gray-700 px-4 py-2 text-sm text-white hover:bg-gray-900"
                  >
                    Next
                  </Link>
                ) : <span />}
              </nav>
            ) : null}
          </>
        ) : (
          <div className="mt-8 rounded-3xl border border-gray-800 bg-gray-900/50 p-6 text-sm text-gray-400">
            {searchTerm ? "No campaigns matched your search." : "No campaigns have been shared yet."}
          </div>
        )}
      </section>
    </main>
  );
}
