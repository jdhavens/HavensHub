'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SetupPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, fullName, phone }),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.details || result.error || 'Failed to create initial admin');
      }

      router.push('/login');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create initial admin');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: '#2f2f2f' }}>
      <div className="w-full max-w-md bg-white rounded-lg shadow-md border p-6" style={{ borderColor: '#e5e5e5' }}>
        <h1 className="text-2xl font-bold mb-2" style={{ color: '#2f2f2f' }}>
          Initial Admin Setup
        </h1>
        <p className="text-sm mb-6 text-gray-600">
          Create the first admin user for Havens Hub.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded border border-red-200 bg-red-50 text-red-600 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 placeholder:text-gray-700"
              style={{ borderColor: '#e5e5e5' }}
              placeholder="admin@company.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 placeholder:text-gray-700"
              style={{ borderColor: '#e5e5e5' }}
              placeholder="Set a strong password"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 placeholder:text-gray-700"
              style={{ borderColor: '#e5e5e5' }}
              placeholder="Admin User"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: '#2f2f2f' }}>
              Phone
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-[#ED2725] text-gray-900 placeholder:text-gray-700"
              style={{ borderColor: '#e5e5e5' }}
              placeholder="Optional"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full px-4 py-2 bg-[#ED2725] text-white rounded hover:bg-[#c21e1c] transition-colors disabled:opacity-50"
          >
            {loading ? 'Creating admin...' : 'Create Initial Admin'}
          </button>
        </form>
      </div>
    </div>
  );
}
