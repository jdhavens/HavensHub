'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowUpDown, ArrowUp, ArrowDown, Search, X, ChevronLeft, ChevronRight, RefreshCw, MapPin, Phone, UserPlus, Loader2, Mail } from 'lucide-react';

interface CRMCustomer {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  club_member_status: boolean;
  created_at: string;
  updated_at: string;
  locations?: CRMLocation[];
}

interface CRMLocation {
  id: string;
  customer_id: string;
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  created_at: string;
  updated_at: string;
}

type SortColumn = 'full_name' | 'phone' | 'email' | 'city' | 'state' | 'zip' | 'created_at';
interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function CRMCustomerTable() {
  const [customers, setCustomers] = useState<CRMCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [sortColumn, setSortColumn] = useState<SortColumn>('full_name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInputValue, setSearchInputValue] = useState(''); // Local state for input field
  const [filterCity, setFilterCity] = useState('');
  const [uniqueCities, setUniqueCities] = useState<string[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [newCustomer, setNewCustomer] = useState({
    full_name: '',
    phone: '',
    email: '',
  });
  const itemsPerPage = 20;

  const fetchCustomers = useCallback(async (page: number = 1) => {
    try {
      setLoading(true);
      setError(null);

      // Build query parameters
      const params = new URLSearchParams({
        includeLocations: 'true',
        page: page.toString(),
        limit: itemsPerPage.toString(),
        sortColumn: sortColumn,
        sortDirection: sortDirection,
      });

      if (searchQuery) {
        params.append('search', searchQuery);
      }
      if (filterCity) {
        params.append('filterCity', filterCity);
      }

      // Add cache-busting
      params.append('t', new Date().getTime().toString());

      const response = await fetch(`/api/crm/customers?${params.toString()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      });

      if (!response.ok) {
        let errorMessage = `Failed to fetch customers (${response.status})`;
        let errorText = '';
        
        // Try to read error response
        try {
          errorText = await response.text();
          if (errorText) {
            try {
              const errorData = JSON.parse(errorText);
              errorMessage = errorData.error || errorData.details || errorMessage;
            } catch {
              // Not JSON
              if (errorText.length > 0) {
                errorMessage = errorText.substring(0, 300);
              }
            }
          }
        } catch {
          // Couldn't read response
        }
        
        setError(errorMessage);
        throw new Error(errorMessage);
      }

      const result = await response.json();

      if (!result.data || result.data.length === 0) {
        setCustomers([]);
        setPagination(result.pagination || {
          page: 1,
          limit: itemsPerPage,
          total: 0,
          totalPages: 0,
        });
        setError(null); // Don't set error for "no results" - show table with message instead
      } else {
        setCustomers(result.data);
        setPagination(result.pagination || {
          page: 1,
          limit: itemsPerPage,
          total: 0,
          totalPages: 0,
        });
        setError(null);
      }
    } catch (err) {
      console.error('Error fetching CRM customers:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to load customers. Please try again later.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [sortColumn, sortDirection, searchQuery, filterCity, itemsPerPage]);

  // Fetch unique cities for filters (fetch once on mount)
  const fetchFilterOptions = useCallback(async () => {
    try {
      // Use dedicated filter options endpoint (much more efficient)
      const response = await fetch('/api/crm/locations/filter-options', {
        cache: 'no-store',
      });
      
      if (response.ok) {
        const result = await response.json();
        setUniqueCities(result.cities || []);
      } else {
        console.error('Failed to fetch filter options:', response.statusText);
        // Set empty array on error to prevent UI issues
        setUniqueCities([]);
      }
    } catch (err) {
      console.error('Error fetching filter options:', err);
      // Set empty array on error to prevent UI issues
      setUniqueCities([]);
    }
  }, []);

  // Fetch when page, sort, filters, or search changes. fetchCustomers updates when searchQuery/filter
  // change, so the effect runs after handleSearchSubmit updates state (no stale closure).
  useEffect(() => {
    fetchCustomers(pagination.page);
  }, [pagination.page, fetchCustomers]);

  // Fetch filter options on mount
  useEffect(() => {
    fetchFilterOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle search input changes (only updates local state, doesn't trigger search)
  const handleSearchInputChange = (value: string) => {
    setSearchInputValue(value);
  };
  
  // Handle search submission (Search button / Enter)
  const handleSearchSubmit = () => {
    setSearchQuery(searchInputValue);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleCityFilterChange = (value: string) => {
    setFilterCity(value);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  // Handle sort - reset to page 1 and update sort
  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortDirection('asc');
      }
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  // Get sort icon
  const getSortIcon = (column: SortColumn) => {
    if (sortColumn !== column) {
      return <ArrowUpDown className="w-4 h-4 ml-1" />;
    }
    if (sortDirection === 'asc') {
      return <ArrowUp className="w-4 h-4 ml-1" />;
    }
    return <ArrowDown className="w-4 h-4 ml-1" />;
  };

  // Clear all filters
  const clearFilters = () => {
    setSearchQuery('');
    setSearchInputValue('');
    setFilterCity('');
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const hasActiveFilters = searchQuery || filterCity;

  // Handle add customer
  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch('/api/crm/customers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: newCustomer.full_name,
          phone: newCustomer.phone || null,
          email: newCustomer.email || null,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create customer');
      }

      const createdCustomer = await response.json();
      
      // Reset form
      setNewCustomer({ full_name: '', phone: '', email: '' });
      setShowAddModal(false);
      
      // Refresh customers list
      fetchCustomers(1);
    } catch (err) {
      console.error('Error creating customer:', err);
      setSubmitError(err instanceof Error ? err.message : 'Failed to create customer');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-md border p-8 text-center" style={{ borderColor: '#e5e5e5' }}>
        <p style={{ color: '#2f2f2f' }}>Loading customers...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-md border p-4" style={{ borderColor: '#e5e5e5' }}>
        <div className="flex items-center justify-between mb-4">
          <p className="text-red-600">{error}</p>
          <button
            onClick={() => fetchCustomers(pagination.page)}
            disabled={loading}
            className="px-4 py-2 bg-[#ED2725] text-white rounded hover:bg-[#c21e1c] transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md border" style={{ borderColor: '#e5e5e5' }}>
      {/* Header with search and filters */}
      <div className="p-4 border-b" style={{ borderColor: '#e5e5e5' }}>
        <div className="flex flex-col md:flex-row gap-4 mb-4">
          {/* Search */}
          <div className="flex-1 flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search by name, phone, or address..."
                value={searchInputValue}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearchSubmit();
                  }
                }}
                className="w-full pl-10 pr-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 placeholder:text-gray-800"
                style={{ borderColor: '#e5e5e5' }}
              />
            </div>
            <button
              type="button"
              onClick={handleSearchSubmit}
              className="px-6 py-2 bg-[#ED2725] text-white rounded hover:bg-[#c21e1c] transition-colors flex items-center gap-2"
            >
              <Search className="w-4 h-4" />
              Search
            </button>
          </div>

          {/* City Filter */}
          <select
            value={filterCity}
            onChange={(e) => handleCityFilterChange(e.target.value)}
            className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 bg-white"
            style={{ borderColor: '#e5e5e5' }}
          >
            <option value="">All Cities</option>
            {uniqueCities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="px-4 py-2 text-gray-600 hover:text-[#ED2725] transition-colors flex items-center gap-2"
            >
              <X className="w-4 h-4" />
              Clear
            </button>
          )}

          {/* Add Customer Button */}
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-[#ED2725] text-white rounded hover:bg-[#c21e1c] transition-colors flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            Add Customer
          </button>

          {/* Refresh Button */}
          <button
            onClick={() => fetchCustomers(pagination.page)}
            disabled={loading}
            className="px-4 py-2 bg-[#2f2f2f] text-white rounded hover:bg-[#1a1a1a] transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Results count */}
        <div className="text-sm text-gray-600">
          Showing {((pagination.page - 1) * itemsPerPage) + 1} - {Math.min(pagination.page * itemsPerPage, pagination.total)} of {pagination.total} customers
          {hasActiveFilters && ' (filtered)'}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b" style={{ borderColor: '#e5e5e5' }}>
              <th
                className="px-4 py-3 text-left text-sm font-semibold cursor-pointer hover:bg-gray-100 transition-colors"
                style={{ color: '#1a1a1a' }}
                onClick={() => handleSort('full_name')}
              >
                <div className="flex items-center">
                  Name
                  {getSortIcon('full_name')}
                </div>
              </th>
              <th
                className="px-4 py-3 text-left text-sm font-semibold cursor-pointer hover:bg-gray-100 transition-colors"
                style={{ color: '#1a1a1a' }}
                onClick={() => handleSort('phone')}
              >
                <div className="flex items-center">
                  Phone
                  {getSortIcon('phone')}
                </div>
              </th>
              <th
                className="px-4 py-3 text-left text-sm font-semibold cursor-pointer hover:bg-gray-100 transition-colors"
                style={{ color: '#1a1a1a' }}
                onClick={() => handleSort('email')}
              >
                <div className="flex items-center">
                  Email
                  {getSortIcon('email')}
                </div>
              </th>
              <th
                className="px-4 py-3 text-left text-sm font-semibold cursor-pointer hover:bg-gray-100 transition-colors"
                style={{ color: '#1a1a1a' }}
                onClick={() => handleSort('city')}
              >
                <div className="flex items-center">
                  Location
                  {getSortIcon('city')}
                </div>
              </th>
              <th className="px-4 py-3 text-left text-sm font-semibold" style={{ color: '#1a1a1a' }}>Locations</th>
              <th
                className="px-4 py-3 text-left text-sm font-semibold cursor-pointer hover:bg-gray-100 transition-colors"
                style={{ color: '#1a1a1a' }}
                onClick={() => handleSort('created_at')}
              >
                <div className="flex items-center">
                  Created
                  {getSortIcon('created_at')}
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center">
                  {loading ? (
                    <span className="text-gray-500">Loading...</span>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <p className="text-gray-500">No customers found</p>
                      {hasActiveFilters && (
                        <p className="text-sm text-gray-400">
                          Try adjusting your search criteria or filters above
                        </p>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              customers.map((customer) => {
                const primaryLocation = customer.locations?.[0];
                const locationCount = customer.locations?.length || 0;

                return (
                  <tr
                    key={customer.id}
                    className="border-b hover:bg-gray-50 transition-colors"
                    style={{ borderColor: '#e5e5e5' }}
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/customers/${customer.id}`}
                        className="font-medium text-[#2f2f2f] hover:text-[#ED2725] transition-colors"
                      >
                        {customer.full_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {customer.phone ? (
                        <div className="flex items-center gap-2 text-gray-700">
                          <Phone className="w-4 h-4" />
                          {customer.phone}
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {customer.email ? (
                        <div className="flex items-center gap-2 text-gray-700">
                          <Mail className="w-4 h-4" />
                          {customer.email}
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {primaryLocation ? (
                        <div className="flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                          <div className="text-sm">
                            {primaryLocation.street && (
                              <div className="text-gray-900">{primaryLocation.street}</div>
                            )}
                            <div className="text-gray-600">
                              {[
                                primaryLocation.city,
                                primaryLocation.state,
                                primaryLocation.zip,
                              ]
                                .filter(Boolean)
                                .join(', ')}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-400">No location</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/customers/${customer.id}/locations`}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 hover:bg-[#ED2725] hover:text-white transition-colors cursor-pointer"
                      >
                        {locationCount} {locationCount === 1 ? 'location' : 'locations'}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {new Date(customer.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="p-4 border-t flex flex-col sm:flex-row items-center justify-between gap-4" style={{ borderColor: '#e5e5e5' }}>
          <div className="text-sm text-gray-600">
            Showing {((pagination.page - 1) * itemsPerPage) + 1} - {Math.min(pagination.page * itemsPerPage, pagination.total)} of {pagination.total} customers
          </div>
          <div className="flex items-center gap-2">
            {/* First Page */}
            <button
              onClick={() => {
                setPagination(prev => ({ ...prev, page: 1 }));
                fetchCustomers(1);
              }}
              disabled={pagination.page === 1}
              className="px-3 py-2 border rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
              style={{ borderColor: '#e5e5e5' }}
              title="First page"
            >
              First
            </button>

            {/* Previous Page */}
            <button
              onClick={() => {
                const newPage = Math.max(1, pagination.page - 1);
                setPagination(prev => ({ ...prev, page: newPage }));
                fetchCustomers(newPage);
              }}
              disabled={pagination.page === 1}
              className="p-2 border rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              style={{ borderColor: '#e5e5e5' }}
              title="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Page Numbers */}
            <div className="flex items-center gap-1">
              {(() => {
                const pages: (number | string)[] = [];
                const maxVisiblePages = 7;
                const currentPage = pagination.page;
                const totalPages = pagination.totalPages;
                let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
                let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

                // Adjust start if we're near the end
                if (endPage - startPage < maxVisiblePages - 1) {
                  startPage = Math.max(1, endPage - maxVisiblePages + 1);
                }

                // Add first page and ellipsis if needed
                if (startPage > 1) {
                  pages.push(1);
                  if (startPage > 2) {
                    pages.push('...');
                  }
                }

                // Add visible page numbers
                for (let i = startPage; i <= endPage; i++) {
                  pages.push(i);
                }

                // Add last page and ellipsis if needed
                if (endPage < totalPages) {
                  if (endPage < totalPages - 1) {
                    pages.push('...');
                  }
                  pages.push(totalPages);
                }

                return pages.map((page, index) => {
                  if (page === '...') {
                    return (
                      <span key={`ellipsis-${index}`} className="px-2 text-gray-400">
                        ...
                      </span>
                    );
                  }

                  const pageNum = page as number;
                  const isActive = pageNum === currentPage;

                  return (
                    <button
                      key={pageNum}
                      onClick={() => {
                        setPagination(prev => ({ ...prev, page: pageNum }));
                        fetchCustomers(pageNum);
                      }}
                      className={`px-3 py-1 text-sm border rounded transition-colors ${
                        isActive
                          ? 'bg-[#ED2725] text-white border-[#ED2725]'
                          : 'hover:bg-gray-50 border-gray-300'
                      }`}
                      style={isActive ? {} : { borderColor: '#e5e5e5' }}
                    >
                      {pageNum}
                    </button>
                  );
                });
              })()}
            </div>

            {/* Next Page */}
            <button
              onClick={() => {
                const newPage = Math.min(pagination.totalPages, pagination.page + 1);
                setPagination(prev => ({ ...prev, page: newPage }));
                fetchCustomers(newPage);
              }}
              disabled={pagination.page === pagination.totalPages}
              className="p-2 border rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              style={{ borderColor: '#e5e5e5' }}
              title="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Last Page */}
            <button
              onClick={() => {
                setPagination(prev => ({ ...prev, page: prev.totalPages }));
                fetchCustomers(pagination.totalPages);
              }}
              disabled={pagination.page === pagination.totalPages}
              className="px-3 py-2 border rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
              style={{ borderColor: '#e5e5e5' }}
              title="Last page"
            >
              Last
            </button>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto" style={{ borderColor: '#e5e5e5' }}>
            <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: '#e5e5e5', backgroundColor: '#f5f5f5' }}>
              <h2 className="text-lg font-semibold" style={{ color: '#2f2f2f' }}>Add New Customer</h2>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewCustomer({ full_name: '', phone: '', email: '' });
                  setSubmitError(null);
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomer} className="px-6 py-5">
              {submitError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded">
                  <p className="text-sm text-red-600">{submitError}</p>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label htmlFor="full_name" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="full_name"
                    required
                    value={newCustomer.full_name}
                    onChange={(e) => setNewCustomer({ ...newCustomer, full_name: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                    style={{ borderColor: '#e5e5e5' }}
                    placeholder="John Doe"
                  />
                </div>

                <div>
                  <label htmlFor="phone" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    value={newCustomer.phone}
                    onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                    style={{ borderColor: '#e5e5e5' }}
                    placeholder="(502) 555-1234"
                  />
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                    Email Address
                  </label>
                  <input
                    type="email"
                    id="email"
                    value={newCustomer.email}
                    onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                    style={{ borderColor: '#e5e5e5' }}
                    placeholder="john.doe@example.com"
                  />
                </div>
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-6 py-2 bg-[#ED2725] text-white rounded-lg hover:bg-[#c21e1c] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Adding...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Add Customer
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setNewCustomer({ full_name: '', phone: '', email: '' });
                    setSubmitError(null);
                  }}
                  className="px-6 py-2 border rounded-lg hover:bg-gray-50 transition-colors text-gray-600"
                  style={{ borderColor: '#e5e5e5' }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
