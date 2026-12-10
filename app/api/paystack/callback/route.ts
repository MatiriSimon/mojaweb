import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyPaystackTransaction } from "@/lib/paystack/paystack";
import { sendDonationConfirmation } from "@/lib/email/send-donation-confirmation";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL ?? "http://localhost:3000";

export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get("reference")
    ?? new URL(request.url).searchParams.get("trxref")
    ?? "";

  if (!reference) {
    console.warn("Paystack callback received without a transaction reference.");
    return NextResponse.redirect(`${APP_URL}/?paystack_error=missing_reference`);
  }

  try {
    const transaction = await verifyPaystackTransaction(reference);
    const campaignId = String(transaction.metadata?.campaign_id ?? "");
    console.info("Paystack callback transaction verified:", {
      reference,
      transactionReference: transaction.reference,
      status: transaction.status,
    });

    if (transaction.status !== "success") {
      console.warn("Paystack callback transaction was not successful:", {
        reference,
        status: transaction.status,
      });
      if (campaignId) {
        return NextResponse.redirect(`${APP_URL}/campaigns/${encodeURIComponent(campaignId)}/donate?error=Payment%20was%20not%20completed`);
      }
      return NextResponse.redirect(`${APP_URL}/?paystack_error=payment_failed`);
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("donations")
      .update({
        payment_status: "completed",
        gateway_transaction_id: transaction.reference,
      })
      .eq("gateway_transaction_id", reference)
      .eq("payment_status", "pending")
      .select("id, donor_name, campaign_title, amount, currency, email, gateway_transaction_id");

    if (error) {
      console.error("Paystack callback database update failed:", error);
      return NextResponse.redirect(`${APP_URL}/?paystack_error=database_update_failed`);
    }

    if (!data?.length) {
      console.warn("Paystack callback matched no pending donation:", { reference });
    } else {
      console.info("Paystack callback updated donation:", {
        reference,
        donationId: data[0].id,
      });
      if (data[0].email) {
        try {
          await sendDonationConfirmation({
            email: data[0].email,
            donorName: data[0].donor_name,
            campaignTitle: data[0].campaign_title,
            amount: Number(data[0].amount),
            currency: data[0].currency,
            gateway: "Paystack",
            reference: data[0].gateway_transaction_id,
          });
        } catch (emailError) {
          console.error("Paystack donation confirmation email failed:", emailError);
        }
      } else {
        console.info("Paystack donation completed without a donor email address:", {
          donationId: data[0].id,
        });
      }
    }

    if (campaignId) {
      return NextResponse.redirect(`${APP_URL}/campaigns/${encodeURIComponent(campaignId)}?paystack_success=1`);
    }

    return NextResponse.redirect(`${APP_URL}/?paystack_success=1`);
  } catch (error) {
    console.error("Paystack callback verification failed:", error);
    return NextResponse.redirect(`${APP_URL}/?paystack_error=verification_failed`);
  }
}
