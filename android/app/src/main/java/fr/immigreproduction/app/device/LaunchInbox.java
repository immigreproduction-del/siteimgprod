package fr.immigreproduction.app.device;

/** Ce que la page doit encore traiter : une adresse à ouvrir et/ou un partage reçu. */
public final class LaunchInbox {
    private static String path;
    private static SharedContent shared;
    private static long ticket;

    private LaunchInbox() {}

    public static synchronized void setPath(String value) { path = value; ticket += 1; }
    static synchronized void setShared(SharedContent value) { shared = value; ticket += 1; }
    public static synchronized long ticket() { return ticket; }
    public static synchronized boolean isWaiting(long value) { return value == ticket && (path != null || shared != null); }

    static synchronized String takePath() { String value = path; path = null; return value; }
    static synchronized SharedContent takeShared() { SharedContent value = shared; shared = null; return value; }
}
