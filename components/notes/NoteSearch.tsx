import { Input } from "antd";
import { Search } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";

interface NoteSearchProps {
  value: string;
  onChange: (value: string) => void;
}

export default function NoteSearch({ value, onChange }: NoteSearchProps) {
  const { t } = useLanguage();
  return (
    <Input
      allowClear
      value={value}
      onChange={(event) => onChange(event.target.value)}
      prefix={<Search size={16} className="text-slate-400" aria-hidden="true" />}
      placeholder={t("Search notes...")}
      aria-label={t("Search notes by title or content")}
      className="!h-9 !rounded-lg"
    />
  );
}
