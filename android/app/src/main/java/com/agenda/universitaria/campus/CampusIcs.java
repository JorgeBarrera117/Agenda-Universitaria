package com.agenda.universitaria.campus;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;

/**
 * Lector mínimo del calendario del campus para la revisión en segundo plano (ADR 019, fase 4).
 * Solo lo necesario para avisar de actividades nuevas: la app hace la importación completa con
 * su propio lector (src/features/campus/utils/icsParser.ts) al abrirse.
 */
public final class CampusIcs {
    private CampusIcs() {}

    /** Una actividad del calendario. */
    public static final class Item {
        public final String uid;
        public final String title;
        public final String course;
        /** Día local "AAAA-MM-DD" (vacío si la fecha no se entiende). */
        public final String dateKey;
        /** Hora local "HH:mm" (vacía si es de día completo). */
        public final String time;

        Item(String uid, String title, String course, String dateKey, String time) {
            this.uid = uid;
            this.title = title;
            this.course = course;
            this.dateKey = dateKey;
            this.time = time;
        }
    }

    private static final String[][] PREFIXES = {
        {"Vencimiento de ", ""}, {"Se abre ", "Abre: "}, {"Se cierra ", "Cierra: "},
    };
    private static final String[][] SUFFIXES = {{" is due", ""}, {" opens", "Abre: "}, {" closes", "Cierra: "}};

    /** «Vencimiento de Taller 4» → «Taller 4»; «Se abre Examen» → «Abre: Examen». */
    public static String cleanTitle(String summary) {
        for (String[] prefix : PREFIXES) {
            if (summary.regionMatches(true, 0, prefix[0], 0, prefix[0].length()) && summary.length() > prefix[0].length()) {
                return prefix[1] + summary.substring(prefix[0].length()).trim();
            }
        }
        for (String[] suffix : SUFFIXES) {
            if (summary.toLowerCase(Locale.ROOT).endsWith(suffix[0]) && summary.length() > suffix[0].length()) {
                return suffix[1] + summary.substring(0, summary.length() - suffix[0].length()).trim();
            }
        }
        return summary;
    }

    private static String unescape(String value) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c == '\\' && i + 1 < value.length()) {
                char next = value.charAt(++i);
                out.append(next == 'n' || next == 'N' ? ' ' : next);
            } else {
                out.append(c);
            }
        }
        return out.toString()
            .replace("&gt;", ">").replace("&lt;", "<").replace("&quot;", "\"").replace("&#39;", "'").replace("&amp;", "&")
            .replaceAll("\\s+", " ").trim();
    }

    private static String pad(int n) {
        return n < 10 ? "0" + n : String.valueOf(n);
    }

    /** Fecha y hora locales de un DTSTART (UTC con Z, flotante o de día completo). */
    static String[] parseDate(String params, String value, TimeZone zone) {
        String v = value.trim();
        if (!v.matches("\\d{8}(T\\d{4,6}Z?)?")) return new String[] {"", ""};
        int year = Integer.parseInt(v.substring(0, 4));
        int month = Integer.parseInt(v.substring(4, 6));
        int day = Integer.parseInt(v.substring(6, 8));
        if (v.length() == 8) return new String[] {year + "-" + pad(month) + "-" + pad(day), ""};
        int hour = Integer.parseInt(v.substring(9, 11));
        int minute = Integer.parseInt(v.substring(11, 13));
        boolean utc = v.endsWith("Z");
        String tzid = null;
        int at = params.toUpperCase(Locale.ROOT).indexOf("TZID=");
        if (!utc && at >= 0) tzid = params.substring(at + 5).replace("\"", "").split("[;:]")[0];
        Calendar source = Calendar.getInstance(utc ? TimeZone.getTimeZone("UTC") : tzid != null ? TimeZone.getTimeZone(tzid) : zone);
        source.clear();
        source.set(year, month - 1, day, hour, minute, 0);
        Calendar local = Calendar.getInstance(zone);
        local.setTimeInMillis(source.getTimeInMillis());
        return new String[] {
            local.get(Calendar.YEAR) + "-" + pad(local.get(Calendar.MONTH) + 1) + "-" + pad(local.get(Calendar.DAY_OF_MONTH)),
            pad(local.get(Calendar.HOUR_OF_DAY)) + ":" + pad(local.get(Calendar.MINUTE)),
        };
    }

    /** Lee el calendario; null si no es un calendario completo. */
    public static List<Item> parse(String text, TimeZone zone) {
        String unfolded = text.replace("\r\n", "\n").replace('\r', '\n').replaceAll("\n[ \t]", "");
        if (!unfolded.contains("BEGIN:VCALENDAR") || !unfolded.contains("END:VCALENDAR")) return null;
        List<Item> items = new ArrayList<>();
        String uid = null, summary = null, course = "", dateParams = null, dateValue = null;
        boolean inEvent = false;
        int nested = 0;
        for (String line : unfolded.split("\n")) {
            if (line.startsWith("BEGIN:")) {
                if (inEvent) nested++;
                else if (line.trim().equals("BEGIN:VEVENT")) {
                    inEvent = true;
                    uid = summary = dateParams = dateValue = null;
                    course = "";
                }
                continue;
            }
            if (!inEvent) continue;
            if (line.startsWith("END:")) {
                if (nested > 0) {
                    nested--;
                    continue;
                }
                inEvent = false;
                if (uid != null && summary != null && dateValue != null) {
                    String[] when = parseDate(dateParams == null ? "" : dateParams, dateValue, zone);
                    items.add(new Item(uid, cleanTitle(summary), course, when[0], when[1]));
                }
                if (items.size() >= 2000) break;
                continue;
            }
            if (nested > 0) continue;
            int colon = line.indexOf(':');
            if (colon <= 0) continue;
            String head = line.substring(0, colon);
            String name = head.split(";", 2)[0].toUpperCase(Locale.ROOT);
            String value = line.substring(colon + 1);
            if (name.equals("UID")) uid = unescape(value);
            else if (name.equals("SUMMARY")) summary = unescape(value);
            else if (name.equals("CATEGORIES")) course = unescape(value);
            else if (name.equals("DTSTART")) {
                dateParams = head.contains(";") ? head.substring(head.indexOf(';')) : "";
                dateValue = value;
            }
        }
        return items;
    }

    /** Las que no se conocían, desde hoy, y que no son de un curso ignorado. */
    public static List<Item> newItems(List<Item> items, Set<String> known, Set<String> ignoredCourses, String todayKey) {
        List<Item> result = new ArrayList<>();
        for (Item item : items) {
            if (known.contains(item.uid) || ignoredCourses.contains(item.course)) continue;
            if (item.dateKey.isEmpty() || item.dateKey.compareTo(todayKey) < 0) continue;
            result.add(item);
        }
        return result;
    }
}
