'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, X, Loader2, Phone, Mail, User, MapPin } from 'lucide-react';

interface CRMCustomer {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  club_member_status: boolean;
  created_at: string;
  updated_at: string;
}

export default function CustomerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customer, setCustomer] = useState<CRMCustomer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    email: '',
  });

  // Resolve params
  useEffect(() => {
    params.then((p) => setCustomerId(p.id));
  }, [params]);

  // Fetch customer data
  useEffect(() => {
    if (!customerId) return;

    const fetchCustomer = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(`/api/crm/customers/${customerId}`, {
          cache: 'no-store',
        });

        if (!response.ok) {
          if (response.status === 404) {
            setError('Customer not found');
            return;
          }
          throw new Error('Failed to fetch customer');
        }

        const data = await response.json();
        setCustomer(data);
        setFormData({
          full_name: data.full_name || '',
          phone: data.phone || '',
          email: data.email || '',
        });
      } catch (err) {
        console.error('Error fetching customer:', err);
        setError(err instanceof Error ? err.message : 'Failed to load customer');
      } finally {
        setLoading(false);
      }
    };

    fetchCustomer();
  }, [customerId]);

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setSaveError(null);
  };

  const handleSave = async () => {
    if (!customerId) return;

    try {
      setIsSaving(true);
      setSaveError(null);

      const response = await fetch(`/api/crm/customers/${customerId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: formData.full_name.trim(),
          phone: formData.phone.trim() || null,
          email: formData.email.trim() || null,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to update customer');
      }

      const updatedCustomer = await response.json();
      setCustomer(updatedCustomer);
      setIsEditing(false);
      
      // Refresh the customers list by navigating back
      router.refresh();
    } catch (err) {
      console.error('Error updating customer:', err);
      setSaveError(err instanceof Error ? err.message : 'Failed to update customer');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (customer) {
      setFormData({
        full_name: customer.full_name || '',
        phone: customer.phone || '',
        email: customer.email || '',
      });
    }
    setIsEditing(false);
    setSaveError(null);
  };

  if (loading) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <div className="bg-white rounded-lg shadow-md border p-8 text-center" style={{ borderColor: '#e5e5e5' }}>
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" style={{ color: '#ED2725' }} />
          <p style={{ color: '#2f2f2f' }}>Loading customer...</p>
        </div>
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <div className="bg-white rounded-lg shadow-md border p-8 text-center" style={{ borderColor: '#e5e5e5' }}>
          <p className="text-red-600 mb-4">{error || 'Customer not found'}</p>
          <Link
            href="/customers"
            className="inline-flex items-center px-4 py-2 bg-[#ED2725] text-white rounded hover:bg-[#c21e1c] transition-colors"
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
        <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">{customer.full_name}</h1>
        <p className="text-gray-300">Customer Profile</p>
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/customers/${customer.id}/locations`}
              className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold border border-white/30 text-white transition-colors hover:bg-white/10 gap-2"
            >
              <MapPin className="w-4 h-4" />
              Locations & service agreements
            </Link>
          </div>
          <p className="text-sm text-gray-400 max-w-xl">
            Enroll Service Club <strong className="text-gray-300">per service address</strong> — open locations and use &quot;Service agreement&quot; on each property.
          </p>
        </div>
      </div>

      {/* Customer Details Card */}
      <div className="bg-white rounded-lg shadow-md border overflow-hidden" style={{ borderColor: '#e5e5e5' }}>
        <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: '#e5e5e5', backgroundColor: '#f5f5f5' }}>
          <h2 className="text-lg font-semibold" style={{ color: '#2f2f2f' }}>Customer Information</h2>
          {!isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 bg-[#ED2725] text-white rounded hover:bg-[#c21e1c] transition-colors flex items-center gap-2 text-sm"
            >
              <User className="w-4 h-4" />
              Edit
            </button>
          )}
        </div>

        {saveError && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded">
            <p className="text-sm text-red-600">{saveError}</p>
          </div>
        )}

        <div className="px-6 py-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Full Name */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider block mb-2" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                Full Name <span className="text-red-500">*</span>
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => handleInputChange('full_name', e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                  style={{ borderColor: '#e5e5e5' }}
                  placeholder="John Doe"
                  required
                />
              ) : (
                <p className="text-base font-medium" style={{ color: '#2f2f2f' }}>{customer.full_name}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider block mb-2" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                Phone Number
              </label>
              {isEditing ? (
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                    style={{ borderColor: '#e5e5e5' }}
                    placeholder="(502) 555-1234"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {customer.phone ? (
                    <>
                      <Phone className="w-4 h-4 text-gray-400" />
                      <p className="text-base font-medium" style={{ color: '#2f2f2f' }}>{customer.phone}</p>
                    </>
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </div>
              )}
            </div>

            {/* Email */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider block mb-2" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                Email Address
              </label>
              {isEditing ? (
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                    style={{ borderColor: '#e5e5e5' }}
                    placeholder="john.doe@example.com"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {customer.email ? (
                    <>
                      <Mail className="w-4 h-4 text-gray-400" />
                      <p className="text-base font-medium" style={{ color: '#2f2f2f' }}>{customer.email}</p>
                    </>
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </div>
              )}
            </div>

            {/* Created At */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider block mb-2" style={{ color: '#2f2f2f', opacity: 0.7 }}>
                Created At
              </label>
              <p className="text-base font-medium" style={{ color: '#2f2f2f' }}>
                {new Date(customer.created_at).toLocaleDateString()} {new Date(customer.created_at).toLocaleTimeString()}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          {isEditing && (
            <div className="mt-6 flex gap-3 pt-6 border-t" style={{ borderColor: '#e5e5e5' }}>
              <button
                onClick={handleSave}
                disabled={isSaving || !formData.full_name.trim()}
                className="px-6 py-2 bg-[#ED2725] text-white rounded-lg hover:bg-[#c21e1c] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </button>
              <button
                onClick={handleCancel}
                disabled={isSaving}
                className="px-6 py-2 border rounded-lg hover:bg-gray-50 transition-colors text-gray-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                style={{ borderColor: '#e5e5e5' }}
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
