export default {
  async scheduled(_controller, env, context) {
    context.waitUntil(fetch(env.CALENDAR_REMINDER_URL || "https://immigreprod.pages.dev/api/calendar-reminders", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.CALENDAR_CRON_SECRET}` },
    }));
  },
};
