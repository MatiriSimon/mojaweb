import { Resend } from "resend";
import { DonationEmailTemplate } from "@/components/email-template";

interface DonationEmailData {
  id: string;
  emails: unknown;
  amount: number | string;
  currency: string | null;
  campaign_title?: string | null;
  donor_name?: string | null;
}

function getEmailAddresses(value: unknown): string[] {
  let candidates: unknown[] = [];

  if (Array.isArray(value)) {
    candidates = value;
  } else if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        candidates = Array.isArray(parsed) ? parsed : [trimmed];
      } catch {
        candidates = [trimmed];
      }
    } else {
      candidates = trimmed.split(/[;,]/);
    }
  }

  return [...new Set(candidates
    .filter((candidate): candidate is string => typeof candidate === "string")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))];
}

export async function sendDonationNotification(donation: DonationEmailData): Promise<void> {
  const recipients = getEmailAddresses(donation.emails);
  if (recipients.length === 0) return;

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    throw new Error("RESEND_API_KEY and RESEND_FROM_EMAIL must be configured to send donation emails.");
  }

  const resend = new Resend(apiKey);
  const campaignTitle = donation.campaign_title?.trim() || "your campaign";
  const amount = `${donation.currency || "KES"} ${Number(donation.amount).toLocaleString("en")}`;
  const results = await Promise.all(recipients.map((to) => resend.emails.send({
    from,
    to,
    subject: `Thank you for your donation to ${campaignTitle}`,
    react: DonationEmailTemplate({
      donorName: donation.donor_name,
      campaignTitle,
      amount,
    }),
  })));

  const errors = results.flatMap((result) => result.error ? [result.error.message] : []);
  if (errors.length > 0) {
    throw new Error(`Resend failed to send ${errors.length} donation email(s): ${errors.join("; ")}`);
  }
}
