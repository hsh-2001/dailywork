# Set up Telegram water reminders

This guide covers the one-time Telegram service setup and the settings each user needs to configure their own destination. The saved destination is used for work log notifications, water log entries, and water reminders.

## For the app administrator

The backend Worker sends Telegram messages through an API Center service. That service must expose `POST /telegram/send`, accept the bearer credential configured as `TELEGRAM_API_TOKEN`, and pass Telegram's optional `reply_markup` field through to the Bot API `sendMessage` method so water reminder buttons are displayed. To send OT work log PDFs, it must also expose `POST /telegram/send-document`, accept authenticated `multipart/form-data` fields `chatId`, `document` (PDF), and optional `caption`, then pass the upload to Telegram's Bot API `sendDocument` method.

1. Configure the Telegram bot and its Telegram Bot API token in your API Center service.
2. Set these values on the `daily-work` Cloudflare Worker:

   ```sh
   pnpm wrangler secret put API_CENTER
   pnpm wrangler secret put TELEGRAM_API_TOKEN
   ```

   `API_CENTER` is the HTTPS base URL for the sending service. `TELEGRAM_API_TOKEN` is the bearer token that service expects when Daily Work sends a confirmation message. `TELEGRAM_CHAT_ID` is optional and acts as a default destination for users who leave their own destination blank.
3. Keep the Telegram bot webhook pointed at the API Center's `/telegram/webhook` route. Configure the API Center's `TELEGRAM_CALLBACK_URL` as `https://daily-work.senghong-learning.workers.dev/api/v1/telegram/webhook` (or your Daily Work Worker domain) so custom schedule actions are forwarded to this app. Set the API Center's `TELEGRAM_API_KEY` to the same value as the Daily Work Worker's `TELEGRAM_API_TOKEN`; the forwarded callback endpoint checks this bearer credential. The API Center handles water actions itself and forwards other callback buttons. Telegram allows one webhook URL per bot, so do not point it directly at the Daily Work Worker when using this API Center webhook.
4. Ensure the database has the reminder settings, per-user Telegram destination, and custom schedule table. Apply the SQL migrations in numeric order, including [`0019_water_reminder_telegram_chat_id.sql`](../drizzle/0019_water_reminder_telegram_chat_id.sql), [`0021_health_reminder_settings.sql`](../drizzle/0021_health_reminder_settings.sql), [`0022_modern_eye_reminder_message.sql`](../drizzle/0022_modern_eye_reminder_message.sql), [`0023_remove_default_eye_reminder_message.sql`](../drizzle/0023_remove_default_eye_reminder_message.sql), [`0026_split_health_reminder_settings.sql`](../drizzle/0026_split_health_reminder_settings.sql), [`0027_actionable_movement_reminder.sql`](../drizzle/0027_actionable_movement_reminder.sql), [`0028_movement_reminder_actions.sql`](../drizzle/0028_movement_reminder_actions.sql), [`0029_movement_reminder_action_messages.sql`](../drizzle/0029_movement_reminder_action_messages.sql), [`0030_custom_movement_actions.sql`](../drizzle/0030_custom_movement_actions.sql), [`0031_custom_schedules.sql`](../drizzle/0031_custom_schedules.sql), [`0032_custom_schedules_one_time_date.sql`](../drizzle/0032_custom_schedules_one_time_date.sql), [`0033_custom_schedule_icon.sql`](../drizzle/0033_custom_schedule_icon.sql), [`0034_telegram_water_intake.sql`](../drizzle/0034_telegram_water_intake.sql), [`0035_custom_schedule_done_button.sql`](../drizzle/0035_custom_schedule_done_button.sql), [`0036_custom_schedule_actions.sql`](../drizzle/0036_custom_schedule_actions.sql),  [`0037_custom_schedule_time_interval.sql`](../drizzle/0037_custom_schedule_time_interval.sql), and [`0038_bilingual_wellness_reminders.sql`](../drizzle/0038_bilingual_wellness_reminders.sql), then run `pnpm db:push`.
5. Deploy the backend Worker with `pnpm deploy`. The Worker has a cron trigger that checks for due reminders every minute.

## For each user

1. Add the bot to the Telegram group that should receive reminders. The bot must be allowed to send messages. If the destination is a channel, give the bot permission to post.
2. In a public supergroup, open the group profile and copy its `t.me/...` link. Enter the username with an `@` in front. For example, `t.me/dailywork0001` becomes `@dailywork0001`. Telegram's Bot API accepts public supergroup usernames; your API Center service must pass the string through as `chat_id`.
3. In Daily Work, open **Settings → Telegram**, enter the group username or numeric chat ID, and save it. Leave the field blank to use the administrator’s configured default destination, if any.
4. Select **Send test message** to verify the saved destination immediately. The result reports whether the message was delivered or why the sender rejected it.
5. In **Settings → Telegram**, turn on Telegram delivery and, if desired, scheduled water reminders. Set the water interval in **Daily Tracking → Water**. Enable eye-break and movement schedules in their respective tabs. Each reminder uses its own interval and optional message, and the Worker cron delivers it when the site is closed.

Users can customize the water, eye-break, and movement reminder messages in their matching **Daily Tracking** tabs. The eye-break field controls the complete Telegram message, including the 20-20-20 guidance; line breaks are preserved. Movement reminders include five suggested actions with descriptions. Users can select one action to repeat, select multiple actions to have one chosen randomly each time, add or remove actions, and edit each action's title and description. Telegram previews are generated from the title and description. The water message can include `{servingMl}`, `{goalMl}`, `{interval}`, and `{trackingUrl}` placeholders, which are filled from that user's reminder settings. Existing water message text without placeholders keeps the standard hydration details appended.

The **Daily Tracking → Other** tab lets users create, edit, pause, and delete their own routines. Each can have a title, optional description, time, repeat days, a one-time date, or an interval with a daily start and end time. Interval routines send at the selected frequency between those times on selected weekdays. Times use `Asia/Phnom_Penh`, matching the timezone shown in the schedule editor. Inactive routines and routines with notifications off never send. Custom routines are separate from the built-in water, eye-break, and movement reminders. The worker checks once a minute, sends recurring routines at most once per scheduled occurrence, observes the user's quiet hours, retries failed Telegram deliveries, and deactivates a one-time routine after successful delivery.

Water reminder messages include an **I drank … ml** button. Tapping it sends a Telegram callback to the Worker, which records one serving in the user's water log and sends a confirmation message in the same Telegram chat without opening a browser page. Each reminder button expires after 24 hours and can only be applied once. Water totals in Daily Tracking are loaded from the server.

The first interval-based reminder is scheduled one interval after the settings are saved. The site does not need to remain open for Telegram delivery.

## Troubleshooting

- **Settings will not load or save:** confirm the database migration for `telegram_chat_id` was applied, then deploy the updated Worker.
- **A Done button says “This button action is not configured”:** the API Center's `TELEGRAM_CALLBACK_URL` is missing or incorrect. Point it to `https://daily-work.senghong-learning.workers.dev/api/v1/telegram/webhook` (or your configured Worker domain), and ensure the API Center's `TELEGRAM_API_KEY` matches the Daily Work Worker's `TELEGRAM_API_TOKEN`. The API Center should remain the Telegram webhook; its `callback_query` updates are forwarded to this app.
- **No reminder arrives:** check that the relevant reminder and **Send to Telegram** are on, the saved destination is correct, the database migrations are applied, and the bot is in the group with permission to send.
- **Username rejected by the sending service:** try the numeric chat ID instead. Telegram's Bot API accepts public supergroup usernames, but a custom API Center integration may require a numeric ID. An administrator of the bot/API Center can retrieve that ID from a Telegram bot update or the sending service.
- **Private group:** enter its numeric chat ID; an administrator of the bot/API Center can retrieve that ID from a Telegram bot update or the sending service.
- **Still not working:** check the Cloudflare Worker logs for missing credentials, an invalid API Center URL, or a failed `/telegram/send` response.
