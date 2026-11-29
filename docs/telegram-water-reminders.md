# Set up Telegram water reminders

This guide covers the one-time Telegram service setup and the settings each user needs to configure their own destination. The saved destination is used for work log notifications, water log entries, and water reminders.

## For the app administrator

The backend Worker sends reminders through an API Center service. That service must expose `POST /telegram/send` and accept the bearer credential configured as `TELEGRAM_API_TOKEN`.

1. Configure the Telegram bot and its Telegram Bot API token in your API Center service.
2. Set these values on the `daily-work` Cloudflare Worker:

   ```sh
   pnpm wrangler secret put API_CENTER
   pnpm wrangler secret put TELEGRAM_API_TOKEN
   ```

   `API_CENTER` is the HTTPS base URL for the sending service. `TELEGRAM_API_TOKEN` is the bearer token that service expects. `TELEGRAM_CHAT_ID` is optional and acts as a default destination for users who leave their own destination blank.

3. Ensure the database has the water reminder tables and the per-user Telegram destination column. Apply the required SQL migrations, including [`0019_water_reminder_telegram_chat_id.sql`](../drizzle/0019_water_reminder_telegram_chat_id.sql), then run `pnpm db:push`.
4. Deploy the backend Worker with `pnpm deploy`. The Worker has a cron trigger that checks for due reminders every minute.

## For each user

1. Add the bot to the Telegram group that should receive reminders. The bot must be allowed to send messages. If the destination is a channel, give the bot permission to post.
2. In a public supergroup, open the group profile and copy its `t.me/...` link. Enter the username with an `@` in front. For example, `t.me/dailywork0001` becomes `@dailywork0001`. Telegram's Bot API accepts public supergroup usernames; your API Center service must pass the string through as `chat_id`.
3. In Daily Work, open **Settings → Telegram**, enter the group username or numeric chat ID, and save it. Leave the field blank to use the administrator’s configured default destination, if any.
4. Select **Send test message** to verify the saved destination immediately. The result reports whether the message was delivered or why the sender rejected it.
5. Open **Daily Tracking** and turn on **Telegram**. Each newly added drink is sent to the configured group. To also receive scheduled reminders when you are not logging a drink, turn on **Drink reminders**, choose an interval, and save the settings.

Users can edit the full water reminder message in **Daily Tracking**. The message can include `{servingMl}`, `{goalMl}`, `{interval}`, and `{trackingUrl}` placeholders, which are filled from that user's reminder settings. Existing message text without placeholders keeps the standard hydration details appended.

The first reminder is scheduled one interval after the settings are saved. The site does not need to remain open for Telegram delivery.

## Troubleshooting

- **Settings will not load or save:** confirm the database migration for `telegram_chat_id` was applied, then deploy the updated Worker.
- **No reminder arrives:** check that both reminder switches are on, the saved destination is correct, and the bot is in the group with permission to send.
- **Username rejected by the sending service:** try the numeric chat ID instead. Telegram's Bot API accepts public supergroup usernames, but a custom API Center integration may require a numeric ID. An administrator of the bot/API Center can retrieve that ID from a Telegram bot update or the sending service.
- **Private group:** enter its numeric chat ID; an administrator of the bot/API Center can retrieve that ID from a Telegram bot update or the sending service.
- **Still not working:** check the Cloudflare Worker logs for missing credentials, an invalid API Center URL, or a failed `/telegram/send` response.
