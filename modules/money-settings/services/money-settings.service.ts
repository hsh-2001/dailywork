import axios from "axios";
import api from "@/lib/api-client";
import type { MoneySetting, MoneySettingResponse } from "@/modules/money-settings/dtos/money-settings/moneySetting";

const get = async (): Promise<MoneySettingResponse> => {
  const response = await api.get<MoneySettingResponse>("/money-settings");
  return response.data;
};

const save = async (setting: MoneySetting): Promise<MoneySettingResponse> => {
  try {
    const response = await api.put<MoneySettingResponse>("/money-settings", setting);
    return response.data;
  } catch (error) {
    const apiMessage = axios.isAxiosError<{ message?: string }>(error)
      ? error.response?.data?.message
      : undefined;
    throw new Error(
      apiMessage || (error instanceof Error ? error.message : "Unable to save money settings."),
    );
  }
};

const moneySettingsService = { get, save };

export default moneySettingsService;
