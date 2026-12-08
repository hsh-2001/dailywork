import Link from "next/link";
import { ArrowLeft, Radio } from "lucide-react";
import TechFeedSettingsClient from "./TechFeedSettingsClient";

export default function TechFeedSettingsPage() {
  return <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-7 lg:px-8"><div className="mx-auto max-w-5xl">
    <Link href="/settings" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"><ArrowLeft size={14} /> Settings</Link>
    <div className="mt-3"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Your workspace</p><h1 className="mt-0.5 text-xl font-medium tracking-tight text-slate-950 sm:text-2xl">Tech updates to Telegram</h1><p className="mt-1 max-w-2xl text-sm text-slate-500">Get recent YouTube and X posts about the technologies you follow.</p></div>
    <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900 sm:px-5"><Radio size={16} className="text-slate-500" /> Technology feed</div><TechFeedSettingsClient /></section>
  </div></main>;
}
