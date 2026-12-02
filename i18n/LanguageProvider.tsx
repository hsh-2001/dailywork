"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type Language = "en" | "km";
type Dictionary = Record<string, string>;

const translations: Record<Language, Dictionary> = {
  en: {},
  km: {
    "Your work, organized": "រៀបចំការងាររបស់អ្នក",
    Dashboard: "ផ្ទាំងគ្រប់គ្រង",
    "Work logs": "កំណត់ត្រាការងារ",
    "Daily Tracking": "ការតាមដានប្រចាំថ្ងៃ",
    Bonus: "ប្រាក់រង្វាន់",
    Settings: "ការកំណត់",
    "Your workspace": "កន្លែងធ្វើការរបស់អ្នក",
    Profile: "ប្រវត្តិរូប",
    "Update your name and account details.": "ធ្វើបច្ចុប្បន្នភាពឈ្មោះ និងព័ត៌មានគណនីរបស់អ្នក។",
    "Manage your Daily Work preferences and account options.": "គ្រប់គ្រងចំណូលចិត្ត Daily Work និងជម្រើសគណនីរបស់អ្នក។",
    Language: "ភាសា",
    English: "អង់គ្លេស",
    Khmer: "ខ្មែរ",
    "Daily wellbeing": "សុខុមាលភាពប្រចាំថ្ងៃ",
    "Track hydration, eye breaks, movement, and your own routines.": "តាមដានការផឹកទឹក ការសម្រាកភ្នែក ចលនា និងទម្លាប់ផ្ទាល់ខ្លួនរបស់អ្នក។",
    Water: "ទឹក",
    "Eye care": "ការថែរក្សាភ្នែក",
    Movement: "ចលនា",
    Other: "ផ្សេងៗ",
    "Your routines": "ទម្លាប់របស់អ្នក",
    "Build reminders around the activities that make your day work better.": "បង្កើតការរំលឹកសម្រាប់សកម្មភាពដែលជួយឱ្យថ្ងៃរបស់អ្នកកាន់តែប្រសើរ។",
    schedule: "កាលវិភាគ",
    schedules: "កាលវិភាគ",
    active: "សកម្ម",
    "Schedule is active": "កាលវិភាគកំពុងដំណើរការ",
    "Schedule is paused": "កាលវិភាគត្រូវបានផ្អាក",
    "Every day": "រាល់ថ្ងៃ",
    Weekdays: "ថ្ងៃធ្វើការ",
    Weekends: "ចុងសប្តាហ៍",
    Mon: "ចន្ទ",
    Tue: "អង្គារ",
    Wed: "ពុធ",
    Thu: "ព្រហស្បតិ៍",
    Fri: "សុក្រ",
    Sat: "សៅរ៍",
    Sun: "អាទិត្យ",
    "Schedule time": "ម៉ោងកំណត់",
    "Start time": "ម៉ោងចាប់ផ្តើម",
    "Schedule date": "កាលបរិច្ឆេទកំណត់",
    "Schedule name": "ឈ្មោះកាលវិភាគ",
    "Add schedule": "បន្ថែមកាលវិភាគ",
    "Edit schedule": "កែសម្រួលកាលវិភាគ",
    Save: "រក្សាទុក",
    Cancel: "បោះបង់",
    Delete: "លុប",
    Edit: "កែសម្រួល",
    "Once": "ម្ដង",
    Daily: "រាល់ថ្ងៃ",
    Morning: "ពេលព្រឹក",
    Afternoon: "ពេលរសៀល",
    Evening: "ពេលល្ងាច",
    Night: "ពេលយប់",
    Workspace: "កន្លែងធ្វើការ",
    "Salary & tax": "ប្រាក់ខែ និងពន្ធ",
    "Bonus calculation": "ការគណនាប្រាក់រង្វាន់",
    "Choose where work logs and health reminders are sent.": "ជ្រើសរើសកន្លែងទទួលកំណត់ត្រាការងារ និងការរំលឹកសុខភាព។",
    "Set default salary and overtime tax for bonus estimates.": "កំណត់ប្រាក់ខែ និងពន្ធម៉ោងបន្ថែមលំនាំដើមសម្រាប់ការប៉ាន់ស្មានប្រាក់រង្វាន់។",
    "Set workdays, hours, weekday, holiday, and special-day rates.": "កំណត់ថ្ងៃធ្វើការ ម៉ោងធ្វើការ និងអត្រាសម្រាប់ថ្ងៃធម្មតា ថ្ងៃឈប់សម្រាក និងថ្ងៃពិសេស។",
    Projects: "គម្រោង",
    "Create and update the projects available in work logs.": "បង្កើត និងធ្វើបច្ចុប្បន្នភាពគម្រោងសម្រាប់កំណត់ត្រាការងារ។",
    Telegram: "Telegram",
    "Add your first schedule": "បន្ថែមកាលវិភាគដំបូង",
    "Schedules could not load": "មិនអាចផ្ទុកកាលវិភាគបានទេ",
    Retry: "ព្យាយាមម្ដងទៀត",
    "No custom schedules yet. Add a routine to create your first reminder.": "មិនទាន់មានកាលវិភាគផ្ទាល់ខ្លួនទេ។ បន្ថែមទម្លាប់មួយ ដើម្បីបង្កើតការរំលឹកដំបូង។",
    "Delete this schedule?": "លុបកាលវិភាគនេះមែនទេ?",
    "This action cannot be undone.": "មិនអាចត្រឡប់សកម្មភាពនេះវិញបានទេ។",
    "Telegram on": "Telegram បើក",
    "No notification": "គ្មានការជូនដំណឹង",
    Active: "សកម្ម",
    Inactive: "អសកម្ម",
    Done: "រួចរាល់",
    Disable: "បិទ",
    Enable: "បើក",
    Custom: "ផ្ទាល់ខ្លួន",
    Interval: "ចន្លោះពេល",
    "Select at least one day.": "ជ្រើសរើសយ៉ាងហោចណាស់មួយថ្ងៃ។",
    "Telegram notification": "ការជូនដំណឹងតាម Telegram",
    "Send a message at the scheduled time.": "ផ្ញើសារនៅម៉ោងដែលបានកំណត់។",
    "Add a Done button": "បន្ថែមប៊ូតុងរួចរាល់",
    "Let me mark this reminder done from Telegram.": "អនុញ្ញាតឱ្យខ្ញុំសម្គាល់ការរំលឹកថារួចរាល់តាម Telegram។",
    "Schedule status": "ស្ថានភាពកាលវិភាគ",
    "Inactive schedules never send notifications.": "កាលវិភាគអសកម្មមិនផ្ញើការជូនដំណឹងទេ។",
    "Choose the days of the week for this routine.": "ជ្រើសរើសថ្ងៃក្នុងសប្តាហ៍សម្រាប់ទម្លាប់នេះ។",
    "Repeat from the scheduled time through the end time on selected days.": "រំលឹកម្តងហើយម្តងទៀតចាប់ពីម៉ោងកំណត់ដល់ម៉ោងបញ្ចប់ នៅថ្ងៃដែលបានជ្រើសរើស។",
    "Choose a reminder icon": "ជ្រើសរើសរូបតំណាងការរំលឹក",
    "e.g. Take a short walk": "ឧ. ដើរលេងបន្តិច",
    "Telegram message (optional)": "សារ Telegram (ជាជម្រើស)",
    "Custom schedule Telegram message": "សារ Telegram សម្រាប់កាលវិភាគផ្ទាល់ខ្លួន",
    "Write the message to send with this routine": "សរសេរសារដែលត្រូវផ្ញើជាមួយទម្លាប់នេះ",
    "The first reminder is sent at this time.": "ការរំលឹកដំបូងនឹងផ្ញើនៅម៉ោងនេះ។",
    "Repeat interval": "ចន្លោះពេលរំលឹក",
    "How often to send the reminder.": "កំណត់ថាត្រូវផ្ញើការរំលឹកញឹកញាប់ប៉ុណ្ណា។",
    "Stop time": "ម៉ោងបញ្ឈប់",
    "No reminders will be sent after this time.": "មិនផ្ញើការរំលឹកទៀតទេបន្ទាប់ពីម៉ោងនេះ។",
    Repeat: "ការធ្វើម្តងទៀត",
    "Days of week": "ថ្ងៃក្នុងសប្តាហ៍",
    "Times use {timezone}. Turn on Telegram delivery in Settings → Telegram to receive messages.": "ម៉ោងប្រើតំបន់ពេលវេលា {timezone}។ បើកការផ្ញើ Telegram ក្នុងការកំណត់ → Telegram ដើម្បីទទួលសារ។",
    "Custom schedule": "កាលវិភាគផ្ទាល់ខ្លួន",
    "Once · ": "ម្ដង · ",
    every: "រៀងរាល់",
    "Daily goal": "គោលដៅប្រចាំថ្ងៃ",
    "Serving size": "បរិមាណក្នុងមួយដង",
    "Scheduled water reminders": "ការរំលឹកផឹកទឹកតាមកាលវិភាគ",
    "Send a water reminder on your chosen schedule.": "ផ្ញើការរំលឹកផឹកទឹកតាមកាលវិភាគដែលអ្នកបានជ្រើសរើស។",
    "Remind me every": "រំលឹកខ្ញុំរៀងរាល់",
    "Open Telegram settings →": "បើកការកំណត់ Telegram →",
    "Settings saved": "បានរក្សាទុកការកំណត់",
    "Settings could not sync": "មិនអាចធ្វើសមកាលកម្មការកំណត់បានទេ",
    "Water reminder settings could not be saved.": "មិនអាចរក្សាទុកការកំណត់ការរំលឹកផឹកទឹកបានទេ។",
    "Telegram delivery must also be enabled in Settings → Telegram.": "ត្រូវបើកការផ្ញើ Telegram ក្នុងការកំណត់ → Telegram ផងដែរ។",
    "Saving…": "កំពុងរក្សាទុក…",
    "Daily water goal": "គោលដៅផឹកទឹកប្រចាំថ្ងៃ",
    "Water serving size": "បរិមាណទឹកក្នុងមួយដង",
    of: "ក្នុងចំណោម",
    "ml daily goal": "មីលីលីត្រ ជាគោលដៅប្រចាំថ្ងៃ",
    "Send once on the date you choose, then pause this schedule.": "ផ្ញើម្ដងនៅកាលបរិច្ឆេទដែលអ្នកជ្រើសរើស រួចផ្អាកកាលវិភាគនេះ។",
    "Send every day at the selected time.": "ផ្ញើរាល់ថ្ងៃនៅម៉ោងដែលបានជ្រើសរើស។",
    "Send Monday through Friday.": "ផ្ញើពីថ្ងៃចន្ទដល់ថ្ងៃសុក្រ។",
    "Send on Saturday and Sunday.": "ផ្ញើនៅថ្ងៃសៅរ៍ និងថ្ងៃអាទិត្យ។",
    "Custom reminder message": "សាររំលឹកផ្ទាល់ខ្លួន",
    "Write a short reminder": "សរសេរការរំលឹកខ្លីមួយ",
    "Today's water": "ទឹកដែលបានផឹកថ្ងៃនេះ",
    "of ": "ក្នុងចំណោម ",
    " ml daily goal": " មីលីលីត្រ ជាគោលដៅប្រចាំថ្ងៃ",
    " of your daily goal": " នៃគោលដៅប្រចាំថ្ងៃរបស់អ្នក",
    "Add ": "បន្ថែម ",
    "Daily eye break goal": "គោលដៅសម្រាកភ្នែកប្រចាំថ្ងៃ",
    "Scheduled eye reminders": "ការរំលឹកសម្រាកភ្នែកតាមកាលវិភាគ",
    "20-20-20 eye rest routine": "ទម្លាប់សម្រាកភ្នែក 20-20-20",
    "Daily movement goal": "គោលដៅចលនាប្រចាំថ្ងៃ",
    "Scheduled movement reminders": "ការរំលឹកចលនាតាមកាលវិភាគ",
    "A prompt to stand, stretch, or walk": "ការរំលឹកឱ្យឈរ លាតសន្ធឹង ឬដើរ",
    "Movement prompts": "ការណែនាំចលនា",
    "Pick what you’d like to do during a break.": "ជ្រើសរើសសកម្មភាពដែលអ្នកចង់ធ្វើពេលសម្រាក។",
    "Randomize all": "ចៃដន្យទាំងអស់",
    "Action title": "ចំណងជើងសកម្មភាព",
    Description: "ការពិពណ៌នា",
    "Telegram preview": "មើលសារជាមុនក្នុង Telegram",
    "Add movement action": "បន្ថែមសកម្មភាពចលនា",
    "Goal reached": "សម្រេចគោលដៅហើយ",
    "Try the 20-20-20 routine: every 20 minutes, look about 20 feet away for 20 seconds.": "សាកល្បងទម្លាប់ 20-20-20៖ រៀងរាល់ 20 នាទី មើលទៅចម្ងាយប្រហែល 6 ម៉ែត្រ រយៈពេល 20 វិនាទី។",
    "Log an eye break": "កត់ត្រាការសម្រាកភ្នែក",
    Undo: "មិនធ្វើវិញ",
    "Track a walk, stretch, or any time you get up and move.": "កត់ត្រាការដើរ លាតសន្ធឹង ឬពេលណាដែលអ្នកក្រោកធ្វើចលនា។",
    "Add 5 minutes": "បន្ថែម 5 នាទី",
    "Add 10 minutes": "បន្ថែម 10 នាទី",
    "Undo 5": "ដក 5 នាទីវិញ",
  },
};

type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; t: (text: string) => string };
const LanguageContext = createContext<LanguageContextValue | null>(null);
const STORAGE_KEY = "daily-work-language";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const initial = saved === "km" || saved === "en"
      ? saved
      : window.navigator.language.toLowerCase().startsWith("km") ? "km" : "en";
    setLanguage(initial);
  }, []);

  const changeLanguage = useCallback((next: Language) => {
    window.localStorage.setItem(STORAGE_KEY, next);
    setLanguage(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: changeLanguage,
    t: (text) => translations[language][text] ?? text,
  }), [language, changeLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
