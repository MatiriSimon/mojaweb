import { Resend } from "resend";
import { DonationConfirmationEmail } from "@/components/donation-confirmation-email";

interface DonationConfirmation {
  email: string;
  donorName: string | null;
  campaignTitle: string | null;
  amount: number;
  currency: string;
  gateway: string;
  reference: string | null;
}

export async function sendDonationConfirmation(donation: DonationConfirmation) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL ?? "MojaWeb <onboarding@resend.dev>",
    to: [donation.email],
    subject: `Thank you for supporting ${donation.campaignTitle || "this campaign"}`,
    react: DonationConfirmationEmail({
      donorName: donation.donorName || "there",
      campaignTitle: donation.campaignTitle || "the campaign",
      amount: donation.amount,
      currency: donation.currency,
      gateway: donation.gateway,
      reference: donation.reference,
    }),
  });

  if (error) {
    throw new Error(`Resend could not send the donation confirmation: ${error.message}`);
  }
}
