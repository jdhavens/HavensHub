import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET - Fetch CRM customers with pagination support
export async function GET(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client not configured' },
        { status: 500 }
      );
    }
    
    // Log incoming request for debugging
    const url = new URL(request.url);
    console.log('[CRM API] Request received:', {
      filterCity: url.searchParams.get('filterCity') || 'none',
      page: url.searchParams.get('page') || '1'
    });

    const { searchParams } = new URL(request.url);
    const includeLocations = searchParams.get('includeLocations') === 'true';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const search = searchParams.get('search') || '';
    const filterCity = searchParams.get('filterCity') || '';
    const sortColumn = searchParams.get('sortColumn') || 'full_name';
    const sortDirection = searchParams.get('sortDirection') || 'asc';

    // Calculate offset
    const offset = (page - 1) * limit;

    // Build base query
    let query = supabaseAdmin
      .from('crm_customers')
      .select('*', { count: 'exact' });

    // Apply search filter if provided
    if (search) {
      query = query.or(`full_name.ilike.%${search}%,phone.ilike.%${search}%,email.ilike.%${search}%`);
    }

    // Apply sorting
    const ascending = sortDirection === 'asc';
    if (sortColumn === 'full_name' || sortColumn === 'phone' || sortColumn === 'email' || sortColumn === 'created_at') {
      query = query.order(sortColumn, { ascending });
    } else {
      // Default to full_name if invalid sort column
      query = query.order('full_name', { ascending: true });
    }

    // If filtering by location, use database-side filtering with JOIN for efficiency
    const needsLocationFilter = !!filterCity;
    const shouldIncludeLocations = includeLocations || needsLocationFilter;
    
    let processedCustomers: any[] = [];
    let filteredCustomers: any[] = [];
    let filteredCount = 0;
    
    if (needsLocationFilter) {
      const normalizedFilterCity = filterCity ? filterCity.trim() : '';
      try {
        // Use database-side filtering: Get customer IDs that match location filters first
        // Use exact matching (case-insensitive) since dropdown values are exact
        
        // Build location query to find matching customer IDs
        // Use .ilike() for case-insensitive exact matching
        // Note: In Supabase, .ilike() without wildcards does case-insensitive exact matching
        let locationQuery = supabaseAdmin
          .from('crm_service_locations')
          .select('customer_id')
          .not('city', 'is', null)
          .ilike('city', normalizedFilterCity);
        
        // Log the query being built for debugging
        console.log('[CRM API] Location query filter:', {
          hasCityFilter: !!normalizedFilterCity,
          cityValue: normalizedFilterCity || 'none'
        });
        
        // Fetch all locations matching the filter (handle Supabase's 1000 row limit)
        let allMatchingLocations: any[] = [];
        let locationPage = 0;
        const locationPageSize = 1000;
        let hasMoreLocations = true;
        
        console.log('[CRM API] Applying location filter:', {
          filterCity: normalizedFilterCity || 'none'
        });
        
        while (hasMoreLocations) {
          let paginatedQuery;
          try {
            paginatedQuery = locationQuery
              .range(locationPage * locationPageSize, (locationPage + 1) * locationPageSize - 1);
          } catch (queryBuildError) {
            console.error('Error building location query:', queryBuildError);
            return NextResponse.json(
              { 
                error: 'Failed to build location query', 
                details: queryBuildError instanceof Error ? queryBuildError.message : 'Unknown error',
                filterCity: normalizedFilterCity
              },
              { status: 500 }
            );
          }
          
          const { data: pageLocations, error: locationFilterError } = await paginatedQuery;
          
          if (locationFilterError) {
            console.error('Error filtering locations:', locationFilterError);
            console.error('Location filter error details:', {
              message: locationFilterError.message,
              code: locationFilterError.code,
              details: locationFilterError.details,
              hint: locationFilterError.hint
            });
            return NextResponse.json(
              { 
                error: 'Failed to filter by location', 
                details: locationFilterError.message,
                code: locationFilterError.code,
                filterCity: normalizedFilterCity
              },
              { status: 500 }
            );
          }
          
          if (pageLocations && pageLocations.length > 0) {
            allMatchingLocations = [...allMatchingLocations, ...pageLocations];
            hasMoreLocations = pageLocations.length === locationPageSize;
            locationPage++;
          } else {
            hasMoreLocations = false;
          }
        }
        
        console.log('[CRM API] Location query result:', {
          locationsFound: allMatchingLocations.length,
          pagesFetched: locationPage
        });
        
        const matchingCustomerIds = allMatchingLocations.length > 0
          ? [...new Set(allMatchingLocations.map((loc: any) => loc.customer_id).filter((id: any) => id !== null && id !== undefined))]
          : [];
        
        console.log('[CRM API] Matching customer IDs:', matchingCustomerIds.length);
        console.log('[CRM API] Sample customer IDs:', matchingCustomerIds.slice(0, 5));
        
        if (matchingCustomerIds.length === 0) {
          // No customers match the filter
          console.log('[CRM API] No customers found matching filter');
          return NextResponse.json({
            data: [],
            pagination: {
              page,
              limit,
              total: 0,
              totalPages: 0,
            },
          });
        }
        
        // Now fetch customers that match the location filter
        // Batch customer IDs if there are more than 1000 (Supabase .in() limit)
        let allCustomers: any[] = [];
        const idBatchSize = 1000;
        
        console.log('[CRM API] Fetching customers in batches:', {
          totalCustomerIds: matchingCustomerIds.length,
          numberOfBatches: Math.ceil(matchingCustomerIds.length / idBatchSize)
        });
        
        // Fetch customers in batches, then filter, sort and paginate client-side
        // This approach is more reliable than trying to count with complex filters
        for (let i = 0; i < matchingCustomerIds.length; i += idBatchSize) {
          const batchIds = matchingCustomerIds.slice(i, i + idBatchSize);
          
          if (!batchIds || batchIds.length === 0) {
            console.warn('[CRM API] Empty batch detected, skipping');
            continue;
          }
          
          try {
            let batchQuery = supabaseAdmin
              .from('crm_customers')
              .select('*')
              .in('id', batchIds);
            
            // Apply search filter if provided
            // Note: .or() with .in() can be tricky - if search is provided, we'll filter client-side instead
            // This avoids potential query builder issues
            
            const { data: batchCustomers, error: batchError } = await batchQuery;
            
            if (batchError) {
              console.error('[CRM API] Error fetching batch of customers:', batchError);
              console.error('[CRM API] Batch error details:', {
                message: batchError.message,
                code: batchError.code,
                details: batchError.details,
                hint: batchError.hint,
                batchSize: batchIds.length,
                batchIndex: Math.floor(i / idBatchSize),
                sampleIds: batchIds.slice(0, 3)
              });
              return NextResponse.json(
                { 
                  error: 'Failed to fetch customers', 
                  details: batchError.message || 'Unknown error occurred while fetching customer batch',
                  code: batchError.code || 'UNKNOWN',
                  batchIndex: Math.floor(i / idBatchSize),
                  totalBatches: Math.ceil(matchingCustomerIds.length / idBatchSize)
                },
                { status: 500 }
              );
            }
            
            if (batchCustomers && batchCustomers.length > 0) {
              allCustomers = [...allCustomers, ...batchCustomers];
              console.log(`[CRM API] Batch ${Math.floor(i / idBatchSize) + 1}: Fetched ${batchCustomers.length} customers`);
            }
          } catch (queryError) {
            console.error('[CRM API] Exception in batch query:', queryError);
            return NextResponse.json(
              { 
                error: 'Failed to fetch customers', 
                details: queryError instanceof Error ? queryError.message : 'Unknown exception occurred',
                batchIndex: Math.floor(i / idBatchSize)
              },
              { status: 500 }
            );
          }
        }
        
        console.log('[CRM API] Total customers fetched before filtering:', allCustomers.length);
        
        // Apply search filter client-side if provided (more reliable than combining .or() with .in())
        if (search && search.trim().length > 0) {
          const searchLower = search.toLowerCase().trim();
          const beforeFilterCount = allCustomers.length;
          allCustomers = allCustomers.filter((customer: any) => {
            const nameMatch = customer.full_name?.toLowerCase().includes(searchLower);
            const phoneMatch = customer.phone?.toLowerCase().includes(searchLower);
            const emailMatch = customer.email?.toLowerCase().includes(searchLower);
            return nameMatch || phoneMatch || emailMatch;
          });
          console.log('[CRM API] After search filter:', {
            before: beforeFilterCount,
            after: allCustomers.length,
            searchTerm: searchLower
          });
        }
        
        // Sort all customers (in case we fetched multiple batches)
        const ascending = sortDirection === 'asc';
        allCustomers.sort((a: any, b: any) => {
          let aVal: any, bVal: any;
          if (sortColumn === 'full_name') {
            aVal = a.full_name || '';
            bVal = b.full_name || '';
          } else if (sortColumn === 'phone') {
            aVal = a.phone || '';
            bVal = b.phone || '';
          } else if (sortColumn === 'email') {
            aVal = a.email || '';
            bVal = b.email || '';
          } else if (sortColumn === 'created_at') {
            aVal = new Date(a.created_at || 0).getTime();
            bVal = new Date(b.created_at || 0).getTime();
          } else {
            aVal = a.full_name || '';
            bVal = b.full_name || '';
          }
          if (aVal < bVal) return ascending ? -1 : 1;
          if (aVal > bVal) return ascending ? 1 : -1;
          return 0;
        });
        
        // Calculate total count after filtering
        const filteredCount = allCustomers.length;
        
        // Apply pagination
        processedCustomers = allCustomers.slice(offset, offset + limit);
        
        // Fetch locations for the filtered customers
        if (shouldIncludeLocations && processedCustomers.length > 0) {
          const customerIds = processedCustomers.map((c: any) => c.id);
          
          // Fetch locations for these customers
          let allLocations: any[] = [];
          const batchSize = 100;
          
          for (let i = 0; i < customerIds.length; i += batchSize) {
            const batchIds = customerIds.slice(i, i + batchSize);
            
            const { data: locations, error: locationsError } = await supabaseAdmin
              .from('crm_service_locations')
              .select('*')
              .in('customer_id', batchIds)
              .order('created_at', { ascending: true });
            
            if (locationsError) {
              console.error('Error fetching locations:', locationsError);
            } else if (locations) {
              allLocations = [...allLocations, ...locations];
            }
          }
          
          // Attach locations to customers
          const locationsByCustomer = allLocations.reduce((acc, loc) => {
            if (!acc[loc.customer_id]) {
              acc[loc.customer_id] = [];
            }
            acc[loc.customer_id].push(loc);
            return acc;
          }, {} as Record<string, typeof allLocations>);

          processedCustomers = processedCustomers.map((customer: any) => ({
            ...customer,
            locations: locationsByCustomer[customer.id] || [],
          }));
        }
        
        filteredCustomers = processedCustomers;
        } catch (filterError) {
          console.error('Error in location filter block:', filterError);
          console.error('Filter error stack:', filterError instanceof Error ? filterError.stack : 'No stack');
          console.error('Filter error details:', {
            message: filterError instanceof Error ? filterError.message : String(filterError),
            name: filterError instanceof Error ? filterError.name : typeof filterError,
            filterCity: normalizedFilterCity
          });
          return NextResponse.json(
            { 
              error: 'Failed to filter customers by location', 
              details: filterError instanceof Error ? filterError.message : 'Unknown error',
              filterCity: normalizedFilterCity
            },
            { status: 500 }
          );
        }
    } else {
      // No location filter - use standard query
      query = query.range(offset, offset + limit - 1);

      const { data: customers, error: customersError, count } = await query;

      if (customersError) {
        console.error('Error fetching CRM customers:', customersError);
        return NextResponse.json(
          { error: 'Failed to fetch customers', details: customersError.message },
          { status: 500 }
        );
      }

      processedCustomers = customers || [];
      filteredCount = count || 0;
      
      // Fetch locations if requested
      if (shouldIncludeLocations && processedCustomers.length > 0) {
        const customerIds = processedCustomers.map((c: any) => c.id);
        
        // Fetch locations - batch customer IDs if needed
        let allLocations: any[] = [];
        const batchSize = 100;
        
        for (let i = 0; i < customerIds.length; i += batchSize) {
          const batchIds = customerIds.slice(i, i + batchSize);
          
          const { data: locations, error: locationsError } = await supabaseAdmin
            .from('crm_service_locations')
            .select('*')
            .in('customer_id', batchIds)
            .order('created_at', { ascending: true });
          
          if (locationsError) {
            console.error('Error fetching locations:', locationsError);
          } else if (locations) {
            allLocations = [...allLocations, ...locations];
          }
        }
        
        // Attach locations to customers
        const locationsByCustomer = allLocations.reduce((acc, loc) => {
          if (!acc[loc.customer_id]) {
            acc[loc.customer_id] = [];
          }
          acc[loc.customer_id].push(loc);
          return acc;
        }, {} as Record<string, typeof allLocations>);

        processedCustomers = processedCustomers.map((customer: any) => ({
          ...customer,
          locations: locationsByCustomer[customer.id] || [],
        }));
      }
      
      filteredCustomers = processedCustomers;
    }

    return NextResponse.json({
      data: filteredCustomers,
      pagination: {
        page,
        limit,
        total: filteredCount,
        totalPages: Math.ceil(filteredCount / limit),
      },
    });
  } catch (error) {
    console.error('Error in CRM customers API:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    console.error('Error details:', JSON.stringify(error, Object.getOwnPropertyNames(error)));
    return NextResponse.json(
      {
        error: 'Failed to fetch CRM customers',
        details: error instanceof Error ? error.message : 'Unknown error',
        type: error instanceof Error ? error.constructor.name : typeof error,
      },
      { status: 500 }
    );
  }
}

// POST - Create a new CRM customer
export async function POST(request: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase admin client not configured' },
        { status: 500 }
      );
    }

    const body = await request.json();

    if (!body.full_name) {
      return NextResponse.json(
        { error: 'full_name is required' },
        { status: 400 }
      );
    }

    const { data: customer, error } = await supabaseAdmin
      .from('crm_customers')
      .insert({
        full_name: body.full_name,
        phone: body.phone || null,
        email: body.email || null,
        club_member_status: body.club_member_status || false,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating customer:', error);
      return NextResponse.json(
        { error: 'Failed to create customer', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(customer, { status: 201 });
  } catch (error) {
    console.error('Error in CRM customer creation API:', error);
    return NextResponse.json(
      {
        error: 'Failed to create customer',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
