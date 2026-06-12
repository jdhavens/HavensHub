# Havens Hub ERP - Project Plan

## Project Overview
Havens Hub is an HVAC ERP (Enterprise Resource Planning) system designed to manage customers, service agreements, and membership tiers. The application is built with Next.js 16, TypeScript, and Tailwind CSS.

## Brand Colors
- **Dark Gray**: `#2f2f2f`
- **Red**: `#ED2725`
- **White**: `#ffffff`
- **Light Gray**: `#f5f5f5`, `#e5e5e5`

## Completed Features

### 1. Core Infrastructure ✅
- [x] Next.js 16.1.6 project with TypeScript
- [x] Tailwind CSS 4 configured with PostCSS
- [x] Responsive design (mobile-friendly)
- [x] Global theme colors configured in `globals.css`
- [x] Root layout with navigation integration

### 2. Navigation System ✅
- [x] Desktop sidebar navigation (light background)
- [x] Mobile bottom navigation bar
- [x] Logo integration (`/logo.png`) - fills header section
- [x] Navigation items: Home, Customers, Membership, Settings
- [x] Active state highlighting (red background for active items)
- [x] Icons from Lucide React

### 3. Dashboard Page (`/`) ✅
- [x] Dark background theme (`#2f2f2f`)
- [x] Contract Tracker component (progress bar)
- [x] Customer Table component
- [x] Responsive layout
- [x] Suspense boundaries for async components

### 4. Contract Tracker Component ✅
- [x] **Progress bar visualization** showing active contracts percentage
  - Red progress bar (`#ED2725`) with smooth animations
  - Displays percentage inside bar when space allows
  - Shows active contracts count vs total customers
- [x] **Breakdown by tier** displayed below progress bar:
  - Essentials count (dark gray: `#2f2f2f`)
  - Value count (red: `#c53030`)
  - Max count (black: `#000000`)
  - Not a Member count (light gray, reduced opacity)
- [x] Manual refresh button with loading spinner
- [x] Auto-refresh on enrollment events and page visibility changes
- [x] Fetches data from Supabase API

### 5. Customer Table Component ✅
- [x] Fetches customers from Supabase API
- [x] Columns: Name, Area, Equipment Age, Membership Tier, Effective Date
- [x] **Sorting**: Click column headers to sort (asc → desc → none)
  - Supports string, number, and date sorting
  - Visual indicators (red arrows for active sort, gray for inactive)
  - Proper dependency tracking in useMemo
- [x] **Search**: Multi-column search across all fields
  - Search input with clear button
  - Shows filtered count vs total count
  - Fixed filtering logic with proper dependencies
  - Console logging for debugging
- [x] **Pagination**: 10 items per page
  - Page navigation controls with ellipsis
  - Shows "Showing X to Y of Z customers"
  - Resets to page 1 on search change
- [x] **Clickable customer names**: Navigate to customer profile page
- [x] **Manual refresh button** with loading spinner animation
- [x] **Auto-refresh mechanisms**:
  - Refresh on enrollment events
  - Refresh on page visibility change
  - Refresh on window focus
  - Refresh on URL parameter change
- [x] **Loading and error states**:
  - Loading spinner during data fetch
  - Error messages with helpful guidance
  - Empty state message when no customers found
- [x] Membership tier badges with color coding:
  - Essentials: Dark gray (`#2f2f2f`)
  - Value: Red (`#c53030`)
  - Max: Black (`#000000`)
  - Not a Member: Light gray (`#f5f5f5`)

### 6. Customer Data (`lib/mockData.ts`) ✅
- [x] Customer interface with:
  - `id`, `name`, `area`, `equipmentAge`
  - `membershipTier`: `'Essentials' | 'Value' | 'Max' | null`
  - `effectiveDate?: string`
- [x] 40 mock customers
- [x] All customers initially set to "Not a Member"

### 7. Customer Profile Page (`/customers/[id]`) ✅
- [x] Dynamic route for individual customer profiles
- [x] Displays customer information in card format:
  - Name, Service Area, Equipment Age
  - Membership Tier (clickable badge)
  - Effective Date (if member)
- [x] **Clickable membership tier badge**:
  - If member: Links to enrollment confirmation page for that tier
  - If not a member: Links to membership tiers page with customer ID
- [x] Back to Dashboard link
- [x] 404 handling for invalid customer IDs
- [x] Next.js 16 async component pattern

### 8. Membership Tiers Page (`/membership`) ✅
- [x] Displays 3 membership tiers:
  - **Essentials**: Light gray header, dark gray pricing
  - **Value**: Red header and pricing
  - **Max**: Black header and pricing (with "POPULAR" badge)
- [x] Tier information:
  - Tagline/name
  - Pricing display (large dollar amounts, smaller alpha text)
  - Includes section with checkmark bullets
- [x] **Customer enrollment support**:
  - Accepts `customerId` URL parameter
  - Shows customer information card when enrolling specific customer
  - Select buttons pass customer ID to enrollment page
- [x] Responsive card layout
- [x] Select buttons at bottom of each card

### 9. Membership Tier Details

#### Essentials Tier ✅
- Tagline: "Ideal for system still under manufacturer warranty"
- Pricing: $30 per month or $300 per year
- Includes:
  - 2 maintenance visits
  - Priority scheduling
  - $75 Diagnostic fee (Reg $95)
  - 10% off all parts & labor
  - 10% off refrigerant

#### Value Tier ✅
- Name: "The Family Favorite"
- Pricing: $40 per month or $400 per year
- Includes:
  - 2 maintenance visits
  - Priority scheduling
  - $75 Diagnostic fee (Reg $95)
  - 50% common wear parts & labor
  - 15% off all major repairs
  - 15% off refrigerant

#### Max Tier ✅
- Name: "The Total Comfort"
- Pricing: $49 per month or $500 per year
- Includes:
  - 2 maintenance visits
  - Priority scheduling
  - $75 Diagnostic fee (Reg $95)
  - Covered common wear parts and labor
  - 20% off all major repairs
  - 25% off refrigerant

### 10. Membership Enrollment Page (`/membership/select`) ✅
- [x] Displays selected tier details
- [x] **Customer enrollment flow**:
  - Accepts `tier` and `customerId` URL parameters
  - Shows customer information card when enrolling specific customer
  - Header shows "Enroll [Customer Name]" when customer ID present
- [x] Effective date display (current date formatted)
- [x] **Signature pad**:
  - Uses `react-signature-canvas`
  - Responsive width adjustment
  - Clear signature button
  - Signature validation (required for confirmation)
- [x] Includes section with checkmark bullets
- [x] Back button:
  - Goes to customer profile if coming from customer page
  - Goes to membership tiers page otherwise
- [x] Confirm Selection button (requires signature)

### 11. Customer Enrollment Flow ✅
- [x] **From Customer Profile Page**:
  - Click membership tier badge → Goes to enrollment confirmation for that tier
  - Click "Not a Member" badge → Goes to membership tiers page with customer ID
- [x] **From Membership Tiers Page**:
  - Select a tier → Goes to enrollment confirmation with tier and customer ID
- [x] **Enrollment Confirmation Page**:
  - Shows customer information
  - Shows selected tier details
  - Signature pad for enrollment
  - Effective date display

### 12. Styling & Design ✅
- [x] Light sidebar, dark dashboard background
- [x] Consistent color scheme throughout
- [x] Responsive breakpoints (mobile-first)
- [x] Hover states and transitions
- [x] Card-based layouts with shadows
- [x] Typography hierarchy
- [x] Pricing display with:
  - Large dollar amounts (`text-4xl md:text-5xl`)
  - Smaller dollar sign (top-aligned)
  - Drop shadow on dollar amounts
  - Smaller alpha text on new line for "or"

## Technical Stack

### Dependencies
- **next**: 16.1.6
- **react**: 19.2.3
- **react-dom**: 19.2.3
- **typescript**: ^5
- **tailwindcss**: ^4
- **lucide-react**: ^0.577.0
- **@supabase/supabase-js**: ^2.98.0
- **react-signature-canvas**: ^1.1.0-alpha.2
- **recharts**: ^3.8.0 (installed but not currently used - can be removed)

### Project Structure
```
havens-hub-erp/
├── app/
│   ├── layout.tsx              # Root layout with navigation
│   ├── page.tsx                # Dashboard homepage
│   ├── globals.css             # Global styles and theme
│   ├── customers/
│   │   ├── page.tsx            # Customers list page (placeholder)
│   │   └── [id]/
│   │       └── page.tsx        # Customer profile page
│   ├── membership/
│   │   ├── page.tsx            # Membership tiers selection
│   │   └── select/
│   │       └── page.tsx        # Enrollment confirmation
│   └── settings/
│       └── page.tsx            # Settings page (placeholder)
├── components/
│   ├── Navigation.tsx          # Sidebar and mobile nav
│   ├── ContractTracker.tsx     # Progress bar component with tier breakdown
│   └── CustomerTable.tsx       # Customer table with sorting/search/pagination
├── lib/
│   ├── supabase.ts             # Supabase client configuration
│   └── mockData.ts             # TypeScript type definitions (Customer interface)
├── app/
│   └── api/
│       └── customers/
│           ├── route.ts        # GET/POST all customers
│           └── [id]/
│               ├── route.ts    # GET/PATCH/DELETE single customer
│               └── enroll/
│                   └── route.ts # POST enroll customer
├── supabase/
│   ├── schema.sql              # Database schema
│   ├── seed.sql                # Seed data (40 customers)
│   └── fix-rls.sql             # RLS policy fix for public access
└── public/
    └── logo.png                # Company logo
```

## Recent Updates & Fixes ✅

### Contract Tracker Improvements
- [x] Replaced pie chart with progress bar visualization
- [x] Added tier breakdown display (Essentials, Value, Max, Not a Member)
- [x] Improved visual hierarchy and readability
- [x] Removed dependency on Recharts library

### Customer Table Fixes
- [x] Fixed filtering logic - added `customers` to useMemo dependencies
- [x] Added manual refresh button with loading spinner
- [x] Improved empty state messaging
- [x] Enhanced error handling with detailed messages
- [x] Added console logging for debugging

### Enrollment & Data Refresh
- [x] Fixed data refresh after enrollment
- [x] Implemented custom event system for component communication
- [x] Added multiple refresh triggers (events, visibility, focus, URL params)
- [x] Improved redirect flow with refresh parameters
- [x] Enhanced error logging in enrollment API

## Future Enhancements (Not Yet Implemented)

### Potential Features
- [ ] Payment processing integration
- [ ] Email notifications for enrollment
- [ ] Customer history/activity log
- [ ] Service appointment scheduling
- [ ] Equipment tracking
- [ ] Reporting and analytics dashboard
- [ ] User authentication and role-based access control
- [ ] Signature storage in separate table
- [ ] Export customer data (CSV, PDF)
- [ ] Bulk enrollment operations
- [ ] Membership tier upgrade/downgrade workflow

## Database Integration ✅

### Supabase Setup
- [x] Supabase client library installed (`@supabase/supabase-js`)
- [x] Supabase client configuration (`lib/supabase.ts`)
- [x] Database schema SQL file (`supabase/schema.sql`)
- [x] Seed data SQL file (`supabase/seed.sql`)
- [x] Environment variables template (`.env.local.example`)

### API Routes
- [x] `GET /api/customers` - Fetch all customers
- [x] `GET /api/customers/[id]` - Fetch single customer
- [x] `POST /api/customers` - Create customer
- [x] `PATCH /api/customers/[id]` - Update customer
- [x] `DELETE /api/customers/[id]` - Delete customer
- [x] `POST /api/customers/[id]/enroll` - Enroll customer in membership tier

### Component Updates
- [x] `CustomerTable` - Now fetches from API with loading/error states
- [x] `ContractTracker` - Now fetches from API for real-time data
- [x] `CustomerProfilePage` - Now fetches from API
- [x] `MembershipPage` - Fetches customer data from API when enrolling
- [x] `MembershipSelectPage` - Saves enrollment to Supabase with signature

### Enrollment Flow
- [x] Enrollment confirmation saves to database
- [x] Updates customer `membership_tier` and `effective_date`
- [x] Signature captured and sent to API (stored in request, can be saved separately if needed)
- [x] Success/error handling with user feedback
- [x] **Automatic data refresh after enrollment**:
  - Custom event system for component communication
  - Redirect to dashboard with refresh parameter
  - Full page reload ensures fresh data
  - Multiple refresh triggers (events, visibility, focus)
- [x] Console logging for debugging enrollment process
- [x] Improved error messages with detailed information

## Notes
- **Database**: Customer data is now stored in Supabase PostgreSQL database
- **Mock Data**: `lib/mockData.ts` is kept for TypeScript type definitions only
- **Setup Required**: See `SUPABASE_SETUP.md` for database setup instructions
- **Environment Variables**: Required in `.env.local`:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Navigation logo expects `/logo.png` in the `public` folder

## Last Updated
March 7, 2026

### Latest Changes
- Contract Tracker: Changed from pie chart to progress bar with tier breakdown
- Customer Table: Fixed filtering issues, added manual refresh, improved error handling
- Enrollment Flow: Fixed data refresh after enrollment with multiple refresh mechanisms
- Code Quality: Improved error logging, added debugging console logs, better empty states
