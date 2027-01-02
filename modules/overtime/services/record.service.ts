import { PaginationRequest } from "@/shares/types/paginationRquest";
import api from "@/lib/api-client";
import { ICreateRecordRequest } from "@/modules/overtime/dtos/record/createRequest";
import type { RecordFilters } from "@/modules/overtime/dtos/record/recordFilters";
import type { UpdateRecordStatusesRequest } from "@/modules/overtime/dtos/record/updateRecordStatusesRequest";
import type { IRecordPageResponse } from "@/modules/overtime/dtos/record/recordResponse";
import type { IRecordResponse } from "@/modules/overtime/dtos/record/recordResponse";

const getRecords = async (
  request: PaginationRequest & RecordFilters,
): Promise<IRecordPageResponse> => {
  const response = await api.get("/record", {
    params: {
      page: request.page,
      pageSize: request.pageSize,
      dateFrom: request.dateFrom,
      dateTo: request.dateTo,
      project: request.project,
      bookingStatus: request.bookingStatus,
      submitStatus: request.submitStatus,
    },
  });

  return response.data;
};

const create = async (request: ICreateRecordRequest) => {
  const response = await api.post("/record", request);
  return response.data;
};

const getRecord = async (id: number): Promise<IRecordResponse> => {
  const response = await api.get(`/record/${id}`);
  return response.data.data;
};

const deleteRecord = async (id: number) => {
  const response = await api.delete("/record" + `/${id}`);
  return response.data;
};

const update = async (id: number, request: ICreateRecordRequest) => {
  const response = await api.put(`/record/${id}`, request);
  return response.data;
};

const updateStatuses = async (request: UpdateRecordStatusesRequest) => {
  const response = await api.patch("/record", request);
  return response.data;
};

const recordService = {
  getRecords,
  getRecord,
  create,
  deleteRecord,
  update,
  updateStatuses,
};

export default recordService;
