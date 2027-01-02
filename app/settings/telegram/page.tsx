import SettingsSubpageLayout from "@/components/SettingsSubpageLayout";
import TelegramSettingsClient from "@/app/settings/telegram/TelegramSettingsClient";

export default function TelegramSettingsPage() {
  return (
    <SettingsSubpageLayout
      title="Telegram"
      description="Choose where your Telegram notifications are sent."
      sectionTitle="Telegram message destination"
      icon="telegram"
    >
      <TelegramSettingsClient />
    </SettingsSubpageLayout>
  );
}
