import SettingsSubpageLayout from "@/components/SettingsSubpageLayout";
import SalarySettingsClient from "@/modules/overtime/components/SalarySettingsClient";

export default function SalarySettingsPage() {
  return (
    <SettingsSubpageLayout
      title="Salary & tax"
      description="Set your USD salary and overtime tax rate, plus the KHR exchange rate."
      sectionTitle="Salary & tax defaults"
      icon="salary"
    >
      <SalarySettingsClient />
    </SettingsSubpageLayout>
  );
}
