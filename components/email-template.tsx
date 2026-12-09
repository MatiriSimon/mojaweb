
interface EmailTemplateProps {
  firstName: string;
}

export function EmailTemplate({ firstName }: EmailTemplateProps) {
  return (
    <div>
      <h1>Welcome, {firstName}!</h1>
    </div>
  );
}

interface DonationEmailTemplateProps {
  donorName?: string | null;
  campaignTitle: string;
  amount: string;
}

export function DonationEmailTemplate({
  donorName,
  campaignTitle,
  amount,
}: DonationEmailTemplateProps) {
  return (
    <div>
      <h1>Thank you for your donation</h1>
      <p>Hello {donorName?.trim() || "there"},</p>
      <p>Your successful donation of {amount} to {campaignTitle} has been received.</p>
      <p>Thank you for supporting this cause.</p>
    </div>
  );
}