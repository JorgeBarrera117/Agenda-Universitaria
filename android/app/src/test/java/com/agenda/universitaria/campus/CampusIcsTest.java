package com.agenda.universitaria.campus;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.TimeZone;
import org.junit.Test;

/** Lector del calendario de la revisión en segundo plano. Datos inventados. */
public class CampusIcsTest {
    private static final TimeZone ECUADOR = TimeZone.getTimeZone("America/Guayaquil");

    private static String calendar(String... events) {
        StringBuilder text = new StringBuilder("BEGIN:VCALENDAR\r\n");
        for (String event : events) text.append("BEGIN:VEVENT\r\n").append(event).append("END:VEVENT\r\n");
        return text.append("END:VCALENDAR\r\n").toString();
    }

    @Test
    public void leeTitulosFechasYCursos() {
        List<CampusIcs.Item> items = CampusIcs.parse(calendar(
            "UID:1@campus.test\r\nSUMMARY:Vencimiento de Taller\\, uno --&gt\\; dos\r\n  y tres\r\nDTSTART:20261205T045900Z\r\nCATEGORIES:C1\r\n",
            "UID:2@campus.test\r\nSUMMARY:Se abre Examen\r\nDTSTART;VALUE=DATE:20261210\r\nBEGIN:VALARM\r\nSUMMARY:Alarma\r\nEND:VALARM\r\n"
        ), ECUADOR);
        assertEquals(2, items.size());
        assertEquals("Taller, uno --> dos y tres", items.get(0).title);
        assertEquals("2026-12-04", items.get(0).dateKey);
        assertEquals("23:59", items.get(0).time);
        assertEquals("C1", items.get(0).course);
        assertEquals("Abre: Examen", items.get(1).title);
        assertEquals("2026-12-10", items.get(1).dateKey);
        assertEquals("", items.get(1).time);
    }

    @Test
    public void rechazaLoQueNoEsCalendario() {
        assertNull(CampusIcs.parse("<html>Autenticación no válida</html>", ECUADOR));
        assertNull(CampusIcs.parse("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1", ECUADOR));
    }

    @Test
    public void soloAvisaLoNuevoDesdeHoyYNoIgnorado() {
        List<CampusIcs.Item> items = CampusIcs.parse(calendar(
            "UID:1\r\nSUMMARY:Ya conocida\r\nDTSTART:20261220T150000Z\r\nCATEGORIES:C1\r\n",
            "UID:2\r\nSUMMARY:Nueva\r\nDTSTART:20261220T150000Z\r\nCATEGORIES:C1\r\n",
            "UID:3\r\nSUMMARY:Pasada\r\nDTSTART:20261101T150000Z\r\nCATEGORIES:C1\r\n",
            "UID:4\r\nSUMMARY:De curso ignorado\r\nDTSTART:20261220T150000Z\r\nCATEGORIES:C9\r\n"
        ), ECUADOR);
        List<CampusIcs.Item> fresh = CampusIcs.newItems(items, new HashSet<>(Collections.singletonList("1")), new HashSet<>(Arrays.asList("C9")), "2026-12-03");
        assertEquals(1, fresh.size());
        assertEquals("2", fresh.get(0).uid);
    }
}
