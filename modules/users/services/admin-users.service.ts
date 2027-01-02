import api from "@/lib/api-client";
import type { AdminUsersResponse, UpdateAdminUserRequest, AdminUser } from "@/modules/users/dtos/adminUser";

const getUsers = async () => {
  const response = await api.get<{ data: AdminUsersResponse }>("/admin/users");
  return response.data.data;
};

const updateUser = async (request: UpdateAdminUserRequest) => {
  const response = await api.patch<{ data: AdminUser }>("/admin/users", request);
  return response.data.data;
};

const adminUsersService = { getUsers, updateUser };

export default adminUsersService;
