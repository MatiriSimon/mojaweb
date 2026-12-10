interface DonationConfirmationEmailProps {
  donorName: string;
  campaignTitle: string;
  amount: number;
  currency: string;
  gateway: string;
  reference: string | null;
}

export function DonationConfirmationEmail({
  donorName,
  campaignTitle,
  amount,
  currency,
  gateway,
  reference,
}: DonationConfirmationEmailProps) {
  return (
    <div>
      <h1>Thank you for your donation, {donorName}!</h1>
      <p>Your donation has been received and confirmed.</p>
      <p>
        <strong>Campaign:</strong> {campaignTitle}
      </p>
      <p>
        <strong>Amount:</strong> {currency} {Number(amount).toLocaleString()}
      </p>
      <p>
        <strong>Payment method:</strong> {gateway}
      </p>
      {reference ? (
        <p>
          <strong>Transaction reference:</strong> {reference}
        </p>
      ) : null}
      <p>Thank you for making a difference.</p>
    </div>
  );
}
