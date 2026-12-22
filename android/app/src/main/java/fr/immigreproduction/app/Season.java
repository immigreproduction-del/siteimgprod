package fr.immigreproduction.app;

import java.util.Calendar;

/** Mêmes dates que la page (social-noel.js) : du 1er décembre au 6 janvier. */
public final class Season {
    private Season() {}

    public static boolean isNoel() {
        Calendar now = Calendar.getInstance();
        int month = now.get(Calendar.MONTH);
        return month == Calendar.DECEMBER || (month == Calendar.JANUARY && now.get(Calendar.DAY_OF_MONTH) <= 6);
    }

    public static String countdown() {
        if (!isNoel()) return "";
        Calendar now = Calendar.getInstance();
        int day = now.get(Calendar.DAY_OF_MONTH);
        if (now.get(Calendar.MONTH) == Calendar.JANUARY) return "Bonne année";
        if (day < 24) return "Noël J-" + (25 - day);
        if (day == 24) return "Réveillon";
        if (day == 25) return "Joyeux Noël";
        return day == 31 ? "Bon réveillon" : (now.get(Calendar.YEAR) + 1) + " J-" + (32 - day);
    }
}
