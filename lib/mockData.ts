// Customer interface - kept for backward compatibility
// New types are in lib/types.ts
export interface Customer {
  id: string;
  name: string;
  area: 'Crestwood' | 'Louisville' | 'Shelbyville';
  equipmentAge: number;
  membershipTier: 'Essentials' | 'Value' | 'Max' | null;
  effectiveDate?: string; // Date when membership became effective (only for members)
}

export const mockCustomers: Customer[] = [
  { id: '1', name: 'John Smith', area: 'Louisville', equipmentAge: 3, membershipTier: null },
  { id: '2', name: 'Sarah Johnson', area: 'Crestwood', equipmentAge: 7, membershipTier: null },
  { id: '3', name: 'Mike Davis', area: 'Shelbyville', equipmentAge: 12, membershipTier: null },
  { id: '4', name: 'Emily Brown', area: 'Louisville', equipmentAge: 5, membershipTier: null },
  { id: '5', name: 'David Wilson', area: 'Crestwood', equipmentAge: 9, membershipTier: null },
  { id: '6', name: 'Lisa Anderson', area: 'Shelbyville', equipmentAge: 2, membershipTier: null },
  { id: '7', name: 'Robert Taylor', area: 'Louisville', equipmentAge: 15, membershipTier: null },
  { id: '8', name: 'Jennifer Martinez', area: 'Crestwood', equipmentAge: 4, membershipTier: null },
  { id: '9', name: 'William Thomas', area: 'Shelbyville', equipmentAge: 8, membershipTier: null },
  { id: '10', name: 'Amanda Garcia', area: 'Louisville', equipmentAge: 6, membershipTier: null },
  { id: '11', name: 'Christopher Lee', area: 'Crestwood', equipmentAge: 11, membershipTier: null },
  { id: '12', name: 'Michelle White', area: 'Shelbyville', equipmentAge: 1, membershipTier: null },
  { id: '13', name: 'James Wilson', area: 'Louisville', equipmentAge: 10, membershipTier: null },
  { id: '14', name: 'Patricia Moore', area: 'Crestwood', equipmentAge: 13, membershipTier: null },
  { id: '15', name: 'Michael Jackson', area: 'Shelbyville', equipmentAge: 6, membershipTier: null },
  { id: '16', name: 'Barbara Harris', area: 'Louisville', equipmentAge: 4, membershipTier: null },
  { id: '17', name: 'Daniel Clark', area: 'Crestwood', equipmentAge: 9, membershipTier: null },
  { id: '18', name: 'Jessica Lewis', area: 'Shelbyville', equipmentAge: 14, membershipTier: null },
  { id: '19', name: 'Matthew Walker', area: 'Louisville', equipmentAge: 3, membershipTier: null },
  { id: '20', name: 'Ashley Hall', area: 'Crestwood', equipmentAge: 7, membershipTier: null },
  { id: '21', name: 'Andrew Allen', area: 'Shelbyville', equipmentAge: 11, membershipTier: null },
  { id: '22', name: 'Nicole Young', area: 'Louisville', equipmentAge: 5, membershipTier: null },
  { id: '23', name: 'Kevin King', area: 'Crestwood', equipmentAge: 8, membershipTier: null },
  { id: '24', name: 'Stephanie Wright', area: 'Shelbyville', equipmentAge: 2, membershipTier: null },
  { id: '25', name: 'Ryan Lopez', area: 'Louisville', equipmentAge: 12, membershipTier: null },
  { id: '26', name: 'Rachel Hill', area: 'Crestwood', equipmentAge: 6, membershipTier: null },
  { id: '27', name: 'Brandon Scott', area: 'Shelbyville', equipmentAge: 4, membershipTier: null },
  { id: '28', name: 'Lauren Green', area: 'Louisville', equipmentAge: 10, membershipTier: null },
  { id: '29', name: 'Justin Adams', area: 'Crestwood', equipmentAge: 9, membershipTier: null },
  { id: '30', name: 'Megan Baker', area: 'Shelbyville', equipmentAge: 13, membershipTier: null },
  { id: '31', name: 'Tyler Nelson', area: 'Louisville', equipmentAge: 3, membershipTier: null },
  { id: '32', name: 'Samantha Carter', area: 'Crestwood', equipmentAge: 7, membershipTier: null },
  { id: '33', name: 'Jordan Mitchell', area: 'Shelbyville', equipmentAge: 15, membershipTier: null },
  { id: '34', name: 'Brittany Perez', area: 'Louisville', equipmentAge: 5, membershipTier: null },
  { id: '35', name: 'Austin Roberts', area: 'Crestwood', equipmentAge: 8, membershipTier: null },
  { id: '36', name: 'Kayla Turner', area: 'Shelbyville', equipmentAge: 11, membershipTier: null },
  { id: '37', name: 'Nathan Phillips', area: 'Louisville', equipmentAge: 6, membershipTier: null },
  { id: '38', name: 'Amber Campbell', area: 'Crestwood', equipmentAge: 4, membershipTier: null },
  { id: '39', name: 'Zachary Parker', area: 'Shelbyville', equipmentAge: 9, membershipTier: null },
  { id: '40', name: 'Courtney Evans', area: 'Louisville', equipmentAge: 12, membershipTier: null },
];
