import api from "./api";
import type { MoneySetting, MoneySettingResponse } from "@/shares/dtos/money-settings/moneySetting";

const get = async (): Promise<MoneySettingResponse> => {
  const response = await api.get<MoneySettingResponse>("/money-settings");
  return response.data;
};

const save = async (setting: MoneySetting): Promise<MoneySettingResponse> => {
  const response = await api.put<MoneySettingResponse>("/money-settings", setting);
  return response.data;
};

const moneySettingsService = { get, save };

export default moneySettingsService;
