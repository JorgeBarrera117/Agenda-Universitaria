package com.agenda.universitaria;

/**
 * Espacio libre que necesita una actualización desde la app (canal «github», ver AppUpdater).
 *
 * Instalar un APK ocupa varias veces su tamaño a la vez: la copia que descarga la app, la que hace el
 * instalador de Android antes de leerlo, la que queda instalada y el código optimizado. Si no cabe, el
 * instalador (p. ej. en un Samsung Galaxy A13 casi lleno) muestra «Se produjo un error durante el
 * análisis del paquete», que no dice nada útil. Por eso la app lo revisa antes y explica qué hacer.
 */
final class UpdateSpace {

    private static final long MB = 1024L * 1024L;
    /** Margen para lo que el sistema necesita mientras instala. */
    static final long MARGIN_BYTES = 64L * MB;

    private UpdateSpace() {}

    /**
     * Bytes libres que hacen falta para un APK de {@code apkBytes}. Si ya está descargado, su copia ya
     * ocupa su lugar y se cuenta una vez menos.
     */
    static long requiredBytes(long apkBytes, boolean alreadyDownloaded) {
        long size = Math.max(apkBytes, 0L);
        return size * (alreadyDownloaded ? 3L : 4L) + MARGIN_BYTES;
    }

    /** ¿Alcanza el espacio libre? */
    static boolean hasEnough(long availableBytes, long apkBytes, boolean alreadyDownloaded) {
        return availableBytes >= requiredBytes(apkBytes, alreadyDownloaded);
    }

    /** Mensaje para el estudiante: cuánto liberar (redondeado hacia arriba) y cuánto hay libre. */
    static String lowStorageMessage(long availableBytes, long apkBytes, boolean alreadyDownloaded) {
        long missing = Math.max(requiredBytes(apkBytes, alreadyDownloaded) - Math.max(availableBytes, 0L), 0L);
        long missingMb = Math.max((missing + MB - 1) / MB, 1L);
        long availableMb = Math.max(availableBytes, 0L) / MB;
        return "No hay espacio suficiente en el teléfono para actualizar. Libera al menos " + missingMb
            + " MB (ahora hay " + availableMb + " MB libres) y vuelve a intentarlo.";
    }
}
