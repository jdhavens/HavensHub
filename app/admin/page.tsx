'use client';

import { Suspense } from 'react';
import UsersTable from '@/components/UsersTable';

function AdminPageContent() {
  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">Admin</h1>
        <p className="text-gray-300">Create users and manage user roles</p>
      </div>

      <div className="mb-6 md:mb-8">
        <UsersTable />
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4 md:p-8 max-w-7xl mx-auto">
          <div className="text-white">Loading...</div>
        </div>
      }
    >
      <AdminPageContent />
    </Suspense>
  );
}
