export default {
  async scheduled(_controller, env, context) {
    const authorization = { Authorization: `Bearer ${env.CALENDAR_CRON_SECRET}` };
    context.waitUntil(Promise.all([
      fetch(env.CALENDAR_REMINDER_URL || "https://immigreprod.pages.dev/api/calendar-reminders", { method: "POST", headers: authorization }),
      fetch(env.ADMIN_HEALTH_ALERT_URL || "https://immigreprod.pages.dev/api/admin-health-alerts", { method: "POST", headers: authorization }),
    ]).then((responses) => {
      if (!responses[1].ok) throw new Error(`Admin health alert check failed (${responses[1].status}).`);
    }));
  },
};
