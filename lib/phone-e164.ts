/**
 * Best-effort US E.164 for Twilio (+1…). Returns null if we can't normalize.
 */
export function normalizePhoneToE164(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  if (trimmed.startsWith('+')) {
    const rest = trimmed.slice(1).replace(/\D/g, '');
    if (rest.length >= 10 && rest.length <= 15) return `+${rest}`;
  }
  return null;
}
