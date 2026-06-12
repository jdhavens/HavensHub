import { Resend } from 'resend';

export type SendResendPdfEmailParams = {
  to: string;
  subject: string;
  html: string;
  pdfBuffer: Buffer;
  filename: string;
};

/**
 * Send an email with a PDF attachment via Resend (same pattern as /api/contracts/email).
 */
export async function sendResendPdfEmail(params: SendResendPdfEmailParams): Promise<{ id?: string }> {
  const { to, subject, html, pdfBuffer, filename } = params;

  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    throw new Error('RESEND_API_KEY is not configured');
  }

  const resend = new Resend(resendApiKey);
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'Havens Hub <noreply@havenshub.com>';

  const emailResult = await resend.emails.send({
    from: fromEmail,
    to,
    subject,
    html,
    attachments: [
      {
        filename,
        content: pdfBuffer,
      },
    ],
  });

  if (emailResult.error) {
    throw new Error(emailResult.error.message || 'Unknown error from email service');
  }

  return { id: emailResult.data?.id };
}
