import { normalizePhoneToE164 } from '@/lib/phone-e164';

/**
 * Send SMS via Twilio REST API (no extra npm package).
 * Requires: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER (E.164, e.g. +15551234567)
 */
export async function sendTwilioSms(toRaw: string, body: string): Promise<{ ok: true; sid?: string } | { ok: false; error: string }> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER?.trim();

  if (!accountSid || !authToken || !from) {
    return { ok: false, error: 'Twilio is not configured (set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER)' };
  }

  const to = normalizePhoneToE164(toRaw);
  if (!to) {
    return { ok: false, error: 'Invalid or missing phone number' };
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      To: to,
      From: from,
      Body: body.slice(0, 1600),
    }),
  });

  const json = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };

  if (!res.ok) {
    const msg = json.message || res.statusText || 'Twilio request failed';
    return { ok: false, error: msg };
  }

  return { ok: true, sid: json.sid };
}
