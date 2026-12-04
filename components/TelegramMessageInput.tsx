"use client";

import { useId, useRef, useState } from "react";
import { Button, Dropdown, Input, Popover, Tooltip, Typography } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import { Bold, Code2, EyeOff, Italic, Link2, MoreHorizontal, Smile, Strikethrough, Underline } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";

const FORMATS = [
  { title: "Bold", marker: "*", icon: Bold },
  { title: "Italic", marker: "_", icon: Italic },
  { title: "Underline", marker: "__", icon: Underline },
  { title: "Strikethrough", marker: "~", icon: Strikethrough },
  { title: "Spoiler", marker: "||", icon: EyeOff },
  { title: "Code", marker: "`", icon: Code2 },
  { title: "Link", marker: "link", icon: Link2 },
];

const MORE_MENU = [
  { key: "mention", label: "Mention by Telegram ID" },
  { key: "custom-emoji", label: "Custom emoji" },
  { type: "divider" as const },
  { key: "quote", label: "Quote" },
  { key: "expandable-quote", label: "Expandable quote" },
  { key: "code-block", label: "Code block" },
];

const EMOJI_GROUPS = [
  { name: "Smileys", emojis: "😀 😃 😄 😁 😆 😅 😂 🙂 🙃 🫠 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😏 😒 🙄 😬 😮‍💨 🤥 🫨 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👻 👽 👾 🤖 🎃" },
  { name: "Hands & people", emojis: "👋 🤚 🖐️ ✋ 🖖 🫱 🫲 🫳 🫴 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦿 🦵 🦶 👂 🦻 👃 🧠 🫀 🫁 🦷 🦴 👀 👁️ 👅 👄 🫦" },
  { name: "Hearts & symbols", emojis: "💋 💌 💘 💝 💖 💗 💓 💞 💕 💟 ❣️ 💔 ❤️‍🔥 ❤️‍🩹 ❤️ 🩷 🧡 💛 💚 💙 🩵 💜 🤎 🖤 🩶 🤍 💯 💢 💥 💫 💦 💨 🕳️ 💬 👁️‍🗨️ 🗨️ 🗯️ 💭 💤 ✨ 🌟 ⭐️ 🌈 ☀️ 🔥 🎉 🎊 🎈 🎁 🏆 🥇 ✅ ❌ ⚠️ ❓ ❗️ ➕ ➖ ➗ ♻️ 🔔 🔕 📌 📍" },
  { name: "Animals & nature", emojis: "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐻‍❄️ 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐒 🐔 🐧 🐦 🐤 🐣 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🪱 🐛 🦋 🐌 🐞 🐜 🪰 🦟 🦗 🕷️ 🦂 🐢 🐍 🦎 🐙 🦑 🦀 🦞 🦐 🐠 🐟 🐬 🐳 🦈 🐊 🐅 🐆 🦓 🦍 🦧 🐘 🦛 🦏 🐪 🦒 🦘 🦬 🐄 🐎 🐖 🐏 🐑 🦙 🐐 🦌 🐕 🦮 🐈 🐓 🦃 🦚 🦜 🦢 🦩 🕊️ 🐇 🦝 🦨 🦡 🦦 🦥 🐁 🐀 🐿️ 🦔 🐾 🌵 🌲 🌳 🌴 🌱 🌿 ☘️ 🍀 🍁 🍂 🍃 🌷 🌹 🥀 🌺 🌸 🌼 🌻 🌞 🌝 🌛 🌜🌚 🌕 🌖 🌗 🌘 🌑 🌒 🌓 🌔 🌙⭐️" },
  { name: "Food & drink", emojis: "🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🫒 🥑 🍆 🥔 🥕 🌽 🌶️ 🫑 🥒 🥬 🥦 🧄 🧅 🍄 🥜 🌰 🍞 🥐 🥖 🫓 🥨 🥯 🥞 🧇 🧀 🍖 🍗 🥩 🥓 🍔 🍟 🍕 🌭 🥪 🌮 🌯 🫔 🥙 🧆 🥚 🍳 🥘 🍲 🫕 🥣 🥗 🍿 🧈 🧂 🥫 🍱 🍘 🍙 🍚 🍛 🍜 🍝 🍠 🍢 🍣 🍤 🍥 🥮 🍡 🥟 🥠 🥡 🦪 🍦 🍧 🍨 🍩 🍪 🎂 🍰 🧁 🥧 🍫 🍬 🍭 🍮 🍯 🍼 🥛 ☕️ 🫖 🍵 🍶 🍾 🍷 🍸 🍹 🍺 🍻 🥂 🥃 🫗 🧋 🧃 🧉" },
  { name: "Activities & travel", emojis: "⚽️ 🏀 🏈 ⚾️ 🥎 🎾 🏐 🏉 🥏 🎱 🪀 🏓 🏸 🏒 🏑 🥍 🏏 🪃 🥅 ⛳️ 🪁 🏹 🎣 🤿 🥊 🥋 🎽 🛹 🛼 🛷 ⛸️ 🥌 🎿 ⛷️ 🏂 🏋️ 🤼 🤸 ⛹️ 🤺 🏇 🧘 🏄 🏊 🤽 🚣 🧗 🚵 🚴 🏆 🥇 🥈 🥉 🏅 🎖️ 🎗️ 🎫 🎟️ 🎪 🤹 🎭 🩰 🎨 🎬 🎤 🎧 🎼 🎹 🥁 🪘 🎷 🎺 🎸 🪕 🎻 🎲 ♟️ 🎯 🎳 🎮 🕹️ 🎰 🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚐 🚚 🚜 🛵 🚲 🛴 🚂 ✈️ 🛫 🛬 🚀 🛸 🚁 ⛵️ 🚤 🛳️ 🚢" },
  { name: "Objects", emojis: "⌚️ 📱 💻 ⌨️ 🖥️ 🖨️ 🖱️ 🖲️ 💽 💾 💿 📀 📷 📸 📹 🎥 📞 ☎️ 📺 📻 🎙️ 🎚️ 🎛️ 🧭 ⏱️ ⏰ ⌛️ 📡 🔋 🪫 🔌 💡 🔦 🕯️ 🪔 🧯 🛢️ 💸 💵 💴 💶 💷 💰 💳 🧾 💎 ⚖️ 🪜 🧰 🪛 🔧 🔨 ⚒️ 🛠️ ⛏️ 🪚 🔩 ⚙️ 🧱 🪨 🪵 🛏️ 🛋️ 🪑 🚪 🪞 🪟 🛒 🎁 🎀 🎊 🎉 🎈 🎏 🎐 🧧 ✉️ 📩 📦 📫 📬 📭 📮 📜 📃 📄 📑 🧾 📊 📈 📉 🗒️ 📝 📆 📅 🗓️ 📇 📋 📁 📂 🗃️ 🗄️ 🗑️ 🔒 🔓 🔏 🔐 🔑 🗝️" },
  { name: "Flags", emojis: "🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈 🏳️‍⚧️ 🏴‍☠️ 🇺🇸 🇬🇧 🇰🇭 🇯🇵 🇰🇷 🇨🇳 🇹🇭 🇻🇳 🇸🇬 🇲🇾 🇮🇩 🇵🇭 🇦🇺 🇨🇦 🇫🇷 🇩🇪 🇮🇹 🇪🇸 🇧🇷 🇮🇳 🇳🇿 🇺🇦 🇵🇸 🇺🇳" },
].map((group) => ({ ...group, items: group.emojis.split(/\s+/).filter(Boolean) }));

function renderInlinePreview(value: string): React.ReactNode[] {
  const pattern = /(!?\[[^\]]+\]\([^\s)]+\)|\|\|.+?\|\||__.+?__|\*.+?\*|_.+?_|~.+?~|`[^`\n]+`)/g;
  return value.split(pattern).filter(Boolean).map((part, index) => {
    const link = part.match(/^(!?)\[([^\]]+)\]\(([^)]+)\)$/);
    if (link?.[1]) return <span key={index} title="Telegram custom emoji">{link[2]}</span>;
    if (link) return <a key={index} href={link[3]} className="text-sky-700 underline" onClick={(event) => event.preventDefault()}>{link[2]}</a>;
    if (part.startsWith("||") && part.endsWith("||")) return <span key={index} className="rounded bg-slate-800 px-1 text-slate-800 hover:text-white">{part.slice(2, -2)}</span>;
    if (part.startsWith("__") && part.endsWith("__")) return <u key={index}>{part.slice(2, -2)}</u>;
    if (part.startsWith("*") && part.endsWith("*")) return <strong key={index}>{part.slice(1, -1)}</strong>;
    if (part.startsWith("_") && part.endsWith("_")) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith("~") && part.endsWith("~")) return <s key={index}>{part.slice(1, -1)}</s>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index} className="rounded bg-slate-100 px-1">{part.slice(1, -1)}</code>;
    return <span key={index}>{part}</span>;
  });
}

function renderPreview(value: string): React.ReactNode[] {
  const lines = value.split("\n");
  const preview: React.ReactNode[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index].startsWith("```")) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith("```")) codeLines.push(lines[index++]);
      preview.push(<pre key={`code-${index}`} className="overflow-x-auto rounded bg-slate-100 p-2 font-mono text-xs">{codeLines.join("\n")}</pre>);
      continue;
    }
    const expandable = lines[index].startsWith(">> ");
    if (expandable || lines[index].startsWith("> ")) {
      const quoteLines: string[] = [];
      const prefix = expandable ? ">> " : "> ";
      while (index < lines.length && lines[index].startsWith(prefix)) quoteLines.push(lines[index++].slice(prefix.length));
      index -= 1;
      const quote = <blockquote className="border-l-2 border-slate-300 pl-2 text-slate-600">{quoteLines.map((line, lineIndex) => <span key={lineIndex}>{lineIndex > 0 && <br />}{renderInlinePreview(line)}</span>)}</blockquote>;
      preview.push(expandable
        ? <details key={`quote-${index}`} className="rounded border border-slate-200 p-2"><summary className="cursor-pointer text-xs text-slate-500">Expandable quote</summary>{quote}</details>
        : <span key={`quote-${index}`}>{quote}</span>);
      continue;
    }
    preview.push(<span key={`line-${index}`}>{index > 0 && <br />}{renderInlinePreview(lines[index])}</span>);
  }
  return preview;
}

type Props = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  ariaLabel: string;
  maxLength?: number;
  rows?: number;
  placeholder?: string;
  onBlur?: () => void;
};

export default function TelegramMessageInput({ value, onChange, label, ariaLabel, maxLength = 500, rows = 4, placeholder, onBlur }: Props) {
  const { t } = useLanguage();
  const inputRef = useRef<TextAreaRef | null>(null);
  const inputId = useId();
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [emojiSearch, setEmojiSearch] = useState("");

  function insertEmoji(emoji: string) {
    const input = inputRef.current?.resizableTextArea?.textArea;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const next = `${value.slice(0, start)}${emoji}${value.slice(end)}`;
    onChange(next);
    setEmojiPickerOpen(false);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  const emojiPicker = <div className="w-72 sm:w-80">
    <Input aria-label={t("Search emoji")} placeholder={t("Search emoji")} allowClear value={emojiSearch} onChange={(event) => setEmojiSearch(event.target.value)} />
    <div className="mt-2 max-h-72 space-y-3 overflow-y-auto pr-1">
      {EMOJI_GROUPS.map((group) => {
        const query = emojiSearch.trim().toLowerCase();
        const items = query && !group.name.toLowerCase().includes(query)
          ? group.items.filter((emoji) => emoji.includes(query))
          : group.items;
        if (!items.length) return null;
        return <section key={group.name}>
          <Typography.Text type="secondary" className="mb-1 block text-xs">{t(group.name)}</Typography.Text>
          <div className="grid grid-cols-8 gap-1">
            {items.map((emoji, index) => <button key={`${emoji}-${index}`} type="button" title={`Insert ${emoji}`} aria-label={`Insert emoji ${emoji}`} className="flex size-8 items-center justify-center rounded text-xl hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-500" onMouseDown={(event) => event.preventDefault()} onClick={() => insertEmoji(emoji)}>{emoji}</button>)}
          </div>
        </section>;
      })}
      {emojiSearch && !EMOJI_GROUPS.some((group) => group.name.toLowerCase().includes(emojiSearch.trim().toLowerCase()) || group.items.some((emoji) => emoji.includes(emojiSearch.trim()))) && <Typography.Text type="secondary">{t("No matching emoji")}</Typography.Text>}
    </div>
  </div>;

  function insertFormat(marker: string) {
    const input = inputRef.current?.resizableTextArea?.textArea;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const selected = value.slice(start, end);
    let replacement: string;
    let cursorWithin = 0;
    if (marker === "link") {
      const url = window.prompt("Enter a link (https://…):");
      if (!url) return;
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error();
      } catch { return; }
      replacement = `[${selected || "link text"}](${url})`;
      cursorWithin = 1 + (selected || "link text").length;
    } else if (marker === "mention") {
      const userId = window.prompt("Enter the person’s numeric Telegram user ID:");
      if (!userId || !/^\d+$/.test(userId)) return;
      replacement = `[@${selected || "name"}](tg://user?id=${userId})`;
      cursorWithin = 1 + (selected || "name").length;
    } else if (marker === "custom-emoji") {
      const emojiId = window.prompt("Enter the Telegram custom emoji ID:");
      if (!emojiId || !/^\d+$/.test(emojiId)) return;
      const emoji = selected || "😀";
      replacement = `![${emoji}](tg://emoji?id=${emojiId})`;
      cursorWithin = 2 + emoji.length;
    } else if (marker === "quote" || marker === "expandable-quote") {
      const prefix = marker === "quote" ? "> " : ">> ";
      replacement = (selected || "Quoted text").split("\n").map((line) => `${prefix}${line}`).join("\n");
      cursorWithin = prefix.length + (selected || "Quoted text").length;
    } else if (marker === "code-block") {
      const language = window.prompt("Optional code language (for example, js or python):", "") ?? "";
      if (language && !/^[a-zA-Z0-9_+-]{1,32}$/.test(language)) return;
      replacement = `\`\`\`${language}\n${selected || "code"}\n\`\`\``;
      cursorWithin = 4 + language.length + (selected || "code").length;
    } else {
      replacement = `${marker}${selected || "text"}${marker}`;
      cursorWithin = marker.length + (selected || "text").length;
    }
    const next = `${value.slice(0, start)}${replacement}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      input.focus();
      const cursor = selected ? start + replacement.length : start + cursorWithin;
      input.setSelectionRange(cursor, cursor);
    });
  }

  return <div className="w-full min-w-0 max-w-full">
    <label htmlFor={inputId} className="text-sm font-medium text-slate-700">{label}</label>
    <div className="mt-1.5 flex w-full min-w-0 max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-t-lg border border-b-0 border-slate-200 bg-slate-50 p-1.5" role="toolbar" aria-label={t("Message formatting")}>
      <Popover trigger="click" placement="bottomLeft" open={emojiPickerOpen} onOpenChange={setEmojiPickerOpen} content={emojiPicker} title={t("Choose an emoji")}>
        <Tooltip title={t("Insert emoji")}><Button className="shrink-0" htmlType="button" size="small" aria-label={t("Choose emoji")} icon={<Smile size={15} />} /></Tooltip>
      </Popover>
      {FORMATS.map(({ title, marker, icon: Icon }) => <Tooltip key={title} title={t(title)}>
        <Button className="shrink-0" htmlType="button" size="small" aria-label={t(title)} onMouseDown={(event) => event.preventDefault()} onClick={() => insertFormat(marker)} icon={<Icon size={15} />} />
      </Tooltip>)}
      <Dropdown menu={{ items: MORE_MENU.map((item) => item.type === "divider" ? item : { ...item, label: t(item.label) }), onClick: ({ key }) => insertFormat(key) }} trigger={["click"]}>
        <Button className="shrink-0" htmlType="button" size="small" aria-label={t("More formatting options")} title={t("More formatting options")} onMouseDown={(event) => event.preventDefault()} icon={<MoreHorizontal size={16} />} />
      </Dropdown>
    </div>
    <Input.TextArea id={inputId} ref={inputRef} aria-label={ariaLabel} value={value} maxLength={maxLength} rows={rows} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} onBlur={onBlur} className="rounded-t-none!" />
    <div className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
      <div className="mb-1 flex items-center justify-between gap-2">
        <Typography.Text type="secondary" className="text-xs">{t("Live Telegram preview · updates as you type")}</Typography.Text>
        <Typography.Text type="secondary" className="text-xs">{value.length}/{maxLength}</Typography.Text>
      </div>
      <div className="min-h-6 whitespace-pre-wrap break-words rounded-lg bg-[#eff7ff] px-3 py-2 text-sm text-slate-800">{value ? renderPreview(value) : <span className="text-slate-400">{t("Your formatted message will appear here")}</span>}</div>
    </div>
  </div>;
}
