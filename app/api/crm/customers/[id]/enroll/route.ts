import { NextResponse } from 'next/server';

// Service Club enrollment is per service location, not per customer.
// Use: POST /api/crm/locations/{locationId}/enroll
export async function POST() {
  return NextResponse.json(
    {
      error:
        'Service agreements are enrolled per service location. Open the customer’s Locations page, choose an address, then enroll Service Club for that location.',
      useEndpoint: '/api/crm/locations/{locationId}/enroll',
    },
    { status: 400 }
  );
}
