import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { sendDonationConfirmation } from "@/lib/email/send-donation-confirmation";

export async function POST(request: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    console.error("Paystack webhook secret is not configured.");
    return NextResponse.json({ error: "Webhook secret is not configured" }, { status: 500 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature") ?? "";
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");

  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    signatureBuffer.length !== expectedBuffer.length
    || !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    console.warn("Paystack webhook rejected because its signature is invalid.");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody);
  if (event.event !== "charge.success") {
    console.info("Paystack webhook event ignored:", { event: event.event });
    return NextResponse.json({ received: true });
  }

  const reference = String(event.data?.reference ?? "");
  const amountKobo = Number(event.data?.amount ?? 0);
  const currency = String(event.data?.currency ?? "KES");

  if (!reference) {
    console.warn("Paystack charge.success webhook received without a reference.");
    return NextResponse.json({ error: "Missing reference" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: donation, error: lookupError } = await supabase
    .from("donations")
    .select("id, amount, currency")
    .eq("gateway_transaction_id", reference)
    .maybeSingle();

  if (lookupError) {
    console.error("Paystack webhook donation lookup failed:", { reference, error: lookupError });
    return NextResponse.json({ error: "Donation lookup failed" }, { status: 500 });
  }
  if (!donation) {
    console.warn("Paystack webhook could not find a donation:", { reference });
    return NextResponse.json({ error: "Donation not found" }, { status: 404 });
  }

  if (Math.round(Number(donation.amount) * 100) !== amountKobo || String(donation.currency) !== currency) {
    console.warn("Paystack webhook amount or currency mismatch:", {
      reference,
      expectedAmountKobo: Math.round(Number(donation.amount) * 100),
      receivedAmountKobo: amountKobo,
      expectedCurrency: String(donation.currency),
      receivedCurrency: currency,
    });
    return NextResponse.json({ error: "Amount or currency mismatch" }, { status: 400 });
  }

  const { data: updatedDonations, error } = await supabase
    .from("donations")
    .update({ payment_status: "completed", gateway_transaction_id: reference })
    .eq("gateway_transaction_id", reference)
    .eq("payment_status", "pending")
    .select("id, donor_name, campaign_title, amount, currency, email, gateway_transaction_id");

  if (error) {
    console.error("Paystack webhook database update failed:", error);
    return NextResponse.json({ error: "Database update failed" }, { status: 500 });
  }

  if (!updatedDonations?.length) {
    console.warn("Paystack webhook matched no pending donation:", { reference });
  } else {
    console.info("Paystack webhook updated donation:", {
      reference,
      donationId: updatedDonations[0].id,
    });
    const donation = updatedDonations[0];
    if (donation.email) {
      try {
        await sendDonationConfirmation({
          email: donation.email,
          donorName: donation.donor_name,
          campaignTitle: donation.campaign_title,
          amount: Number(donation.amount),
          currency: donation.currency,
          gateway: "Paystack",
          reference: donation.gateway_transaction_id,
        });
      } catch (emailError) {
        console.error("Paystack donation confirmation email failed:", emailError);
      }
    } else {
      console.info("Paystack donation completed without a donor email address:", {
        donationId: donation.id,
      });
    }
  }

  return NextResponse.json({ received: true });
}
