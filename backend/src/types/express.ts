import { Request } from 'express';

export type PlatformRoleName = 'Super Admin' | 'Platform Admin';
export type SchoolRoleName =
  | 'School Admin'
  | 'School Owner'
  | 'School Partner'
  | 'Principal'
  | 'Vice Principal'
  | 'Teacher'
  | 'Accountant'
  | 'Receptionist'
  | 'Librarian'
  | 'HR Manager'
  | 'Parent'
  | 'Student'
  | 'Staff';

export type AnyRoleName = PlatformRoleName | SchoolRoleName | string;

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  designation: string;
  isEmailVerified: boolean;
  isActive: boolean;
  mustChangePassword?: boolean;
  status: 'Active' | 'Suspended';
  sessionId: string;
}

export interface ActiveMembership {
  id: string;
  userId: string;
  schoolId: string | null;
  roleId: string | null;
  roleName: AnyRoleName;
  designation: string;
  permissions: string[];
  assignedClasses: string[];
  linkedStudentIds: string[];
  status: 'Active' | 'Suspended' | 'Invited';
  isDefault: boolean;
  isPrimaryOwner?: boolean;
  ownerAccessLevel?: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
  memberships?: ActiveMembership[];
  activeMembership?: ActiveMembership;
  activeSchoolId?: string | null;
  isSuperAdmin?: boolean;
  subscriptionAccessMode?: 'active' | 'read_only_expired';
  requestId?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
  search: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}
