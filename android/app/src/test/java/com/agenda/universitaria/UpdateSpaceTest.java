package com.agenda.universitaria;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Espacio libre que pide la actualización desde la app. */
public class UpdateSpaceTest {
    private static final long MB = 1024L * 1024L;

    @Test
    public void antesDeDescargarCuentaCuatroCopiasYElMargen() {
        assertEquals(4 * 20 * MB + UpdateSpace.MARGIN_BYTES, UpdateSpace.requiredBytes(20 * MB, false));
    }

    @Test
    public void yaDescargadoCuentaUnaCopiaMenos() {
        assertEquals(3 * 20 * MB + UpdateSpace.MARGIN_BYTES, UpdateSpace.requiredBytes(20 * MB, true));
    }

    @Test
    public void tamanoDesconocidoSoloPideElMargen() {
        assertEquals(UpdateSpace.MARGIN_BYTES, UpdateSpace.requiredBytes(-1, false));
    }

    @Test
    public void decideSiAlcanza() {
        assertTrue(UpdateSpace.hasEnough(500 * MB, 20 * MB, false));
        assertFalse(UpdateSpace.hasEnough(100 * MB, 20 * MB, false));
        assertTrue(UpdateSpace.hasEnough(124 * MB, 20 * MB, true));
    }

    @Test
    public void elMensajeDiceCuantoLiberarRedondeadoHaciaArriba() {
        // Hacen falta 144 MB; hay 100,5 MB: faltan 43,5 MB → 44 MB
        String message = UpdateSpace.lowStorageMessage(100 * MB + MB / 2, 20 * MB, false);
        assertEquals("No hay espacio suficiente en el teléfono para actualizar. Libera al menos 44 MB (ahora hay 100 MB libres) y vuelve a intentarlo.", message);
    }
}
