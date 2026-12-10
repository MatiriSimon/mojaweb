import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendDonationConfirmation } from "@/lib/email/send-donation-confirmation";


// Define the shape of Safaricom's metadata item array elements
interface MpesaCallbackItem {
  Name: string;
  Value?: string | number | boolean;
}

export async function POST(request: Request) {
  try {
    const payload = await request.json().catch(() => ({}));
    
    // Safaricom structures payload under Body.stkCallback
    const callback = payload?.Body?.stkCallback;
    if (!callback) {
      return NextResponse.json({ error: "Invalid callback structure" }, { status: 400 });
    }

    const resultCode = Number(callback.ResultCode);
    const resultDesc = String(callback.ResultDesc || "No description provided");
    const checkoutRequestId = callback.CheckoutRequestID;
    const paymentStatus = resultCode === 0 ? "completed" : "failed";

    // Extract transaction metadata properties if payment succeeded
    let mpesaReceiptNumber = null;
    if (resultCode === 0 && callback.CallbackMetadata?.Item) {
      const receiptItem = callback.CallbackMetadata.Item.find(
        (item: MpesaCallbackItem) => item.Name === "MpesaReceiptNumber"
      );
      if (receiptItem) mpesaReceiptNumber = receiptItem.Value;
    }

    const supabase = await createClient();

    // Safely update specific transaction matching your saved CheckoutRequestID tracking identifier
    /*
    if (checkoutRequestId) {
      await supabase
        .from("donations")
        .update({ 
          payment_status: paymentStatus,
          mpesa_receipt: mpesaReceiptNumber 
        })
        .eq("checkout_request_id", checkoutRequestId)
        .eq("payment_status", "pending");

        
        
    }
*/

/*
    if (checkoutRequestId) {
      const {data, error } = await supabase
        .from("donations")
        .update({
          payment_status: paymentStatus,
          mpesa_receipt: mpesaReceiptNumber,
        })
        .eq("checkout_request_id", checkoutRequestId)
        .eq("payment_status", "pending")
        .select("id");
        

        console.log("donations Supabase update result:",
          {
            checkoutRequestId,
            paymentStatus,
            mpesaReceiptNumber,
            error,
            rowsUpdated: data?.length || 0,
            data
       });
        
       if (error) {
        console.error("Supabase update error:", error);
      }   
        
  }
  */

    if (checkoutRequestId) {
      const { data, error } = await supabase
        .from("donations")
        .update({ 
          payment_status: paymentStatus,
          mpesa_receipt: mpesaReceiptNumber,
          gateway_transaction_id: mpesaReceiptNumber
        })
        .eq("checkout_request_id", checkoutRequestId)
        .eq("payment_status", "pending")
        .select("id, donor_name, campaign_title, amount, currency, email, gateway_transaction_id");

      console.log("donations Supabase update result:", {
        checkoutRequestId,
        paymentStatus,
        mpesaReceiptNumber,
        error,
        rowsUpdated: data?.length ?? 0,
        donationIds: data?.map((donation) => donation.id) ?? [],
      });

      if (error) {
        console.error("Supabase update error:", error);
      }

      if (paymentStatus === "completed" && data?.length) {
        const donation = data[0];
        if (donation.email) {
          try {
            await sendDonationConfirmation({
              email: donation.email,
              donorName: donation.donor_name,
              campaignTitle: donation.campaign_title,
              amount: Number(donation.amount),
              currency: donation.currency,
              gateway: "M-Pesa",
              reference: donation.gateway_transaction_id,
            });
          } catch (emailError) {
            console.error("M-Pesa donation confirmation email failed:", emailError);
          }
        } else {
          console.info("M-Pesa donation completed without a donor email address:", {
            donationId: donation.id,
          });
        }
      }
    }

    
    // Safaricom expects a specific JSON pattern returned back to acknowledge receipt
    console.log("Mpesa Receipt Number:", mpesaReceiptNumber);
    return NextResponse.json({
      MerchantRequestID: callback.MerchantRequestID,
      CheckoutRequestID: checkoutRequestId,
      ResultCode: 0,
      ResultDesc: resultDesc
    });

    
    
    
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}