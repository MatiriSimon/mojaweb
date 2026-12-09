import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProgressBar from "@/components/proggress-bar";

const DONATIONS_PER_PAGE = 5;

export default async function CampaignDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ campaignId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const supabase = await createClient();

  const { data: campaign, error } = await supabase
    .from("campaigns")
    .select("id, title, description, goal_amount, current_amount, cover_image_url, end_date")
    .eq("id", campaignId)
    .single();

  if (error || !campaign) {
    return (
      <main className="min-h-screen bg-gray-50 p-8 text-center">
        <div className="mx-auto max-w-xl rounded-3xl border border-gray-200 bg-white p-8 shadow-sm">
          <p className="text-sm uppercase tracking-[0.35em] text-gray-500">Campaign details</p>
          <h1 className="mt-3 text-2xl font-bold">We could not load this fundraiser</h1>
          <p className="mt-3 text-gray-600">
            The campaign link is valid, but no matching fundraiser was returned from the database yet.
            This usually means the campaign has not been created or it is not visible to the current session.
          </p>
          <p className="mt-4 break-all rounded-2xl bg-gray-50 p-3 text-sm text-gray-500">Requested campaign ID: {campaignId}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/dashboard" className="rounded-xl bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800">
              Back to dashboard
            </Link>
            <Link href="/" className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
              Go home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { data: donationStatsData, error: donationStatsError } = await supabase
    .rpc("get_campaign_donation_stats", { p_campaign_id: campaignId });
  const donationStats = donationStatsData?.[0];
  const donationCount = Number(donationStats?.donation_count ?? 0);
  const pageCount = Math.max(1, Math.ceil(donationCount / DONATIONS_PER_PAGE));
  const requestedPage = typeof query.page === "string" ? Number(query.page) : 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  if (page > pageCount) {
    redirect(pageCount === 1 ? `/campaigns/${campaignId}` : `/campaigns/${campaignId}?page=${pageCount}`);
  }

  const { data: donations, error: donationsError } = await supabase
    .from("donations")
    .select("id, donor_name, amount, currency, created_at")
    .eq("campaign_id", campaignId)
    .eq("payment_status", "completed")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range((page - 1) * DONATIONS_PER_PAGE, page * DONATIONS_PER_PAGE - 1);

  const completedDonations = donations ?? [];
  const raised = Number(donationStats?.total_amount ?? 0);
  const goal = Number(campaign.goal_amount ?? 1);

  return (
    <main className="min-h-screen bg-linear-to-b from-gray-50 to-white text-gray-900">
      <nav className="border-b bg-white/95 px-6 py-4 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/dashboard" className="text-sm text-gray-600 hover:text-black">← Back to dashboard</Link>
          <span className="rounded-full bg-gray-100 px-3 py-1 text-xs uppercase tracking-[0.35em] text-gray-500">Fundraiser</span>
        </div>
      </nav>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1.05fr_0.95fr]">
        <article className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          {campaign.cover_image_url ? (
            <img src={campaign.cover_image_url} alt={campaign.title} className="h-64 w-full rounded-3xl object-cover" />
          ) : (
            <div className="flex h-64 w-full items-center justify-center rounded-3xl bg-gradient-to-br from-gray-100 to-gray-200 text-gray-500">No image provided</div>
          )}

          <h1 className="mt-2 text-3xl font-bold md:text-4xl">{campaign.title}</h1>
          <p className="mt-4 text-gray-700">{campaign.description}</p>
        </article>

        <aside className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">Total donated</p>
          <h2 className="mt-2 text-3xl font-bold text-gray-900">
            {donationStatsError ? "Unavailable" : `KES ${raised.toLocaleString()}`}
          </h2>
          <p className="text-sm text-gray-500">Goal: KES {goal.toLocaleString()}</p>

          {donationStatsError ? (
            <p className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-700">
              We could not load donation totals.
            </p>
          ) : (
            <div className="mt-5 rounded-2xl bg-gray-50 p-4">
              <ProgressBar current={raised} goal={goal} />
            </div>
          )}

          <div className="mt-6 rounded-2xl bg-black p-5 text-white">
            <p className="text-sm text-gray-200">Support this campaign</p>
            <p className="mt-1 text-sm text-gray-100">Every contribution helps bring this project or event to life.</p>
          </div>

          <Link
            href={`/campaigns/${campaign.id}/donate`}
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-black px-4 py-3 text-sm font-medium text-white transition hover:bg-gray-800"
          >
            Donate now
          </Link>

          <p className="mt-4 text-xs text-gray-500">This fundraiser can be shared with family, friends, and community donors.</p>
        </aside>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12">
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm uppercase tracking-[0.25em] text-gray-500">Supporters</p>
              <h2 className="mt-2 text-2xl font-bold">Donation list</h2>
            </div>
            <p className="rounded-full bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700">
              {donationStatsError
                ? "Count unavailable"
                : `${donationCount} ${donationCount === 1 ? "donation" : "donations"}`}
            </p>
          </div>

          {donationsError || donationStatsError ? (
            <p className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700">
              We could not load the donation list.
            </p>
          ) : donationCount === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-gray-300 p-8 text-center">
              <p className="font-medium text-gray-700">No completed donations yet</p>
              <p className="mt-1 text-sm text-gray-500">Be the first person to support this campaign.</p>
            </div>
          ) : (
            <ul className="mt-6 divide-y divide-gray-100">
              {completedDonations.map((donation) => {
                const donatedAt = donation.created_at
                  ? new Date(donation.created_at).toLocaleDateString("en-KE", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })
                  : "";

                return (
                  <li key={donation.id} className="flex items-center justify-between gap-4 py-4">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {donation.donor_name?.trim() || "Anonymous donor"}
                      </p>
                      {donatedAt ? <p className="mt-1 text-xs text-gray-500">{donatedAt}</p> : null}
                    </div>
                    <p className="shrink-0 text-lg font-bold text-gray-900">
                      {donation.currency || "KES"} {Number(donation.amount ?? 0).toLocaleString()}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}

          {!donationsError && !donationStatsError && donationCount > 0 ? (
            <nav aria-label="Donation list pages" className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4">
              {page > 1 ? (
                <Link
                  href={page === 2 ? `/campaigns/${campaignId}` : `/campaigns/${campaignId}?page=${page - 1}`}
                  className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Previous
                </Link>
              ) : <span />}
              <p className="text-sm text-gray-500">Page {page} of {pageCount}</p>
              {page < pageCount ? (
                <Link
                  href={`/campaigns/${campaignId}?page=${page + 1}`}
                  className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Next
                </Link>
              ) : <span />}
            </nav>
          ) : null}
        </div>
      </section>
    </main>
  );
}













