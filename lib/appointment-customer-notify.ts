import { Resend } from 'resend';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { APPOINTMENT_JOB_TYPE_LABELS, APPOINTMENT_STATUS_LABELS } from '@/lib/crm-appointment-types';
import type { CrmAppointmentJobType, CrmAppointmentStatus } from '@/lib/crm-appointment-types';
import { sendTwilioSms } from '@/lib/send-twilio-sms';

export type AppointmentNotifyRow = {
  id: string;
  starts_at: string;
  ends_at: string | null;
  title: string;
  status: string;
  job_type: string;
  notes: string | null;
};

function formatAddress(loc: {
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
}): string {
  const line1 = loc.street?.trim() || '';
  const line2 = [loc.city, loc.state, loc.zip].filter(Boolean).join(', ');
  return [line1, line2].filter(Boolean).join(' · ') || 'Address on file';
}

function notifyTimeZone(): string {
  return process.env.APPOINTMENT_NOTIFY_TIMEZONE?.trim() || 'America/New_York';
}

function formatWhen(startsAt: string, endsAt: string | null): string {
  const tz = notifyTimeZone();
  try {
    const start = new Date(startsAt);
    const opts: Intl.DateTimeFormatOptions = {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: tz,
      timeZoneName: 'short',
    };
    let s = new Intl.DateTimeFormat('en-US', opts).format(start);
    if (endsAt) {
      const end = new Date(endsAt);
      const endStr = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: tz,
      }).format(end);
      s += ` – ${endStr}`;
    }
    return s;
  } catch {
    return new Date(startsAt).toLocaleString();
  }
}

function jobLabel(job: string): string {
  const j = job as CrmAppointmentJobType;
  return APPOINTMENT_JOB_TYPE_LABELS[j] ?? job;
}

function statusLabel(status: string): string {
  const s = status as CrmAppointmentStatus;
  return APPOINTMENT_STATUS_LABELS[s] ?? status;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Email + SMS customer about an appointment (create or update). Best-effort; logs errors, does not throw.
 */
export async function notifyCustomerAppointmentEvent(
  locationId: string,
  appointment: AppointmentNotifyRow,
  kind: 'created' | 'updated'
): Promise<void> {
  if (!supabaseAdmin) {
    console.warn('[appointment-notify] supabase admin not configured');
    return;
  }

  const isUpdate = kind === 'updated';

  try {
    const { data: loc, error: e1 } = await supabaseAdmin
      .from('crm_service_locations')
      .select('street, city, state, zip, customer_id')
      .eq('id', locationId)
      .maybeSingle();

    if (e1 || !loc) {
      console.error('[appointment-notify] location not found:', e1?.message);
      return;
    }

    const { data: customer, error: e2 } = await supabaseAdmin
      .from('crm_customers')
      .select('full_name, email, phone')
      .eq('id', loc.customer_id)
      .maybeSingle();

    if (e2 || !customer) {
      console.error('[appointment-notify] customer not found:', e2?.message);
      return;
    }

    const name = typeof customer.full_name === 'string' ? customer.full_name : 'Valued customer';
    const email = typeof customer.email === 'string' ? customer.email.trim() : '';
    const phone = typeof customer.phone === 'string' ? customer.phone : '';
    const address = formatAddress(loc);
    const when = formatWhen(appointment.starts_at, appointment.ends_at);
    const job = jobLabel(appointment.job_type);
    const status = statusLabel(appointment.status);

    const smsLead = isUpdate ? 'Havens Hub: Appointment updated' : 'Havens Hub: Appointment scheduled';
    const smsBody = [
      `${smsLead} — ${when}.`,
      `${address}.`,
      `${job}.`,
      appointment.title && appointment.title !== 'Service appointment' ? `“${appointment.title}”.` : null,
      'Questions? Call your Havens Hub office.',
    ]
      .filter(Boolean)
      .join(' ');

    const heading = isUpdate ? 'Your appointment was updated' : 'Your appointment is scheduled';
    const intro = isUpdate
      ? 'We updated your upcoming service visit:'
      : 'We scheduled a service visit for you:';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #2f2f2f;">
        <h2 style="color: #ED2725; margin-bottom: 16px;">${escapeHtml(heading)}</h2>
        <p>Hi ${escapeHtml(name)},</p>
        <p>${escapeHtml(intro)}</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 6px 0; font-weight: bold; width: 120px;">When</td><td>${escapeHtml(when)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: bold;">Where</td><td>${escapeHtml(address)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: bold;">Type</td><td>${escapeHtml(job)}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: bold;">Status</td><td>${escapeHtml(status)}</td></tr>
          ${
            appointment.title && appointment.title !== 'Service appointment'
              ? `<tr><td style="padding: 6px 0; font-weight: bold;">Title</td><td>${escapeHtml(appointment.title)}</td></tr>`
              : ''
          }
        </table>
        ${
          appointment.notes
            ? `<p style="margin-top: 12px;"><strong>Notes:</strong> ${escapeHtml(appointment.notes)}</p>`
            : ''
        }
        <p style="margin-top: 20px; font-size: 14px; color: #666;">If you need to reschedule, please contact us.</p>
        <p style="margin-top: 8px;">— Havens Hub HVAC</p>
      </div>
    `;

    const resendKey = process.env.RESEND_API_KEY;
    if (email && resendKey) {
      try {
        const resend = new Resend(resendKey);
        const fromEmail = process.env.RESEND_FROM_EMAIL || 'Havens Hub <noreply@havenshub.com>';
        const subject = isUpdate
          ? 'Your Havens Hub appointment was updated'
          : 'Your Havens Hub appointment is scheduled';
        const result = await resend.emails.send({
          from: fromEmail,
          to: email,
          subject,
          html,
        });
        if (result.error) {
          console.error('[appointment-notify] Resend error:', result.error.message);
        }
      } catch (err) {
        console.error('[appointment-notify] email failed:', err);
      }
    } else if (email && !resendKey) {
      console.warn('[appointment-notify] RESEND_API_KEY not set; skipping email');
    }

    if (phone) {
      const smsResult = await sendTwilioSms(phone, smsBody);
      if (!smsResult.ok) {
        if (smsResult.error.includes('not configured')) {
          console.warn('[appointment-notify] SMS skipped:', smsResult.error);
        } else {
          console.error('[appointment-notify] SMS failed:', smsResult.error);
        }
      }
    }
  } catch (e) {
    console.error('[appointment-notify] unexpected error:', e);
  }
}

/** After POST create appointment */
export async function notifyCustomerNewAppointment(
  locationId: string,
  appointment: AppointmentNotifyRow
): Promise<void> {
  return notifyCustomerAppointmentEvent(locationId, appointment, 'created');
}

/** After PATCH update appointment */
export async function notifyCustomerAppointmentUpdated(
  locationId: string,
  appointment: AppointmentNotifyRow
): Promise<void> {
  return notifyCustomerAppointmentEvent(locationId, appointment, 'updated');
}
