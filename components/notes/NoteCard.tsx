import { Button, Dropdown } from "antd";
import type { MenuProps } from "antd";
import { CalendarClock, Check, Circle, MoreHorizontal, Pin, StickyNote } from "lucide-react";
import dayjs from "dayjs";
import type { INoteResponse } from "@/shares/dtos/note/note";
import NoteContent from "@/components/notes/NoteContent";
import { useLanguage } from "@/i18n/LanguageProvider";
import "dayjs/locale/km";

interface NoteCardProps {
  note: INoteResponse;
  onOpen: (note: INoteResponse) => void;
  onEdit: (note: INoteResponse) => void;
  onTogglePin: (note: INoteResponse) => void;
  onToggleStatus: (note: INoteResponse) => void;
  onDelete: (note: INoteResponse) => void;
  isPinning: boolean;
}

export default function NoteCard({
  note,
  onOpen,
  onEdit,
  onTogglePin,
  onToggleStatus,
  onDelete,
  isPinning,
}: NoteCardProps) {
  const { t, language } = useLanguage();
  const items: MenuProps["items"] = [
    { key: "edit", label: t("Edit note") },
    { key: "status", label: t(note.status === "COMPLETED" ? "Mark active" : "Mark completed"), icon: note.status === "COMPLETED" ? <Circle size={14} /> : <Check size={14} /> },
    { key: "pin", label: t(note.pinned ? "Unpin note" : "Pin note") },
    { type: "divider" },
    { key: "delete", label: t("Delete note"), danger: true },
  ];

  const handleAction: MenuProps["onClick"] = ({ key }) => {
    if (key === "edit") onEdit(note);
    if (key === "pin") onTogglePin(note);
    if (key === "status") onToggleStatus(note);
    if (key === "delete") onDelete(note);
  };

  return (
    <article
      role="link"
      tabIndex={0}
      onClick={() => onOpen(note)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(note);
        }
      }}
      className="group flex min-h-36 cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-500 sm:px-4 sm:py-4"
    >
      <div className="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-400 ring-1 ring-slate-200/70 sm:flex">
        <StickyNote size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-sm font-semibold text-slate-900 sm:text-[15px]">{note.title}</h2>
          {note.pinned && <Pin size={13} className="shrink-0 fill-slate-500 text-slate-500" aria-label={t("Pinned")} role="img" />}
        </div>
        <div className="mt-1.5 line-clamp-3 max-h-12 overflow-hidden text-xs leading-4 text-slate-500 [&_blockquote]:border-slate-200 [&_blockquote]:pl-2 [&_h1]:text-sm [&_h2]:text-xs [&_h3]:text-xs">
          <NoteContent content={note.content} />
        </div>
        {note.status === "COMPLETED" && <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold leading-4 text-emerald-700 ring-1 ring-inset ring-emerald-200"><Check size={11} aria-hidden="true" />{t("Completed")}</span>}
        {note.deadline && (() => {
          const deadline = dayjs(note.deadline).locale(language);
          const overdue = note.status !== "COMPLETED" && deadline.isBefore(dayjs(), "day");
          const dueToday = deadline.isSame(dayjs(), "day");
          const label = t(overdue ? "Overdue" : dueToday ? "Due today" : "Due");
          const badgeColor = overdue
            ? "bg-red-50 text-red-700 ring-red-200"
            : dueToday
              ? "bg-amber-50 text-amber-700 ring-amber-200"
              : "bg-blue-50 text-blue-700 ring-blue-200";
          return <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-4 ring-1 ring-inset ${badgeColor}`}>
            <CalendarClock size={11} aria-hidden="true" />
            <time dateTime={note.deadline}>{label} · {deadline.format("MMM D, YYYY")}</time>
          </span>;
        })()}
      </div>
      <time className="hidden shrink-0 text-xs text-slate-400 md:block" dateTime={note.updatedAt}>
        {dayjs(note.updatedAt).locale(language).format("MMM D, YYYY")}
      </time>
      <div onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
        <Dropdown menu={{ items, onClick: handleAction }} trigger={["click"]} placement="bottomRight">
          <Button type="text" size="small" icon={<MoreHorizontal size={18} />} aria-label={t("Actions for {title}").replace("{title}", note.title)} title={t("Note actions")} disabled={isPinning} className="!h-9 !w-9 !min-w-9 !text-slate-500 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100" />
        </Dropdown>
      </div>
    </article>
  );
}
