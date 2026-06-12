'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, Trash2, Loader2, Calendar } from 'lucide-react';

interface Location {
  id: string;
  customer_id: string;
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  created_at: string;
  updated_at: string;
}

interface Customer {
  id: string;
  full_name: string;
}

export default function LocationEditPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const [locationId, setLocationId] = useState<string | null>(null);
  const [location, setLocation] = useState<Location | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    street: '',
    city: '',
    state: '',
    zip: '',
  });

  useEffect(() => {
    async function loadParams() {
      const resolvedParams = await params;
      setLocationId(resolvedParams.id);
    }
    loadParams();
  }, [params]);

  useEffect(() => {
    if (!locationId) return;

    async function fetchLocation() {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(`/api/crm/locations/${locationId}`);
        if (!response.ok) {
          if (response.status === 404) {
            setError('Location not found');
            return;
          }
          throw new Error('Failed to fetch location');
        }

        const locationData: Location = await response.json();
        setLocation(locationData);
        setFormData({
          street: locationData.street || '',
          city: locationData.city || '',
          state: locationData.state || '',
          zip: locationData.zip || '',
        });

        // Fetch customer info
        if (locationData.customer_id) {
          const customerResponse = await fetch(`/api/crm/customers?includeLocations=false&limit=10000&page=1`);
          if (customerResponse.ok) {
            const result = await customerResponse.json();
            const customerData = result.data?.find((c: Customer) => c.id === locationData.customer_id);
            if (customerData) {
              setCustomer(customerData);
            }
          }
        }
      } catch (err) {
        console.error('Error fetching location:', err);
        setError(err instanceof Error ? err.message : 'Failed to load location');
      } finally {
        setLoading(false);
      }
    }

    fetchLocation();
  }, [locationId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationId) {
      setError('Location ID is missing');
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const url = `/api/crm/locations/${locationId}`;

      const response = await fetch(url, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorData;
        try {
          errorData = JSON.parse(errorText);
        } catch {
          errorData = { error: errorText || `HTTP ${response.status}` };
        }
        throw new Error(errorData.error || `Failed to update location (${response.status})`);
      }

      const updatedLocation = await response.json();
      setLocation(updatedLocation);
      
      // Redirect back to customers list
      router.push('/customers');
    } catch (err) {
      console.error('Error saving location:', err);
      setError(err instanceof Error ? err.message : 'Failed to save location');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!locationId || !confirm('Are you sure you want to delete this location? This action cannot be undone.')) {
      return;
    }

    try {
      setDeleting(true);
      setError(null);

      const response = await fetch(`/api/crm/locations/${locationId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete location');
      }

      // Redirect back to customers list
      router.push('/customers');
    } catch (err) {
      console.error('Error deleting location:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete location');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <div className="bg-white rounded-lg shadow-md border p-8 text-center" style={{ borderColor: '#e5e5e5' }}>
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" style={{ color: '#ED2725' }} />
          <p style={{ color: '#2f2f2f' }}>Loading location...</p>
        </div>
      </div>
    );
  }

  if (error && !location) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <div className="bg-white rounded-lg shadow-md border p-4" style={{ borderColor: '#e5e5e5' }}>
          <p className="text-red-600 mb-4">{error}</p>
          <Link
            href="/customers"
            className="inline-flex items-center text-sm hover:underline transition-colors"
            style={{ color: '#ED2725' }}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Customers
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6 md:mb-8">
        <Link
          href="/customers"
          className="inline-flex items-center text-sm mb-4 hover:underline transition-colors"
          style={{ color: '#ED2725' }}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Customers
        </Link>
        <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
          {location ? 'Edit Location' : 'Add Location'}
        </h1>
        {locationId && (
          <Link
            href={`/locations/${locationId}/appointments`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-white/95 hover:text-white hover:underline"
          >
            <Calendar className="w-4 h-4 shrink-0" aria-hidden />
            Schedule appointments for this address
          </Link>
        )}
      </div>

      {/* Form Card */}
      <div className="bg-white rounded-lg shadow-md border overflow-hidden" style={{ borderColor: '#e5e5e5' }}>
        <div className="px-6 py-4 border-b" style={{ borderColor: '#e5e5e5', backgroundColor: '#f5f5f5' }}>
          <h2 className="text-lg font-semibold" style={{ color: '#2f2f2f' }}>Location Details</h2>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="px-6 py-5">
          <div className="space-y-4">
            <div>
              <label htmlFor="street" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                Street Address
              </label>
                <input
                  type="text"
                  id="street"
                  value={formData.street}
                  onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                  style={{ borderColor: '#e5e5e5' }}
                  placeholder="123 Main St"
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="city" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                  City
                </label>
                  <input
                    type="text"
                    id="city"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                    style={{ borderColor: '#e5e5e5' }}
                    placeholder="Louisville"
                  />
              </div>

              <div>
                <label htmlFor="state" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                  State
                </label>
                  <input
                    type="text"
                    id="state"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                    style={{ borderColor: '#e5e5e5' }}
                    placeholder="KY"
                    maxLength={2}
                  />
              </div>
            </div>

            <div>
              <label htmlFor="zip" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                ZIP Code
              </label>
                <input
                  type="text"
                  id="zip"
                  value={formData.zip}
                  onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                  style={{ borderColor: '#e5e5e5' }}
                  placeholder="40218"
                />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 sm:flex-none px-6 py-2 bg-[#ED2725] text-white rounded-lg hover:bg-[#c21e1c] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Location
                </>
              )}
            </button>

            {location && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 sm:flex-none px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
