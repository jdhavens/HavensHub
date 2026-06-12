// TypeScript types for Havens Hub ERP

export interface Customer {
  id: string;
  name: string;
  area: 'Crestwood' | 'Louisville' | 'Shelbyville';
  equipmentAge: number;
  membershipTier: 'Essentials' | 'Value' | 'Max' | null;
  effectiveDate?: string;
}

export type UserRole = 'admin' | 'manager' | 'technician' | 'user';

export interface User {
  id: string;
  email: string;
  fullName?: string;
  role: UserRole;
  phone?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  role: UserRole;
  phone?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}
