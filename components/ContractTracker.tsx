'use client';

import { useState, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Customer } from '@/lib/mockData';

export default function ContractTracker() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCustomers = useCallback(async () => {
    try {
      const timestamp = new Date().getTime();
      const response = await fetch(`/api/customers?t=${timestamp}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      });
      if (!response.ok) {
        throw new Error('Failed to fetch customers');
      }
      const data = await response.json();
      setCustomers(data);
    } catch (err) {
      console.error('Error fetching customers:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
    
    // Listen for enrollment events
    const handleEnrollment = () => {
      // Small delay to ensure database has updated
      setTimeout(() => {
        fetchCustomers();
      }, 500);
    };
    
    // Refresh when page becomes visible (user navigates back)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchCustomers();
      }
    };
    
    // Refresh on focus (user switches back to tab)
    const handleFocus = () => {
      fetchCustomers();
    };
    
    window.addEventListener('customerEnrolled', handleEnrollment);
    window.addEventListener('locationServiceAgreementEnrolled', handleEnrollment);
    window.addEventListener('locationServiceAgreementDropped', handleEnrollment);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    
    return () => {
      window.removeEventListener('customerEnrolled', handleEnrollment);
      window.removeEventListener('locationServiceAgreementEnrolled', handleEnrollment);
      window.removeEventListener('locationServiceAgreementDropped', handleEnrollment);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchCustomers]);

  const totalCustomers = customers.length;
  
  // Count customers by membership tier
  const essentialsCount = customers.filter(c => c.membershipTier === 'Essentials').length;
  const valueCount = customers.filter(c => c.membershipTier === 'Value').length;
  const maxCount = customers.filter(c => c.membershipTier === 'Max').length;
  const notMemberCount = customers.filter(c => c.membershipTier === null).length;

  const activeContracts = essentialsCount + valueCount + maxCount;
  const progressPercentage = totalCustomers > 0 ? Math.round((activeContracts / totalCustomers) * 100) : 0;

  return (
    <div className="w-full bg-white rounded-lg shadow-md p-4 md:p-6 border" style={{ borderColor: '#e5e5e5' }}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-2">
        <div className="flex items-center gap-3">
          <h2 className="text-lg md:text-xl font-semibold" style={{ color: '#2f2f2f' }}>Active Service Agreements</h2>
          <button
            onClick={fetchCustomers}
            disabled={loading}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Refresh data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} style={{ color: '#2f2f2f' }} />
          </button>
        </div>
        <span className="text-xl md:text-2xl font-bold" style={{ color: '#ED2725' }}>{activeContracts}/{totalCustomers}</span>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <p className="text-sm" style={{ color: '#2f2f2f', opacity: 0.7 }}>Loading...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Progress Bar */}
          <div className="w-full">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium" style={{ color: '#2f2f2f' }}>
                Progress
              </span>
              <span className="text-sm font-semibold" style={{ color: '#ED2725' }}>
                {progressPercentage}%
              </span>
            </div>
            <div className="w-full h-8 bg-gray-200 rounded-full overflow-hidden" style={{ backgroundColor: '#e5e5e5' }}>
              <div
                className="h-full transition-all duration-500 ease-out rounded-full flex items-center justify-center"
                style={{
                  width: `${progressPercentage}%`,
                  backgroundColor: '#ED2725',
                }}
              >
                {progressPercentage > 10 && (
                  <span className="text-xs font-semibold text-white">
                    {progressPercentage}%
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Breakdown by Tier */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t" style={{ borderColor: '#e5e5e5' }}>
            <div className="text-center">
              <div className="text-2xl md:text-3xl font-bold mb-1" style={{ color: '#2f2f2f' }}>
                {essentialsCount}
              </div>
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                Essentials
              </div>
            </div>
            <div className="text-center">
              <div className="text-2xl md:text-3xl font-bold mb-1" style={{ color: '#c53030' }}>
                {valueCount}
              </div>
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                Value
              </div>
            </div>
            <div className="text-center">
              <div className="text-2xl md:text-3xl font-bold mb-1" style={{ color: '#000000' }}>
                {maxCount}
              </div>
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                Max
              </div>
            </div>
            <div className="text-center">
              <div className="text-2xl md:text-3xl font-bold mb-1" style={{ color: '#2f2f2f', opacity: 0.5 }}>
                {notMemberCount}
              </div>
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                Not a Member
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
