'use client';

import { Suspense } from 'react';
import ContractTracker from '@/components/ContractTracker';
import CustomerTable from '@/components/CustomerTable';

function DashboardContent() {
  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-white">Dashboard</h1>
        <p className="mt-2 text-gray-300">Welcome to Havens Hub ERP</p>
      </div>

      {/* Contract Tracker Section */}
      <div className="mb-6 md:mb-8">
        <ContractTracker />
      </div>

      {/* Customer Table Section */}
      <div className="mb-16 md:mb-8">
        <Suspense fallback={
          <div className="bg-white rounded-lg shadow-md border p-8 text-center" style={{ borderColor: '#e5e5e5' }}>
            <p style={{ color: '#2f2f2f' }}>Loading customers...</p>
          </div>
        }>
          <CustomerTable />
        </Suspense>
      </div>
    </div>
  );
}

export default function Dashboard() {
  return (
    <Suspense fallback={
      <div className="p-4 md:p-8 max-w-7xl mx-auto">
        <div className="text-white">Loading...</div>
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}
