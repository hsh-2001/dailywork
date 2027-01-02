import api from "./api";
import type { AdminUsersResponse, UpdateAdminUserRequest, AdminUser } from "@/shares/dtos/adminUser";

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
