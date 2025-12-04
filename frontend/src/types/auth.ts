export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
  family_group_id?: string;
  is_family_owner: boolean;
  created_at: string;
  updated_at: string;
}

export interface FamilyGroup {
  id: string;
  name: string;
  invite_code: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface AuthState {
  user: User | null;
  familyGroup: FamilyGroup | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}
