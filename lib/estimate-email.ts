import { supabaseAdmin } from '@/lib/supabase-admin';
import type { CrmEstimate, CrmEstimateLine } from '@/lib/crm-estimate-types';
import { renderEstimatePdfBuffer, type EstimatePdfPayload } from '@/lib/estimate-pdf-document';
import { sendResendPdfEmail } from '@/lib/send-resend-pdf-email';

export type SendEstimatePdfResult =
  | { ok: true; skipped: 'no_customer_email'; emailId?: undefined }
  | { ok: true; skipped: 'resend_not_configured'; emailId?: undefined }
  | { ok: true; emailId: string }
  | { ok: false; error: string };

/**
 * Load estimate + lines + location + customer, render PDF, email customer (Resend).
 * Mirrors the service agreement flow: PDF attachment + Havens-branded email.
 */
export async function sendEstimatePdfToCustomer(estimateId: string): Promise<SendEstimatePdfResult> {
  if (!supabaseAdmin) {
    return { ok: false, error: 'Supabase admin client not configured' };
  }

  const { data: estimate, error: e1 } = await supabaseAdmin
    .from('crm_estimates')
    .select('*')
    .eq('id', estimateId)
    .maybeSingle();

  if (e1 || !estimate) {
    return { ok: false, error: e1?.message || 'Estimate not found' };
  }

  const est = estimate as CrmEstimate;

  const { data: linesRaw, error: e2 } = await supabaseAdmin
    .from('crm_estimate_lines')
    .select('*')
    .eq('estimate_id', estimateId)
    .order('line_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (e2) {
    return { ok: false, error: e2.message };
  }

  const lines = (linesRaw ?? []) as CrmEstimateLine[];

  const { data: appointment, error: e3 } = await supabaseAdmin
    .from('crm_appointments')
    .select('id, location_id, starts_at, ends_at, title, service_club_member, membership_tier_snapshot')
    .eq('id', est.appointment_id)
    .maybeSingle();

  if (e3 || !appointment) {
    return { ok: false, error: e3?.message || 'Appointment not found' };
  }

  const { data: location, error: e3b } = await supabaseAdmin
    .from('crm_service_locations')
    .select('id, customer_id, street, city, state, zip')
    .eq('id', appointment.location_id)
    .maybeSingle();

  if (e3b || !location) {
    return { ok: false, error: e3b?.message || 'Location not found' };
  }

  const { data: customer, error: e4 } = await supabaseAdmin
    .from('crm_customers')
    .select('full_name, email')
    .eq('id', location.customer_id)
    .maybeSingle();

  if (e4 || !customer) {
    return { ok: false, error: e4?.message || 'Customer not found' };
  }

  const email = typeof customer.email === 'string' ? customer.email.trim() : '';
  if (!email) {
    return { ok: true, skipped: 'no_customer_email' };
  }

  if (!process.env.RESEND_API_KEY) {
    console.warn('[estimate-email] RESEND_API_KEY not set; skipping email');
    return { ok: true, skipped: 'resend_not_configured' };
  }

  const payload: EstimatePdfPayload = {
    estimate: {
      title: est.title,
      notes: est.notes,
      status: est.status,
      created_at: est.created_at,
    },
    lines,
    customer: { full_name: customer.full_name || 'Customer' },
    location: {
      street: location.street,
      city: location.city,
      state: location.state,
      zip: location.zip,
    },
    appointment: {
      title: appointment.title,
      starts_at: appointment.starts_at,
      ends_at: appointment.ends_at,
      service_club_member: !!appointment.service_club_member,
      membership_tier_snapshot: appointment.membership_tier_snapshot,
    },
  };

  let pdfBuffer: Buffer;
  try {
    pdfBuffer = await renderEstimatePdfBuffer(payload);
  } catch (err) {
    console.error('[estimate-email] PDF render failed', err);
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to render PDF' };
  }

  const safeName = (est.title || 'estimate').replace(/[^\w\-]+/g, '-').slice(0, 60);
  const filename = `havens-hub-estimate-${safeName}-${estimateId.slice(0, 8)}.pdf`;

  const customerFirst = customer.full_name?.split(/\s+/)[0] || 'there';

  try {
    const { id } = await sendResendPdfEmail({
      to: email,
      subject: `Your estimate: ${est.title}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #ED2725; margin-bottom: 20px;">Your service estimate</h2>
          <p>Dear ${customerFirst},</p>
          <p>Thank you for considering Havens Hub. Your estimate <strong>${escapeHtml(est.title)}</strong> is attached to this email as a PDF.</p>
          <p>If you have any questions or would like to move forward, please contact us.</p>
          <p>Best regards,<br><strong>Havens Hub HVAC Services</strong></p>
        </div>
      `,
      pdfBuffer,
      filename,
    });

    return { ok: true, emailId: id || 'unknown' };
  } catch (err) {
    console.error('[estimate-email] Resend failed', err);
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to send email' };
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Sends the estimate PDF and sets status to `sent` when email delivers successfully.
 */
export async function sendEstimatePdfToCustomerAndMarkSent(estimateId: string): Promise<SendEstimatePdfResult> {
  const result = await sendEstimatePdfToCustomer(estimateId);
  if (!supabaseAdmin) return result;
  if (result.ok && 'emailId' in result && !('skipped' in result)) {
    const { error } = await supabaseAdmin
      .from('crm_estimates')
      .update({ status: 'sent' })
      .eq('id', estimateId);
    if (error) console.error('[estimate-email] Failed to mark estimate sent', error);
  }
  return result;
}
