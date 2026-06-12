'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import MembershipTierBadge from '@/components/MembershipTierBadge';
import {
  ArrowLeft,
  Plus,
  Edit,
  Trash2,
  MapPin,
  Loader2,
  Package,
  X,
  Save,
  Award,
  UserMinus,
  Calendar,
  ArrowRight,
} from 'lucide-react';

interface EquipmentSystem {
  id: string;
  location_id: string;
  equipment_type: string;
  brand: string;
  last_service_date: string | null;
  filter_size: string | null;
  created_at: string;
  updated_at: string;
}

interface Location {
  id: string;
  customer_id: string;
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  created_at: string;
  updated_at: string;
  /** Service Club / service agreement — stored per location */
  membership_tier?: string | null;
  effective_date?: string | null;
  club_member_status?: boolean | null;
  /** Set when removed from the service agreement plan */
  drop_date?: string | null;
  equipment_systems?: EquipmentSystem[];
}

interface Customer {
  id: string;
  full_name: string;
}

function normalizeLocation(raw: Record<string, unknown>): Location {
  const nested =
    (raw.crm_equipment_systems as EquipmentSystem[] | undefined) ??
    (raw.equipment_systems as EquipmentSystem[] | undefined);
  const { crm_equipment_systems: _a, equipment_systems: _b, ...rest } = raw;
  return {
    ...(rest as Omit<Location, 'equipment_systems'>),
    equipment_systems: Array.isArray(nested) ? nested : [],
  };
}

/** Standard equipment types for dropdown (stored in crm_equipment_systems.equipment_type) */
const EQUIPMENT_TYPE_OPTIONS = [
  'Air Conditioner',
  'Gas Furnace',
  'Electric Furnace',
  'Heat Pump',
  'Air Handler',
  'Ductless Mini-Split',
  'Package Unit',
  'Boiler',
  'Humidifier/Dehumidifier',
  'Air Purifier / UV Light',
] as const;

const EQUIPMENT_TYPE_SET = new Set<string>(EQUIPMENT_TYPE_OPTIONS);

const BRAND_OPTIONS = [
  'Carrier / Bryant',
  'Trane / American Standard',
  'Lennox',
  'Goodman / Amana',
  'Rheem / Ruud',
  'Daikin',
  'Mitsubishi',
  'York',
  'Heil',
  'TempStar',
  'Other (Please Specify)',
] as const;

const OTHER_BRAND_VALUE = 'Other (Please Specify)';
const BRAND_SET = new Set<string>(BRAND_OPTIONS);

const emptyEquipmentDraft = {
  equipment_type: '',
  brand: '',
  brand_other: '',
  last_service_date: '',
  filter_size: '',
};

function resolveBrandForSave(draft: typeof emptyEquipmentDraft): string {
  const choice = draft.brand.trim();
  if (!choice) return 'Unknown';
  if (choice === OTHER_BRAND_VALUE) {
    return draft.brand_other.trim() || 'Unknown';
  }
  return choice;
}

export default function CustomerLocationsPage({ params }: { params: Promise<{ id: string }> }) {
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    street: '',
    city: '',
    state: '',
    zip: '',
  });

  /** Location id we're adding equipment to, or null */
  const [addEquipmentForLocationId, setAddEquipmentForLocationId] = useState<string | null>(null);
  const [equipmentDraft, setEquipmentDraft] = useState({ ...emptyEquipmentDraft });
  const [savingEquipment, setSavingEquipment] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<EquipmentSystem | null>(null);
  const [deletingEquipmentId, setDeletingEquipmentId] = useState<string | null>(null);

  /** Remove-from-plan modal */
  const [unenrollTargetId, setUnenrollTargetId] = useState<string | null>(null);
  const [unenrollDropDate, setUnenrollDropDate] = useState('');
  const [unenrollingId, setUnenrollingId] = useState<string | null>(null);

  const defaultDropDateIso = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const openUnenrollModal = (locationId: string) => {
    setUnenrollTargetId(locationId);
    setUnenrollDropDate(defaultDropDateIso());
  };

  const closeUnenrollModal = () => {
    setUnenrollTargetId(null);
  };

  const handleConfirmUnenroll = async () => {
    if (!unenrollTargetId) return;
    try {
      setUnenrollingId(unenrollTargetId);
      setError(null);
      const res = await fetch(`/api/crm/locations/${unenrollTargetId}/unenroll`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dropDate: unenrollDropDate }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to remove from service agreement');
      }
      closeUnenrollModal();
      await refreshLocations();
      window.dispatchEvent(new CustomEvent('locationServiceAgreementDropped'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to remove from service agreement');
    } finally {
      setUnenrollingId(null);
    }
  };

  useEffect(() => {
    async function loadParams() {
      const resolvedParams = await params;
      setCustomerId(resolvedParams.id);
    }
    loadParams();
  }, [params]);

  const loadEquipmentForLocation = useCallback(async (locationId: string): Promise<EquipmentSystem[]> => {
    const res = await fetch(`/api/crm/locations/${locationId}/equipment`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data ?? [];
  }, []);

  const refreshLocations = useCallback(async () => {
    if (!customerId) return;
    try {
      const locationsResponse = await fetch(
        `/api/crm/locations?customerId=${customerId}&full=true`,
        { cache: 'no-store' }
      );
      if (!locationsResponse.ok) {
        const fallbackResponse = await fetch(
          `/api/crm/customers?includeLocations=true&limit=10000&page=1`,
          { cache: 'no-store' }
        );
        if (!fallbackResponse.ok) return;
        const result = await fallbackResponse.json();
        const customerData = result.data?.find(
          (c: Customer & { locations?: Record<string, unknown>[] }) => c.id === customerId
        );
        const raw = customerData?.locations ?? [];
        const withEq = await Promise.all(
          raw.map(async (loc: Record<string, unknown>) => {
            const base = normalizeLocation(loc);
            return {
              ...base,
              equipment_systems: await loadEquipmentForLocation(base.id),
            };
          })
        );
        setLocations(withEq);
        return;
      }

      const result = await locationsResponse.json();
      const raw = result.data || [];
      const withEq = await Promise.all(
        raw.map(async (loc: Record<string, unknown>) => {
          const base = normalizeLocation({ ...loc, crm_equipment_systems: [], equipment_systems: [] });
          return {
            ...base,
            equipment_systems: await loadEquipmentForLocation(base.id),
          };
        })
      );
      setLocations(withEq);
    } catch (e) {
      console.error(e);
    }
  }, [customerId, loadEquipmentForLocation]);

  useEffect(() => {
    if (!customerId) return;
    const onLocationAgreement = () => {
      refreshLocations();
    };
    window.addEventListener('locationServiceAgreementEnrolled', onLocationAgreement);
    window.addEventListener('locationServiceAgreementDropped', onLocationAgreement);
    return () => {
      window.removeEventListener('locationServiceAgreementEnrolled', onLocationAgreement);
      window.removeEventListener('locationServiceAgreementDropped', onLocationAgreement);
    };
  }, [customerId, refreshLocations]);

  useEffect(() => {
    if (!customerId) return;

    async function fetchData() {
      try {
        setLoading(true);
        setError(null);

        const customerResponse = await fetch(
          `/api/crm/customers?includeLocations=false&limit=10000&page=1`,
          { cache: 'no-store' }
        );
        if (customerResponse.ok) {
          const result = await customerResponse.json();
          const customerData = result.data?.find((c: Customer) => c.id === customerId);
          if (customerData) {
            setCustomer(customerData);
          }
        }

        await refreshLocations();
      } catch (err) {
        console.error('Error fetching data:', err);
        setError(err instanceof Error ? err.message : 'Failed to load locations');
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [customerId, refreshLocations]);

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) return;

    try {
      setSaving(true);
      setError(null);

      const response = await fetch('/api/crm/locations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customer_id: customerId,
          ...formData,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create location');
      }

      const newLocation = await response.json();
      setLocations([...locations, normalizeLocation({ ...newLocation, equipment_systems: [] })]);
      setFormData({ street: '', city: '', state: '', zip: '' });
      setShowAddForm(false);
    } catch (err) {
      console.error('Error adding location:', err);
      setError(err instanceof Error ? err.message : 'Failed to add location');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (locationId: string) => {
    if (!confirm('Are you sure you want to delete this location? All equipment at this location will be removed. This cannot be undone.')) {
      return;
    }

    try {
      setDeletingId(locationId);
      setError(null);

      const response = await fetch(`/api/crm/locations/${locationId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete location');
      }

      setLocations(locations.filter((loc) => loc.id !== locationId));
    } catch (err) {
      console.error('Error deleting location:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete location');
    } finally {
      setDeletingId(null);
    }
  };

  const openAddEquipment = (locationId: string) => {
    setAddEquipmentForLocationId(locationId);
    setEquipmentDraft({ ...emptyEquipmentDraft });
    setEditingEquipment(null);
  };

  const cancelEquipmentForm = () => {
    setAddEquipmentForLocationId(null);
    setEditingEquipment(null);
    setEquipmentDraft({ ...emptyEquipmentDraft });
  };

  const handleSaveEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetLocationId = editingEquipment?.location_id ?? addEquipmentForLocationId;
    if (!targetLocationId) return;

    try {
      setSavingEquipment(true);
      setError(null);

      const typeTrimmed = equipmentDraft.equipment_type.trim();
      if (!typeTrimmed) {
        setError('Please select an equipment type.');
        setSavingEquipment(false);
        return;
      }

      if (!equipmentDraft.brand.trim()) {
        setError('Please select a brand.');
        setSavingEquipment(false);
        return;
      }
      if (
        equipmentDraft.brand === OTHER_BRAND_VALUE &&
        !equipmentDraft.brand_other.trim()
      ) {
        setError('Please specify the brand.');
        setSavingEquipment(false);
        return;
      }

      const payload = {
        equipment_type: typeTrimmed,
        brand: resolveBrandForSave(equipmentDraft),
        last_service_date: equipmentDraft.last_service_date.trim() || null,
        filter_size: equipmentDraft.filter_size.trim() || null,
      };

      if (editingEquipment) {
        const res = await fetch(`/api/crm/equipment/${editingEquipment.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to update equipment');
        }
        const updated = await res.json();
        setLocations((prev) =>
          prev.map((loc) =>
            loc.id === targetLocationId
              ? {
                  ...loc,
                  equipment_systems: (loc.equipment_systems || []).map((eq) =>
                    eq.id === updated.id ? updated : eq
                  ),
                }
              : loc
          )
        );
      } else {
        const res = await fetch(`/api/crm/locations/${targetLocationId}/equipment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to add equipment');
        }
        const created = await res.json();
        setLocations((prev) =>
          prev.map((loc) =>
            loc.id === targetLocationId
              ? {
                  ...loc,
                  equipment_systems: [...(loc.equipment_systems || []), created],
                }
              : loc
          )
        );
      }

      cancelEquipmentForm();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to save equipment');
    } finally {
      setSavingEquipment(false);
    }
  };

  const handleDeleteEquipment = async (equipment: EquipmentSystem) => {
    if (!confirm('Remove this equipment system from the location?')) return;
    try {
      setDeletingEquipmentId(equipment.id);
      setError(null);
      const res = await fetch(`/api/crm/equipment/${equipment.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to delete equipment');
      }
      setLocations((prev) =>
        prev.map((loc) =>
          loc.id === equipment.location_id
            ? {
                ...loc,
                equipment_systems: (loc.equipment_systems || []).filter((e) => e.id !== equipment.id),
              }
            : loc
        )
      );
      if (editingEquipment?.id === equipment.id) cancelEquipmentForm();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to delete equipment');
    } finally {
      setDeletingEquipmentId(null);
    }
  };

  const startEditEquipment = (eq: EquipmentSystem) => {
    setEditingEquipment(eq);
    setAddEquipmentForLocationId(null);
    const b = (eq.brand || '').trim();
    if (!b) {
      setEquipmentDraft({
        equipment_type: eq.equipment_type,
        brand: '',
        brand_other: '',
        last_service_date: eq.last_service_date ? eq.last_service_date.slice(0, 10) : '',
        filter_size: eq.filter_size || '',
      });
    } else if (BRAND_SET.has(b)) {
      setEquipmentDraft({
        equipment_type: eq.equipment_type,
        brand: b,
        brand_other: '',
        last_service_date: eq.last_service_date ? eq.last_service_date.slice(0, 10) : '',
        filter_size: eq.filter_size || '',
      });
    } else {
      setEquipmentDraft({
        equipment_type: eq.equipment_type,
        brand: OTHER_BRAND_VALUE,
        brand_other: b,
        last_service_date: eq.last_service_date ? eq.last_service_date.slice(0, 10) : '',
        filter_size: eq.filter_size || '',
      });
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <div className="bg-white rounded-lg shadow-md border p-8 text-center" style={{ borderColor: '#e5e5e5' }}>
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" style={{ color: '#ED2725' }} />
          <p style={{ color: '#2f2f2f' }}>Loading locations...</p>
        </div>
      </div>
    );
  }

  const showEquipmentForm = addEquipmentForLocationId !== null || editingEquipment !== null;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <div className="mb-6 md:mb-8">
        <Link
          href="/customers"
          className="inline-flex items-center text-sm mb-4 hover:underline transition-colors"
          style={{ color: '#ED2725' }}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Customers
        </Link>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">Service Locations</h1>
            {customer && <p className="text-gray-300">For {customer.full_name}</p>}
          </div>
          <div className="flex gap-2">
            <Link
              href={customerId ? `/customers/${customerId}` : '/customers'}
              className="px-4 py-2 border border-white/30 text-white rounded-lg hover:bg-white/10 transition-colors text-sm"
            >
              Customer profile
            </Link>
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-4 py-2 bg-[#ED2725] text-white rounded-lg hover:bg-[#c21e1c] transition-colors flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Location
            </button>
          </div>
        </div>
      </div>

      {unenrollTargetId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unenroll-title"
        >
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 border" style={{ borderColor: '#e5e5e5' }}>
            <h2 id="unenroll-title" className="text-lg font-semibold mb-2" style={{ color: '#2f2f2f' }}>
              Remove service agreement
            </h2>
            <p className="text-sm text-gray-600 mb-4">
              This address will be removed from the Service Club plan. You can enroll again later.
            </p>
            <label htmlFor="unenroll-drop-date" className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Drop date
            </label>
            <input
              id="unenroll-drop-date"
              type="date"
              value={unenrollDropDate}
              onChange={(e) => setUnenrollDropDate(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg mb-4 text-gray-900"
              style={{ borderColor: '#e5e5e5' }}
            />
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={closeUnenrollModal}
                disabled={unenrollingId !== null}
                className="px-4 py-2 border rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                style={{ borderColor: '#e5e5e5' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmUnenroll}
                disabled={unenrollingId !== null}
                className="px-4 py-2 rounded-lg text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
              >
                {unenrollingId ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserMinus className="w-4 h-4" />}
                Remove from plan
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}

      {showAddForm && (
        <div className="bg-white rounded-lg shadow-md border mb-6 overflow-hidden" style={{ borderColor: '#e5e5e5' }}>
          <div className="px-6 py-4 border-b" style={{ borderColor: '#e5e5e5', backgroundColor: '#f5f5f5' }}>
            <h2 className="text-lg font-semibold" style={{ color: '#2f2f2f' }}>
              Add New Location
            </h2>
          </div>
          <form onSubmit={handleAddLocation} className="px-6 py-5">
            <div className="space-y-4">
              <div>
                <label htmlFor="new-street" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                  Street Address
                </label>
                <input
                  type="text"
                  id="new-street"
                  value={formData.street}
                  onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                  style={{ borderColor: '#e5e5e5' }}
                  placeholder="123 Main St"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="new-city" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                    City
                  </label>
                  <input
                    type="text"
                    id="new-city"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                    style={{ borderColor: '#e5e5e5' }}
                    placeholder="Louisville"
                  />
                </div>

                <div>
                  <label htmlFor="new-state" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                    State
                  </label>
                  <input
                    type="text"
                    id="new-state"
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
                <label htmlFor="new-zip" className="block text-sm font-medium mb-2" style={{ color: '#2f2f2f' }}>
                  ZIP Code
                </label>
                <input
                  type="text"
                  id="new-zip"
                  value={formData.zip}
                  onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] placeholder:text-gray-800 text-gray-900"
                  style={{ borderColor: '#e5e5e5' }}
                  placeholder="40218"
                />
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2 bg-[#ED2725] text-white rounded-lg hover:bg-[#c21e1c] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Add Location
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setFormData({ street: '', city: '', state: '', zip: '' });
                }}
                className="px-6 py-2 border rounded-lg hover:bg-gray-50 transition-colors text-gray-600"
                style={{ borderColor: '#e5e5e5' }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Equipment form (add / edit) */}
      {showEquipmentForm && (
        <div className="bg-white rounded-lg shadow-md border mb-6 overflow-hidden" style={{ borderColor: '#e5e5e5' }}>
          <div className="px-6 py-4 border-b flex justify-between items-center" style={{ borderColor: '#e5e5e5', backgroundColor: '#f5f5f5' }}>
            <h2 className="text-lg font-semibold flex items-center gap-2" style={{ color: '#2f2f2f' }}>
              <Package className="w-5 h-5" style={{ color: '#ED2725' }} />
              {editingEquipment ? 'Edit equipment' : 'Add equipment system'}
            </h2>
            <button type="button" onClick={cancelEquipmentForm} className="p-1 rounded hover:bg-gray-200">
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSaveEquipment} className="px-6 py-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="equipment-type" className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                  Equipment type
                </label>
                <select
                  id="equipment-type"
                  value={equipmentDraft.equipment_type}
                  onChange={(e) => setEquipmentDraft({ ...equipmentDraft, equipment_type: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 bg-white"
                  style={{ borderColor: '#e5e5e5', color: '#171717' }}
                  required
                >
                  <option value="" disabled>
                    Select equipment type…
                  </option>
                  {EQUIPMENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  {equipmentDraft.equipment_type &&
                    !EQUIPMENT_TYPE_SET.has(equipmentDraft.equipment_type) && (
                      <option value={equipmentDraft.equipment_type}>
                        {equipmentDraft.equipment_type} (other)
                      </option>
                    )}
                </select>
              </div>
              <div>
                <label htmlFor="equipment-brand" className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                  Brand
                </label>
                <select
                  id="equipment-brand"
                  value={equipmentDraft.brand}
                  onChange={(e) =>
                    setEquipmentDraft({
                      ...equipmentDraft,
                      brand: e.target.value,
                      brand_other:
                        e.target.value === OTHER_BRAND_VALUE ? equipmentDraft.brand_other : '',
                    })
                  }
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 bg-white"
                  style={{ borderColor: '#e5e5e5', color: '#171717' }}
                  required
                >
                  <option value="" disabled>
                    Select brand…
                  </option>
                  {BRAND_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  {equipmentDraft.brand &&
                    !BRAND_SET.has(equipmentDraft.brand) &&
                    equipmentDraft.brand !== OTHER_BRAND_VALUE && (
                      <option value={equipmentDraft.brand}>
                        {equipmentDraft.brand} (saved)
                      </option>
                    )}
                </select>
                {equipmentDraft.brand === OTHER_BRAND_VALUE && (
                  <div className="mt-3">
                    <label htmlFor="equipment-brand-other" className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                      Specify brand
                    </label>
                    <input
                      id="equipment-brand-other"
                      type="text"
                      value={equipmentDraft.brand_other}
                      onChange={(e) =>
                        setEquipmentDraft({ ...equipmentDraft, brand_other: e.target.value })
                      }
                      className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 placeholder:text-gray-700"
                      style={{ borderColor: '#e5e5e5' }}
                      placeholder="Enter manufacturer or brand name"
                      autoComplete="off"
                      required
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                  Last service date
                </label>
                <input
                  type="date"
                  value={equipmentDraft.last_service_date}
                  onChange={(e) => setEquipmentDraft({ ...equipmentDraft, last_service_date: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900"
                  style={{ borderColor: '#e5e5e5' }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
                  Filter size
                </label>
                <input
                  type="text"
                  value={equipmentDraft.filter_size}
                  onChange={(e) => setEquipmentDraft({ ...equipmentDraft, filter_size: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 placeholder:text-gray-700"
                  style={{ borderColor: '#e5e5e5' }}
                  placeholder="e.g. 16x25x1"
                />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={savingEquipment}
                className="px-6 py-2 bg-[#ED2725] text-white rounded-lg hover:bg-[#c21e1c] transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {savingEquipment ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {editingEquipment ? 'Save changes' : 'Add equipment'}
              </button>
              <button type="button" onClick={cancelEquipmentForm} className="px-6 py-2 border rounded-lg" style={{ borderColor: '#e5e5e5' }}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-md border overflow-hidden" style={{ borderColor: '#e5e5e5' }}>
        <div
          className="px-6 py-4 border-b flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          style={{ borderColor: '#e5e5e5', backgroundColor: '#f5f5f5' }}
        >
          <h2 className="text-lg font-semibold" style={{ color: '#2f2f2f' }}>
            {locations.length} {locations.length === 1 ? 'Location' : 'Locations'}
          </h2>
          {locations.length > 0 && (
            <Link
              href={
                locations.length === 1
                  ? `/locations/${locations[0].id}/appointments`
                  : '/appointments'
              }
              className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-colors hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#ED2725] focus:ring-offset-2"
              style={{ backgroundColor: '#ED2725' }}
            >
              <Calendar className="w-4 h-4 shrink-0 opacity-95" aria-hidden />
              {locations.length === 1 ? (
                <>
                  Schedule &amp; view
                  <ArrowRight className="w-4 h-4 shrink-0 opacity-95" aria-hidden />
                </>
              ) : (
                <>
                  Team calendar
                  <ArrowRight className="w-4 h-4 shrink-0 opacity-95" aria-hidden />
                </>
              )}
            </Link>
          )}
        </div>

        {locations.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">No locations added yet</p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="px-4 py-2 bg-[#ED2725] text-white rounded-lg hover:bg-[#c21e1c] transition-colors flex items-center gap-2 mx-auto"
            >
              <Plus className="w-4 h-4" />
              Add First Location
            </button>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: '#e5e5e5' }}>
            {locations.map((location) => (
              <div key={location.id} className="px-6 py-5 hover:bg-gray-50/50 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-3">
                      <MapPin className="w-5 h-5 text-gray-400 mt-0.5 flex-shrink-0" />
                      <div>
                        {location.street && (
                          <div className="font-medium text-gray-900 mb-1">{location.street}</div>
                        )}
                        <div className="text-sm text-gray-600">
                          {[location.city, location.state, location.zip].filter(Boolean).join(', ')}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          Added {new Date(location.created_at).toLocaleDateString()}
                        </div>
                        <div className="mt-2">
                          <Link
                            href={`/locations/${location.id}/appointments`}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#ED2725] hover:underline"
                          >
                            <Calendar className="w-4 h-4 shrink-0" aria-hidden />
                            Schedule appointments
                            <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden />
                          </Link>
                        </div>

                        {/* Service agreement (per address) */}
                        <div className="mt-3 pt-3 border-t border-gray-100">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <Award className="w-4 h-4 text-amber-600 flex-shrink-0" />
                            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                              Service agreement
                            </span>
                            {location.club_member_status === true ? (
                              <span className="inline-flex flex-wrap items-center gap-2 text-gray-800">
                                {location.membership_tier && (
                                  <MembershipTierBadge tier={location.membership_tier} />
                                )}
                                {location.effective_date && (
                                  <span className="text-gray-600 text-sm">
                                    {location.membership_tier ? '· ' : ''}
                                    Effective{' '}
                                    {new Date(location.effective_date).toLocaleDateString()}
                                  </span>
                                )}
                              </span>
                            ) : location.drop_date ? (
                              <span className="text-gray-600">
                                Removed{' '}
                                {new Date(location.drop_date).toLocaleDateString()}
                              </span>
                            ) : (
                              <span className="text-gray-400">Not enrolled</span>
                            )}
                            {customerId && (
                              <span className="ml-auto flex flex-wrap items-center gap-2 justify-end">
                                {location.club_member_status === true && (
                                  <button
                                    type="button"
                                    onClick={() => openUnenrollModal(location.id)}
                                    className="text-sm font-medium text-red-700 hover:underline"
                                  >
                                    Remove from plan
                                  </button>
                                )}
                                <Link
                                  href={`/membership?locationId=${location.id}&customerId=${customerId}`}
                                  className="text-sm font-medium text-[#ED2725] hover:underline"
                                >
                                  {location.club_member_status === true
                                    ? 'View / change'
                                    : 'Enroll'}
                                </Link>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Equipment systems */}
                    <div className="mt-4 ml-8 pl-1 border-l-2" style={{ borderColor: '#e5e5e5' }}>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                          <Package className="w-3.5 h-3.5" />
                          Equipment
                        </span>
                        <button
                          type="button"
                          onClick={() => openAddEquipment(location.id)}
                          className="text-xs font-medium px-2 py-1 rounded bg-[#ED2725]/10 text-[#ED2725] hover:bg-[#ED2725]/20"
                        >
                          + Add equipment
                        </button>
                      </div>
                      {(location.equipment_systems?.length ?? 0) === 0 ? (
                        <p className="text-sm text-gray-400">No equipment recorded for this location.</p>
                      ) : (
                        <ul className="space-y-2">
                          {(location.equipment_systems || []).map((eq) => (
                            <li
                              key={eq.id}
                              className="text-sm bg-gray-50 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div>
                                <span className="font-medium text-gray-900">{eq.equipment_type}</span>
                                <span className="text-gray-500"> · {eq.brand}</span>
                                {eq.last_service_date && (
                                  <span className="text-gray-500 text-xs block mt-0.5">
                                    Last service: {new Date(eq.last_service_date).toLocaleDateString()}
                                  </span>
                                )}
                                {eq.filter_size && (
                                  <span className="text-gray-500 text-xs block">Filter: {eq.filter_size}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEditEquipment(eq)}
                                  className="p-1.5 text-gray-600 hover:text-[#ED2725] hover:bg-white rounded"
                                  title="Edit"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEquipment(eq)}
                                  disabled={deletingEquipmentId === eq.id}
                                  className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded disabled:opacity-50"
                                  title="Remove"
                                >
                                  {deletingEquipmentId === eq.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Link
                      href={`/locations/${location.id}/appointments`}
                      className="p-2 text-gray-600 hover:text-[#ED2725] hover:bg-gray-100 rounded transition-colors"
                      title="Schedule appointments for this address"
                    >
                      <Calendar className="w-4 h-4" />
                    </Link>
                    <Link
                      href={`/locations/${location.id}`}
                      className="p-2 text-gray-600 hover:text-[#ED2725] hover:bg-gray-100 rounded transition-colors"
                      title="Edit location"
                    >
                      <Edit className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(location.id)}
                      disabled={deletingId === location.id}
                      className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Delete location"
                    >
                      {deletingId === location.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
