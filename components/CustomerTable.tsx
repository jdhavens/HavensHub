'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import MembershipTierBadge from '@/components/MembershipTierBadge';
import { useSearchParams } from 'next/navigation';
import { ArrowUpDown, ArrowUp, ArrowDown, Search, X, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import type { Customer } from '@/lib/mockData';

type SortColumn = 'name' | 'area' | 'equipmentAge' | 'membershipTier' | 'effectiveDate';
type SortDirection = 'asc' | 'desc' | null;

export default function CustomerTable() {
  const searchParams = useSearchParams();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortColumn, setSortColumn] = useState<SortColumn | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Fetch customers from API
  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      // Add cache-busting to ensure fresh data
      const timestamp = new Date().getTime();
      const response = await fetch(`/api/customers?t=${timestamp}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({})) as {
          error?: string;
          hint?: string;
        };
        const base = errorData.error || 'Failed to fetch customers';
        throw new Error(errorData.hint ? `${base} — ${errorData.hint}` : base);
      }
      const data = await response.json();
      
      if (!data || data.length === 0) {
        setError('No customers found. Please seed the database with customer data.');
      } else {
        setCustomers(data);
        setError(null);
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to load customers. Please try again later.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Check if we have a refresh parameter (coming from enrollment)
    const refreshParam = searchParams.get('refresh');
    if (refreshParam) {
      // Small delay to ensure database has updated
      setTimeout(() => {
        fetchCustomers();
      }, 300);
    } else {
      fetchCustomers();
    }
    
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
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    
    return () => {
      window.removeEventListener('customerEnrolled', handleEnrollment);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchCustomers, searchParams]);

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      // Toggle direction: asc -> desc -> null
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else if (sortDirection === 'desc') {
        setSortColumn(null);
        setSortDirection(null);
      }
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedCustomers = useMemo(() => {
    // First, filter by search query
    let filtered = [...customers]; // Create a copy to avoid mutating the original array
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = customers.filter((customer) => {
        const nameMatch = customer.name.toLowerCase().includes(query);
        const areaMatch = customer.area.toLowerCase().includes(query);
        const tierMatch = customer.membershipTier?.toLowerCase().includes(query) || false;
        const effectiveDateMatch = customer.effectiveDate?.toLowerCase().includes(query) || false;
        const equipmentAgeMatch = customer.equipmentAge.toString().includes(query);
        
        const matches = nameMatch || areaMatch || tierMatch || effectiveDateMatch || equipmentAgeMatch;
        return matches;
      });
    }

    // Then, sort if needed
    if (!sortColumn || !sortDirection) {
      return filtered;
    }

    const sorted = [...filtered].sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortColumn) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'area':
          aValue = a.area.toLowerCase();
          bValue = b.area.toLowerCase();
          break;
        case 'equipmentAge':
          aValue = a.equipmentAge;
          bValue = b.equipmentAge;
          break;
        case 'membershipTier':
          aValue = a.membershipTier || '';
          bValue = b.membershipTier || '';
          break;
        case 'effectiveDate':
          // Parse dates for proper sorting
          aValue = a.effectiveDate ? new Date(a.effectiveDate).getTime() : 0;
          bValue = b.effectiveDate ? new Date(b.effectiveDate).getTime() : 0;
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return sorted;
  }, [customers, sortColumn, sortDirection, searchQuery]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredAndSortedCustomers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedCustomers = filteredAndSortedCustomers.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handlePrevious = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const getSortIcon = (column: SortColumn) => {
    if (sortColumn !== column) {
      return <ArrowUpDown className="w-4 h-4 ml-1 inline-block opacity-50" />;
    }
    if (sortDirection === 'asc') {
      return <ArrowUp className="w-4 h-4 ml-1 inline-block" style={{ color: '#ED2725' }} />;
    }
    if (sortDirection === 'desc') {
      return <ArrowDown className="w-4 h-4 ml-1 inline-block" style={{ color: '#ED2725' }} />;
    }
    return <ArrowUpDown className="w-4 h-4 ml-1 inline-block opacity-50" />;
  };

  return (
    <div className="w-full bg-white rounded-lg shadow-md border overflow-hidden" style={{ borderColor: '#e5e5e5' }}>
      <div className="px-4 md:px-6 py-3 md:py-4 border-b" style={{ borderColor: '#e5e5e5' }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg md:text-xl font-semibold" style={{ color: '#2f2f2f' }}>Customers</h2>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                fetchCustomers();
              }}
              disabled={loading}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Refresh customer list"
              type="button"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} style={{ color: '#2f2f2f' }} />
            </button>
          </div>
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4" style={{ color: '#2f2f2f', opacity: 0.5 }} />
            <input
              type="text"
              placeholder="Search customers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-offset-0"
              style={{
                borderColor: '#e5e5e5',
                color: '#171717',
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#ED2725';
                e.target.style.boxShadow = '0 0 0 2px rgba(237, 39, 37, 0.1)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#e5e5e5';
                e.target.style.boxShadow = 'none';
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        {searchQuery && (
          <p className="text-sm mt-2" style={{ color: '#2f2f2f', opacity: 0.7 }}>
            Showing {filteredAndSortedCustomers.length} of {customers.length} customers
          </p>
        )}
        {error && (
          <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm font-semibold" style={{ color: '#ED2725' }}>
              Error: {error}
            </p>
            <p className="text-xs mt-1" style={{ color: '#2f2f2f', opacity: 0.7 }}>
              {error.includes('fetch failed') || error.includes('ENOTFOUND') ? (
                <>
                  Usually means this machine cannot reach Supabase (offline, DNS, VPN, or wrong{' '}
                  <code className="text-xs">NEXT_PUBLIC_SUPABASE_URL</code>). Confirm the project is not paused in the
                  Supabase dashboard.
                </>
              ) : (
                <>
                  Check the browser console and server logs. If you see permission errors, run the RLS policy SQL in
                  Supabase for the <code className="text-xs">customers</code> table.
                </>
              )}
            </p>
          </div>
        )}
      </div>
      <div className="overflow-x-auto -mx-4 md:mx-0">
        <table className="w-full min-w-[800px]">
          <thead style={{ backgroundColor: '#f5f5f5' }}>
            <tr>
              <th
                className="px-4 md:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-gray-200 transition-colors select-none"
                style={{ color: '#2f2f2f' }}
                onClick={() => handleSort('name')}
              >
                <span className="flex items-center">
                  Name
                  {getSortIcon('name')}
                </span>
              </th>
              <th
                className="px-4 md:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-gray-200 transition-colors select-none"
                style={{ color: '#2f2f2f' }}
                onClick={() => handleSort('area')}
              >
                <span className="flex items-center">
                  Area
                  {getSortIcon('area')}
                </span>
              </th>
              <th
                className="px-4 md:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-gray-200 transition-colors select-none"
                style={{ color: '#2f2f2f' }}
                onClick={() => handleSort('equipmentAge')}
              >
                <span className="flex items-center">
                  Equipment Age
                  {getSortIcon('equipmentAge')}
                </span>
              </th>
              <th
                className="px-4 md:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-gray-200 transition-colors select-none"
                style={{ color: '#2f2f2f' }}
                onClick={() => handleSort('membershipTier')}
              >
                <span className="flex items-center">
                  Service Club
                  {getSortIcon('membershipTier')}
                </span>
              </th>
              <th
                className="px-4 md:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-gray-200 transition-colors select-none"
                style={{ color: '#2f2f2f' }}
                onClick={() => handleSort('effectiveDate')}
              >
                <span className="flex items-center">
                  Effective Date
                  {getSortIcon('effectiveDate')}
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y" style={{ borderColor: '#e5e5e5' }}>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 md:px-6 py-8 text-center text-sm" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                  Loading customers...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 md:px-6 py-8 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <p className="text-sm font-semibold" style={{ color: '#2f2f2f' }}>
                      No customers found in database
                    </p>
                    <p className="text-xs" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                      Please run the seed SQL script in your Supabase SQL Editor to add customer data.
                    </p>
                    <p className="text-xs" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                      File location: <code className="bg-gray-100 px-2 py-1 rounded">supabase/seed.sql</code>
                    </p>
                  </div>
                </td>
              </tr>
            ) : filteredAndSortedCustomers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 md:px-6 py-8 text-center text-sm" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                  No customers found matching your search.
                </td>
              </tr>
            ) : (
              paginatedCustomers.map((customer) => (
              <tr key={customer.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-sm font-medium">
                  <Link
                    href={`/customers/${customer.id}`}
                    className="hover:underline transition-colors"
                    style={{ color: '#ED2725' }}
                  >
                    {customer.name}
                  </Link>
                </td>
                <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-sm" style={{ color: '#2f2f2f' }}>
                  {customer.area}
                </td>
                <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-sm" style={{ color: '#2f2f2f' }}>
                  {customer.equipmentAge} {customer.equipmentAge === 1 ? 'year' : 'years'}
                </td>
                <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap">
                  {customer.membershipTier ? (
                    <MembershipTierBadge tier={customer.membershipTier} />
                  ) : (
                    <span
                      className="inline-flex items-center px-2 py-0.5 md:px-2.5 md:py-0.5 rounded-full text-xs font-medium"
                      style={{ backgroundColor: '#f5f5f5', color: '#2f2f2f' }}
                    >
                      Not a Member
                    </span>
                  )}
                </td>
                <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-sm" style={{ color: '#2f2f2f' }}>
                  {customer.membershipTier && customer.effectiveDate ? customer.effectiveDate : '-'}
                </td>
              </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      
      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-4 md:px-6 py-4 border-t flex flex-col sm:flex-row items-center justify-between gap-4" style={{ borderColor: '#e5e5e5' }}>
          <div className="text-sm" style={{ color: '#2f2f2f' }}>
            {searchQuery ? (
              <>Showing {startIndex + 1} to {Math.min(endIndex, filteredAndSortedCustomers.length)} of {filteredAndSortedCustomers.length} filtered customers (Total: {customers.length})</>
            ) : (
              <>Showing {startIndex + 1} to {Math.min(endIndex, filteredAndSortedCustomers.length)} of {customers.length} customers</>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrevious}
              disabled={currentPage === 1}
              className="p-2 rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                borderColor: '#e5e5e5',
                color: currentPage === 1 ? '#9ca3af' : '#2f2f2f',
              }}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                // Show first page, last page, current page, and pages around current
                if (
                  page === 1 ||
                  page === totalPages ||
                  (page >= currentPage - 1 && page <= currentPage + 1)
                ) {
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                        currentPage === page ? 'text-white' : ''
                      }`}
                      style={{
                        backgroundColor: currentPage === page ? '#ED2725' : 'transparent',
                        color: currentPage === page ? 'white' : '#2f2f2f',
                        border: currentPage === page ? 'none' : '1px solid #e5e5e5',
                      }}
                    >
                      {page}
                    </button>
                  );
                } else if (page === currentPage - 2 || page === currentPage + 2) {
                  return <span key={page} className="px-2" style={{ color: '#2f2f2f' }}>...</span>;
                }
                return null;
              })}
            </div>
            
            <button
              onClick={handleNext}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                borderColor: '#e5e5e5',
                color: currentPage === totalPages ? '#9ca3af' : '#2f2f2f',
              }}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
