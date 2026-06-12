'use client';

import { Suspense } from 'react';
import UsersTable from '@/components/UsersTable';

function SettingsContent() {
  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">Settings</h1>
        <p className="text-gray-300">Manage users and system settings</p>
      </div>

      {/* Users Management Section */}
      <div className="mb-6 md:mb-8">
        <UsersTable />
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={
      <div className="p-4 md:p-8 max-w-7xl mx-auto">
        <div className="text-white">Loading...</div>
      </div>
    }>
      <SettingsContent />
    </Suspense>
  );
}
