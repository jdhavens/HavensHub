import type { CSSProperties } from 'react';

/**
 * Service Club tier pill — dashboard / locations styling.
 * Essentials: light gray background, dark text. Value & Max: solid fills with white text.
 */
export function membershipTierBadgeBackground(tier: string): string {
  if (tier === 'Max') return '#000000';
  if (tier === 'Value') return '#c53030';
  return '#e5e5e5'; // Essentials & unknown — light gray
}

export function membershipTierBadgeStyle(tier: string): CSSProperties {
  if (tier === 'Max') {
    return { backgroundColor: '#000000', color: '#ffffff' };
  }
  if (tier === 'Value') {
    return { backgroundColor: '#c53030', color: '#ffffff' };
  }
  // Essentials & unknown tiers
  return { backgroundColor: '#e5e5e5', color: '#2f2f2f' };
}

export default function MembershipTierBadge({
  tier,
  className = '',
}: {
  tier: string;
  /** Extra classes on the pill */
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 md:px-2.5 md:py-0.5 rounded-full text-xs font-medium ${className}`}
      style={membershipTierBadgeStyle(tier)}
    >
      {tier}
    </span>
  );
}
