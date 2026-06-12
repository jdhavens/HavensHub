'use client';

import { Suspense } from 'react';
import CRMCustomerTable from '@/components/CRMCustomerTable';

function CustomersPageContent() {
  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold mb-2 text-white">CRM Customers</h1>
        <p className="text-gray-300">Manage your customer database with locations and equipment</p>
      </div>

      {/* Customer Table */}
      <Suspense fallback={
        <div className="bg-white rounded-lg shadow-md border p-8 text-center" style={{ borderColor: '#e5e5e5' }}>
          <p style={{ color: '#2f2f2f' }}>Loading customers...</p>
        </div>
      }>
        <CRMCustomerTable />
      </Suspense>
    </div>
  );
}

export default function CustomersPage() {
  return <CustomersPageContent />;
}
