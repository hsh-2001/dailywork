import SettingsSubpageLayout from "@/components/SettingsSubpageLayout";
import BonusCalculationSettingsClient from "@/modules/overtime/components/BonusCalculationSettingsClient";

export default function BonusCalculationSettingsPage() {
  return (
    <SettingsSubpageLayout
      title="OT budget calculation"
      description="Set the defaults used to calculate estimates from your OT Records."
      sectionTitle="Overtime calculation defaults"
      sectionDescription="Set the work schedule and multipliers used for overtime estimates."
      icon="calculator"
    >
      <BonusCalculationSettingsClient />
    </SettingsSubpageLayout>
  );
}
