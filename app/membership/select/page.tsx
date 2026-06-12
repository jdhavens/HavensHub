'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useRef, useState, useEffect } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { Check } from 'lucide-react';
import Link from 'next/link';
import type { MembershipEnrollmentContext } from '@/lib/crm-membership-types';
import { formatSingleLocationAddress, getActiveServicePlanTier } from '@/lib/crm-membership-types';

const membershipTiers: Record<string, {
  tier: string;
  name: string;
  pricing: string;
  includes: string[];
}> = {
  Essentials: {
    tier: 'Essentials',
    name: 'Ideal for system still under manufacturer warranty',
    pricing: '$30 per month or $300 per year',
    includes: [
      '2 maintenance visits',
      'Priority scheduling',
      '$75 Diagnostic fee (Reg $95)',
      '10% off all parts & labor',
      '10% off refrigerant',
    ],
  },
  Value: {
    tier: 'Value',
    name: 'The Family Favorite',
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
  Max: {
    tier: 'Max',
    name: 'The Total Comfort',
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
};

function MembershipSelectContent() {
  const searchParams = useSearchParams();
  const tierName = searchParams.get('tier') || 'Essentials';
  const locationId = searchParams.get('locationId');
  const [enrollment, setEnrollment] = useState<MembershipEnrollmentContext | null>(null);
  const selectedTier = membershipTiers[tierName] || membershipTiers.Essentials;
  const sigPadRef = useRef<SignatureCanvas>(null);
  const sigContainerRef = useRef<HTMLDivElement>(null);
  const [isSigned, setIsSigned] = useState(false);
  const [canvasWidth, setCanvasWidth] = useState(500);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const today = new Date();
  const effectiveDate = today.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const parts = selectedTier.pricing.split(' or ');
  const firstPart = parts[0];
  const secondPart = parts[1];
  const firstMatch = firstPart.match(/^\$([\d,]+)\s+(.+)$/);
  const secondMatch = secondPart.match(/^\$([\d,]+)\s+(.+)$/);

  const isEssentials = tierName === 'Essentials';
  const isMax = tierName === 'Max';

  const activeTier = enrollment ? getActiveServicePlanTier(enrollment.location) : null;
  /** This location is already on the tier being viewed — cannot enroll again without removing plan first */
  const alreadyEnrolledInThisTier =
    Boolean(activeTier && activeTier === selectedTier.tier);

  const handleClear = () => {
    sigPadRef.current?.clear();
    setIsSigned(false);
  };

  const handleEnd = () => {
    if (sigPadRef.current && !sigPadRef.current.isEmpty()) {
      setIsSigned(true);
    }
  };

  const handleConfirm = async () => {
    if (!isSigned) {
      setSubmitError('Please provide a signature before confirming.');
      return;
    }

    if (!locationId) {
      setSubmitError('A service location is required. Open Customers → choose a customer → Locations → Service agreement for the address you want.');
      return;
    }

    if (alreadyEnrolledInThisTier) {
      setSubmitError('This location is already enrolled in this plan.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const signatureDataUrl = sigPadRef.current?.toDataURL() || '';
      const effectiveDateFormatted = today.toISOString().split('T')[0];

      const response = await fetch(`/api/crm/locations/${locationId}/enroll`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          membershipTier: tierName,
          effectiveDate: effectiveDateFormatted,
        }),
      });

      const responseData = await response.json();

      if (!response.ok) {
        throw new Error(responseData.error || 'Failed to enroll this location');
      }

      try {
        const pdfResponse = await fetch('/api/contracts/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            customerName: enrollment?.customer.full_name || '',
            customerEmail: enrollment?.customer.email,
            customerArea: enrollment
              ? formatSingleLocationAddress(enrollment.location)
              : '',
            tierName,
            tierTagline: selectedTier.name,
            pricing: selectedTier.pricing,
            includes: selectedTier.includes,
            effectiveDate,
            signatureDataUrl,
          }),
        });

        if (pdfResponse.ok) {
          const pdfBlob = await pdfResponse.blob();
          const fileName = `service-club-contract-${enrollment?.customer.full_name?.replace(/\s+/g, '-') || 'location'}-${Date.now()}.pdf`;

          // Email PDF to customer if email is available (no automatic download to disk)
          if (enrollment?.customer.email) {
            try {
              // Convert blob to base64 for email API
              const arrayBuffer = await pdfBlob.arrayBuffer();
              const base64 = btoa(
                String.fromCharCode(...new Uint8Array(arrayBuffer))
              );

              const emailResponse = await fetch('/api/contracts/email', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  customerEmail: enrollment.customer.email,
                  customerName: enrollment.customer.full_name,
                  pdfBase64: base64,
                  pdfFileName: fileName,
                  tierName,
                }),
              });

              if (emailResponse.ok) {
                console.log('Email sent successfully to', enrollment.customer.email);
              } else {
                const emailError = await emailResponse.json().catch(() => ({}));
                console.error('Failed to send email:', emailError);
                // Don't fail the enrollment if email fails
              }
            } catch (emailError) {
              console.error('Error sending email:', emailError);
              // Don't fail the enrollment if email fails
            }
          }
        } else {
          const errorText = await pdfResponse.text();
          console.error('Failed to generate PDF:', errorText);
        }
      } catch (pdfError) {
        console.error('Error generating PDF:', pdfError);
      }

      setSubmitSuccess(true);

      window.dispatchEvent(
        new CustomEvent('locationServiceAgreementEnrolled', {
          detail: {
            locationId,
            customerId: enrollment?.customer.id,
            membershipTier: tierName,
          },
        })
      );

      setTimeout(() => {
        window.location.href = '/?refresh=' + Date.now();
      }, 2000);
    } catch (error) {
      console.error('Error enrolling location:', error);
      setSubmitError(error instanceof Error ? error.message : 'Failed to enroll. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    async function fetchEnrollment() {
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
        const custRes = await fetch(`/api/crm/customers/${location.customer_id}`, {
          cache: 'no-store',
        });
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
      } catch (error) {
        console.error('Error fetching enrollment context:', error);
        setEnrollment(null);
      }
    }
    fetchEnrollment();
  }, [locationId]);

  useEffect(() => {
    const updateCanvasSize = () => {
      if (sigContainerRef.current) {
        const width = sigContainerRef.current.offsetWidth;
        setCanvasWidth(width);
      }
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, []);

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
          {enrollment ? `Enroll this location — ${enrollment.customer.full_name}` : 'Membership Selection'}
        </h1>
        <p className="text-gray-300">
          {enrollment
            ? `Review and complete Service Club for ${formatSingleLocationAddress(enrollment.location)}`
            : 'Review your selected membership tier'}
        </p>
      </div>

      {!locationId && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6 text-amber-900 text-sm">
          <p className="font-semibold mb-1">Service location required</p>
          <p>
            Agreements are saved per <strong>service address</strong>. From{' '}
            <Link href="/customers" className="font-semibold text-[#ED2725] underline">
              Customers
            </Link>
            , open a profile → <strong>Locations & equipment</strong> → <strong>Service agreement</strong> for the address you want.
          </p>
        </div>
      )}

      {locationId && enrollment && alreadyEnrolledInThisTier && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mb-6 text-emerald-950 text-sm">
          <p className="font-semibold mb-1">Already enrolled in {selectedTier.tier}</p>
          <p className="mb-3">
            This service address already has an active <strong>{selectedTier.tier}</strong> Service Club plan. To change or
            remove it, go to{' '}
            <Link
              href={`/customers/${enrollment.customer.id}/locations`}
              className="font-semibold text-[#ED2725] underline"
            >
              customer locations
            </Link>{' '}
            or choose another tier on the{' '}
            <Link
              href={`/membership?locationId=${locationId}&customerId=${enrollment.customer.id}`}
              className="font-semibold text-[#ED2725] underline"
            >
              membership page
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
            <Link
              href={`/customers/${enrollment.customer.id}/locations`}
              className="text-sm hover:underline transition-colors"
              style={{ color: '#ED2725' }}
            >
              Locations →
            </Link>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-lg border overflow-hidden mb-6" style={{ borderColor: '#e5e5e5' }}>
        <div
          className="px-6 py-4 border-b"
          style={{
            backgroundColor: isMax ? '#000000' : isEssentials ? '#ffffff' : '#ED2725',
            borderColor: '#e5e5e5',
          }}
        >
          <h2 className="text-xl font-bold" style={{ color: isEssentials ? '#2f2f2f' : 'white' }}>
            {selectedTier.tier}
          </h2>
          <p className="text-sm mt-1" style={{ color: isEssentials ? '#ED2725' : 'rgba(255,255,255,0.9)' }}>
            {selectedTier.name}
          </p>
        </div>

        <div className="px-6 py-5">
          <div className="text-center mb-6 py-2">
            <div className="text-3xl md:text-4xl font-extrabold tracking-tight" style={{ color: isEssentials ? '#2f2f2f' : isMax ? '#000000' : '#ED2725' }}>
              {firstMatch && (
                <>
                  <span className="text-2xl md:text-3xl align-top" style={{ textShadow: '0 2px 4px rgba(0, 0, 0, 0.1)', verticalAlign: 'top' }}>$</span>
                  <span className="text-4xl md:text-5xl" style={{ textShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }}>{firstMatch[1]}</span>
                  <span className="text-base md:text-lg font-semibold"> {firstMatch[2]}</span>
                </>
              )}
            </div>
            <div className="text-3xl md:text-4xl font-extrabold tracking-tight mt-1" style={{ color: isEssentials ? '#2f2f2f' : isMax ? '#000000' : '#ED2725' }}>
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

          <div className="mt-6 pt-6 border-t" style={{ borderColor: '#e5e5e5' }}>
            <h3 className="text-sm font-semibold uppercase tracking-wider mb-3 text-center" style={{ color: '#2f2f2f' }}>
              Includes
            </h3>
            <ul className="space-y-2">
              {selectedTier.includes.map((item, idx) => (
                <li key={idx} className="text-sm flex items-start" style={{ color: '#2f2f2f' }}>
                  <Check className="w-4 h-4 mr-2 flex-shrink-0 mt-0.5" style={{ color: '#ED2725' }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md border p-6 mb-6" style={{ borderColor: '#e5e5e5' }}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider mb-1" style={{ color: '#2f2f2f' }}>
              Effective Date
            </h3>
            <p className="text-lg font-semibold" style={{ color: '#2f2f2f' }}>{effectiveDate}</p>
          </div>
        </div>
      </div>

      <div
        className={`bg-white rounded-lg shadow-md border p-4 md:p-6 mb-6 ${alreadyEnrolledInThisTier ? 'opacity-60 pointer-events-none' : ''}`}
        style={{ borderColor: '#e5e5e5' }}
        aria-hidden={alreadyEnrolledInThisTier}
      >
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-4" style={{ color: '#2f2f2f' }}>
          Signature
        </h3>
        <div className="border-2 rounded-lg overflow-hidden bg-white" style={{ borderColor: '#e5e5e5' }}>
          <div ref={sigContainerRef} className="w-full" style={{ touchAction: 'none' }}>
            <SignatureCanvas
              ref={sigPadRef}
              canvasProps={{
                width: canvasWidth,
                height: 200,
                className: 'signature-canvas',
              }}
              backgroundColor="#ffffff"
              penColor="#2f2f2f"
              onEnd={handleEnd}
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={handleClear}
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors hover:opacity-90 border"
            style={{
              backgroundColor: 'white',
              color: '#2f2f2f',
              borderColor: '#e5e5e5',
            }}
          >
            Clear Signature
          </button>
        </div>
      </div>

      {submitSuccess && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
          <p className="text-green-800 font-semibold mb-2">Enrollment successful!</p>
          <p className="text-green-700 text-sm">
            {enrollment?.customer.email ? (
              <>
                A copy of your Service Club agreement has been emailed to{' '}
                <strong>{enrollment.customer.email}</strong>.
              </>
            ) : (
              <>Your enrollment is complete.</>
            )}{' '}
            Redirecting to dashboard...
          </p>
        </div>
      )}

      {submitError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-red-800">{submitError}</p>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-4">
        <Link
          href={
            enrollment
              ? `/customers/${enrollment.customer.id}/locations`
              : locationId
                ? `/membership?locationId=${locationId}`
                : '/membership'
          }
          className="flex-1 py-3 px-4 rounded-lg font-semibold text-base text-center transition-colors hover:opacity-90 border disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'white',
            color: '#2f2f2f',
            borderColor: '#e5e5e5',
          }}
        >
          {enrollment ? 'Back to locations' : 'Back to Tiers'}
        </Link>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isSubmitting || submitSuccess || !locationId || alreadyEnrolledInThisTier}
          className="flex-1 py-3 px-4 rounded-lg font-semibold text-base transition-colors hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            backgroundColor: '#ED2725',
            color: 'white',
          }}
        >
          {alreadyEnrolledInThisTier
            ? 'Already enrolled'
            : isSubmitting
              ? 'Enrolling...'
              : submitSuccess
                ? 'Enrolled!'
                : 'Confirm Selection'}
        </button>
      </div>
    </div>
  );
}

export default function MembershipSelectPage() {
  return (
    <Suspense fallback={
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <div className="text-white">Loading...</div>
      </div>
    }>
      <MembershipSelectContent />
    </Suspense>
  );
}
