export type AdminRole = "USER" | "ADMIN";

export type AdminUser = {
  userId: string;
  username: string;
  email: string;
  name: string | null;
  role: AdminRole;
  isActive: boolean;
  isUseBonus: boolean;
  permissions: string[];
  createdAt: string;
};

export type AdminPermission = {
  key: string;
  label: string;
  description: string;
  isAdminOnly: boolean;
  sortOrder: number;
};

export type AdminUsersResponse = {
  users: AdminUser[];
  permissions: AdminPermission[];
};

export type UpdateAdminUserRequest = {
  userId: string;
  name?: string;
  isActive?: boolean;
  permissions?: string[];
};
