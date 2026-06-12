import { NextResponse } from 'next/server';
import { Resend } from 'resend';

// POST email contract PDF to customer
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { customerEmail, customerName, pdfBase64, pdfFileName, tierName } = body;

    if (!customerEmail) {
      return NextResponse.json(
        { error: 'Customer email is required' },
        { status: 400 }
      );
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      console.error('RESEND_API_KEY is not configured');
      return NextResponse.json(
        { error: 'Email service is not configured. Please set RESEND_API_KEY in your environment variables.' },
        { status: 500 }
      );
    }

    const resend = new Resend(resendApiKey);
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'Havens Hub <noreply@havenshub.com>';

    // Convert base64 to Buffer for attachment
    const pdfBuffer = pdfBase64 ? Buffer.from(pdfBase64, 'base64') : null;

    const emailResult = await resend.emails.send({
      from: fromEmail,
      to: customerEmail,
      subject: `Your Service Club ${tierName || 'Membership'} Agreement`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #ED2725; margin-bottom: 20px;">Thank You for Enrolling!</h2>
          <p>Dear ${customerName || 'Valued Customer'},</p>
          <p>Thank you for enrolling in our Service Club Membership program. We're excited to have you as part of the Havens Hub family!</p>
          <p>Your signed Service Club Membership Agreement is attached to this email. Please keep this document for your records.</p>
          ${tierName ? `<p><strong>Membership Tier:</strong> ${tierName}</p>` : ''}
          <p>If you have any questions about your membership or need to schedule service, please don't hesitate to contact us.</p>
          <p>Best regards,<br><strong>Havens Hub HVAC Services</strong></p>
        </div>
      `,
      attachments: pdfBuffer && pdfFileName
        ? [
            {
              filename: pdfFileName,
              content: pdfBuffer,
            },
          ]
        : [],
    });

    if (emailResult.error) {
      console.error('Resend API error:', emailResult.error);
      return NextResponse.json(
        {
          error: 'Failed to send email',
          details: emailResult.error.message || 'Unknown error from email service',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Email sent successfully',
      emailId: emailResult.data?.id,
    });
  } catch (error) {
    console.error('Error sending email:', error);
    return NextResponse.json(
      {
        error: 'Failed to send email',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
