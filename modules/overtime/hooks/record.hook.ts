"use client";

import recordService from "@/modules/overtime/services/record.service";
import { ICreateRecordRequest } from "@/modules/overtime/dtos/record/createRequest";
import type { RecordFilters } from "@/modules/overtime/dtos/record/recordFilters";
import type { UpdateRecordStatusesRequest } from "@/modules/overtime/dtos/record/updateRecordStatusesRequest";
import { PaginationRequest } from "@/shares/types/paginationRquest";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const useRecords = (
  request: PaginationRequest & RecordFilters,
  enabled = true,
) => {
  return useQuery({
    queryKey: ["ot-records", request],
    queryFn: () => recordService.getRecords(request),
    placeholderData: keepPreviousData,
    enabled,
  });
};

export const useRecord = (id: number) => {
  return useQuery({
    queryKey: ["ot-record", id],
    queryFn: () => recordService.getRecord(id),
    enabled: Number.isInteger(id) && id > 0,
  });
};

export const useCreateRecord = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ICreateRecordRequest) => recordService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ot-records"] });
      queryClient.invalidateQueries({ queryKey: ["ot-record"] });
    },
  });
};

export const useUpdateRecord = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ICreateRecordRequest }) =>
      recordService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ot-records"] });
      queryClient.invalidateQueries({ queryKey: ["ot-record"] });
    },
  });
};

export const useUpdateRecordStatuses = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UpdateRecordStatusesRequest) =>
      recordService.updateStatuses(request),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ot-records"] });
    },
  });
};

export const useDeleteRecord = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => recordService.deleteRecord(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ot-records"] });
    },
  });
};
