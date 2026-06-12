'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState, useEffect } from 'react';
import { Check } from 'lucide-react';
import Link from 'next/link';
import type { MembershipEnrollmentContext } from '@/lib/crm-membership-types';
import { formatSingleLocationAddress, getActiveServicePlanTier } from '@/lib/crm-membership-types';

interface MembershipTier {
  tier: string;
  name: string;
  targetCustomer: string;
  keyHook: string;
  tagline?: string;
  pricing?: string;
  includes?: string[];
}

const membershipTiers: MembershipTier[] = [
  {
    tier: 'Essentials',
    name: 'Ideal for system still under manufacturer warranty',
    targetCustomer: 'Budget-conscious / New units',
    keyHook: "Don't void your warranty.",
    pricing: '$30 per month or $300 per year',
    includes: [
      '2 maintenance visits',
      'Priority scheduling',
      '$75 Diagnostic fee (Reg $95)',
      '10% off all parts & labor',
      '10% off refrigerant',
    ],
  },
  {
    tier: 'Value',
    name: 'The Family Favorite',
    targetCustomer: 'Typical 5-10 year old units',
    keyHook: "Priority service when it's 95°F.",
    pricing: '$40 per month or $400 per year',
    includes: [
      '2 maintenance visits',
      'Priority scheduling',
      '$75 Diagnostic fee (Reg $95)',
      '50% common wear parts & labor',
      '15% off all major repairs',
      '15% off refrigerant',
    ],
  },
  {
    tier: 'Max',
    name: 'The Total Comfort',
    targetCustomer: 'High-use homes / Older units',
    keyHook: 'Never pay a diagnostic fee again.',
    pricing: '$50 per month or $500 per year',
    includes: [
      '2 maintenance visits',
      'Priority scheduling',
      '$75 Diagnostic fee (Reg $95)',
      'Covered common wear parts and labor',
      '20% off all major repairs',
      '25% off refrigerant',
    ],
  },
];

function MembershipPageContent() {
  const searchParams = useSearchParams();
  const locationId = searchParams.get('locationId');
  const customerIdParam = searchParams.get('customerId');
  const [enrollment, setEnrollment] = useState<MembershipEnrollmentContext | null>(null);

  useEffect(() => {
    async function load() {
      if (!locationId) {
        setEnrollment(null);
        return;
      }
      try {
        const locRes = await fetch(`/api/crm/locations/${locationId}`, { cache: 'no-store' });
        if (!locRes.ok) {
          setEnrollment(null);
          return;
        }
        const location = await locRes.json();
        const custId = location.customer_id as string;
        if (customerIdParam && custId !== customerIdParam) {
          setEnrollment(null);
          return;
        }
        const custRes = await fetch(`/api/crm/customers/${custId}`, { cache: 'no-store' });
        if (!custRes.ok) {
          setEnrollment(null);
          return;
        }
        const customer = await custRes.json();
        setEnrollment({
          customer: {
            id: customer.id,
            full_name: customer.full_name,
            phone: customer.phone ?? null,
            email: customer.email ?? null,
          },
          location,
        });
      } catch (e) {
        console.error(e);
        setEnrollment(null);
      }
    }
    load();
  }, [locationId, customerIdParam]);

  const needsLocation =
    !!customerIdParam && !locationId;

  const enrolledTier = enrollment ? getActiveServicePlanTier(enrollment.location) : null;

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
          {enrollment
            ? `Service Club — ${enrollment.customer.full_name}`
            : 'Service Club Membership Tiers'}
        </h1>
        <p className="text-gray-300">
          {enrollment
            ? `Agreement applies to this service location: ${formatSingleLocationAddress(enrollment.location)}`
            : 'Choose the membership tier that fits your needs'}
        </p>
      </div>

      {needsLocation && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6 text-amber-900 text-sm">
          <p className="font-semibold mb-1">Choose a service location first</p>
          <p className="mb-3">
            Service agreements are enrolled <strong>per address</strong>, not for the whole customer record.
            Open a customer’s locations and use <strong>Service agreement</strong> for the address you want.
          </p>
          <Link
            href={`/customers/${customerIdParam}/locations`}
            className="inline-flex font-semibold text-[#ED2725] hover:underline"
          >
            Go to locations →
          </Link>
        </div>
      )}

      {enrollment && enrolledTier && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mb-6 text-emerald-950 text-sm">
          <p className="font-semibold mb-1">Active plan on this address</p>
          <p>
            This service location is enrolled in the <strong>{enrolledTier}</strong> plan. That tier is highlighted below and
            can’t be selected again until the plan is removed from{' '}
            <Link href={`/customers/${enrollment.customer.id}/locations`} className="font-semibold text-[#ED2725] underline">
              Locations
            </Link>
            .
          </p>
        </div>
      )}

      {enrollment && (
        <div className="bg-white rounded-lg shadow-md border p-4 mb-6" style={{ borderColor: '#e5e5e5' }}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider mb-1" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                Customer & service location
              </p>
              <p className="text-lg font-semibold" style={{ color: '#2f2f2f' }}>{enrollment.customer.full_name}</p>
              <p className="text-sm font-medium mt-1" style={{ color: '#2f2f2f' }}>
                {formatSingleLocationAddress(enrollment.location)}
              </p>
              <p className="text-sm mt-1" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                {enrollment.customer.phone ? `${enrollment.customer.phone}` : ''}
                {enrollment.customer.phone && enrollment.customer.email ? ' • ' : ''}
                {enrollment.customer.email || ''}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              <Link
                href={`/customers/${enrollment.customer.id}`}
                className="text-sm hover:underline transition-colors"
                style={{ color: '#ED2725' }}
              >
                Customer profile →
              </Link>
              <Link
                href={`/customers/${enrollment.customer.id}/locations`}
                className="text-sm hover:underline transition-colors"
                style={{ color: '#ED2725' }}
              >
                All locations →
              </Link>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        {membershipTiers.map((tier, index) => {
          const isCurrentPlan = enrolledTier === tier.tier;
          return (
          <div
            key={tier.tier}
            className={`bg-white rounded-lg shadow-lg border overflow-hidden flex flex-col ${
              isCurrentPlan
                ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-[#1a1a1a] md:ring-offset-4 scale-[1.02] z-10'
                : 'transition-transform hover:scale-105'
            }`}
            style={{ borderColor: isCurrentPlan ? '#10b981' : '#e5e5e5' }}
          >
            <div
              className="px-6 py-4 border-b"
              style={{
                backgroundColor: index === 2 ? '#000000' : index === 1 ? '#ED2725' : '#ffffff',
                borderColor: '#e5e5e5',
              }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-lg font-bold" style={{ color: index === 0 ? '#2f2f2f' : 'white' }}>
                  {tier.tier}
                </h2>
                {isCurrentPlan && (
                  <span className="text-xs font-semibold text-white px-2 py-1 rounded bg-emerald-600 shrink-0">
                    CURRENT PLAN
                  </span>
                )}
                {!isCurrentPlan && index === 2 && (
                  <span className="text-xs font-semibold text-white px-2 py-1 rounded" style={{ backgroundColor: '#ED2725' }}>
                    POPULAR
                  </span>
                )}
              </div>
              <p className="text-sm mt-1" style={{ color: index === 0 ? '#ED2725' : 'rgba(255,255,255,0.9)' }}>
                {tier.name}
              </p>
            </div>

            <div className="px-6 py-5 flex-1 flex flex-col">
              {tier.pricing && (() => {
                const parts = tier.pricing.split(' or ');
                const firstPart = parts[0];
                const secondPart = parts[1];
                const firstMatch = firstPart.match(/^\$([\d,]+)\s+(.+)$/);
                const secondMatch = secondPart.match(/^\$([\d,]+)\s+(.+)$/);

                return (
                  <div className="text-center mb-6 py-2">
                    <div className="text-3xl md:text-4xl font-extrabold tracking-tight" style={{ color: index === 0 ? '#2f2f2f' : index === 2 ? '#000000' : '#ED2725' }}>
                      {firstMatch && (
                        <>
                          <span className="text-2xl md:text-3xl align-top" style={{ textShadow: '0 2px 4px rgba(0, 0, 0, 0.1)', verticalAlign: 'top' }}>$</span>
                          <span className="text-4xl md:text-5xl" style={{ textShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }}>{firstMatch[1]}</span>
                          <span className="text-base md:text-lg font-semibold"> {firstMatch[2]}</span>
                        </>
                      )}
                    </div>
                    <div className="text-3xl md:text-4xl font-extrabold tracking-tight mt-1" style={{ color: index === 0 ? '#2f2f2f' : index === 2 ? '#000000' : '#ED2725' }}>
                      {secondMatch && (
                        <>
                          <span className="text-sm md:text-base font-semibold">or </span>
                          <span className="text-2xl md:text-3xl align-top" style={{ textShadow: '0 2px 4px rgba(0, 0, 0, 0.1)', verticalAlign: 'top' }}>$</span>
                          <span className="text-4xl md:text-5xl" style={{ textShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }}>{secondMatch[1]}</span>
                          <span className="text-base md:text-lg font-semibold"> {secondMatch[2]}</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}

              {tier.includes && tier.includes.length > 0 && (
                <div className="mt-6 pt-6 border-t flex-1" style={{ borderColor: '#e5e5e5' }}>
                  <h3 className="text-sm font-semibold uppercase tracking-wider mb-3 text-center" style={{ color: '#2f2f2f' }}>
                    Includes
                  </h3>
                  <ul className="space-y-2">
                    {tier.includes.map((item, idx) => (
                      <li key={idx} className="text-sm flex items-start" style={{ color: '#2f2f2f' }}>
                        <Check className="w-4 h-4 mr-2 flex-shrink-0 mt-0.5" style={{ color: '#ED2725' }} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-auto pt-6 border-t pb-6" style={{ borderColor: '#e5e5e5' }}>
                {isCurrentPlan ? (
                  <div
                    className="block w-full py-3 px-4 rounded-lg font-semibold text-base text-center cursor-not-allowed select-none border-2 border-emerald-600 bg-emerald-50 text-emerald-900 flex items-center justify-center gap-2"
                    role="status"
                    aria-label={`Current plan: ${tier.tier}`}
                  >
                    <Check className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden />
                    Current plan
                  </div>
                ) : (
                  <Link
                    href={
                      locationId
                        ? `/membership/select?tier=${encodeURIComponent(tier.tier)}&locationId=${locationId}${
                            customerIdParam ? `&customerId=${encodeURIComponent(customerIdParam)}` : ''
                          }`
                        : `/membership/select?tier=${encodeURIComponent(tier.tier)}`
                    }
                    className="block w-full py-3 px-4 rounded-lg font-semibold text-base text-center transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: index === 0 ? '#e5e5e5' : index === 2 ? '#000000' : '#ED2725',
                      color: index === 0 ? '#2f2f2f' : 'white',
                    }}
                  >
                    Select {tier.tier}
                  </Link>
                )}
              </div>
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MembershipPage() {
  return (
    <Suspense fallback={
      <div className="p-4 md:p-8 max-w-7xl mx-auto">
        <div className="text-white">Loading...</div>
      </div>
    }>
      <MembershipPageContent />
    </Suspense>
  );
}
