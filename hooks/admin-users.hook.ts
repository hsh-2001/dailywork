"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import adminUsersService from "@/services/admin-users.service";
import type { UpdateAdminUserRequest } from "@/shares/dtos/adminUser";

export const adminUsersQueryKey = ["admin", "users"] as const;

export function useAdminUsers() {
  return useQuery({
    queryKey: adminUsersQueryKey,
    queryFn: adminUsersService.getUsers,
  });
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UpdateAdminUserRequest) => adminUsersService.updateUser(request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminUsersQueryKey }),
        queryClient.invalidateQueries({ queryKey: ["auth", "session"] }),
      ]);
    },
  });
}
