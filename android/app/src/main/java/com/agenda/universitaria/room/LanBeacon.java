package com.agenda.universitaria.room;

import android.content.Context;
import android.net.wifi.WifiManager;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Sala Local: descubrimiento por wifi («Salas en esta red», ver ADR 013). Mismo protocolo que
 * electron/roomBeacon.cjs:
 * - Anfitrión: un datagrama UDP de difusión cada 2 s al puerto LAN_BEACON_PORT con el anuncio que
 *   arma la interfaz (nombre de la sala, anfitrión, puerto y etiqueta de la sesión; nada secreto).
 * - Invitado: escucha ese puerto y entrega cada anuncio (con la IP de quien lo envió) a la interfaz.
 *   Muchos teléfonos descartan las difusiones si nadie tiene un MulticastLock: se toma solo mientras
 *   se escucha (la recepción abierta) para no gastar batería.
 */
final class LanBeacon {

    static final int LAN_BEACON_PORT = 47811;
    private static final int INTERVAL_MS = 2000;
    private static final int MAX_BYTES = 1024;

    interface Listener {
        void onRoom(String ip, String payload);
    }

    private final Context context;
    private volatile byte[] payload;
    private volatile boolean beaconRunning;
    private Thread beaconThread;
    private DatagramSocket beaconSocket;

    private volatile boolean discoveryRunning;
    private Thread discoveryThread;
    private DatagramSocket discoverySocket;
    private WifiManager.MulticastLock multicastLock;

    LanBeacon(Context context) {
        this.context = context.getApplicationContext();
    }

    /* ------------------------------------------------------------------ Anfitrión */

    synchronized void startBeacon(String text) {
        payload = limit(text);
        if (beaconRunning) return;
        beaconRunning = true;
        beaconThread = new Thread(() -> {
            try (DatagramSocket socket = new DatagramSocket()) {
                synchronized (LanBeacon.this) {
                    beaconSocket = socket;
                }
                socket.setBroadcast(true);
                while (beaconRunning) {
                    byte[] data = payload;
                    for (InetAddress target : broadcastTargets()) {
                        try {
                            socket.send(new DatagramPacket(data, data.length, target, LAN_BEACON_PORT));
                        } catch (Exception ignored) {
                            // Una red que no admite difusión no impide anunciar en las demás
                        }
                    }
                    Thread.sleep(INTERVAL_MS);
                }
            } catch (Exception ignored) {
                // Se detuvo (o no hay red): el anuncio simplemente deja de salir
            }
        }, "LanBeacon");
        beaconThread.start();
    }

    void updateBeacon(String text) {
        payload = limit(text);
    }

    synchronized void stopBeacon() {
        beaconRunning = false;
        if (beaconSocket != null) beaconSocket.close();
        beaconSocket = null;
        if (beaconThread != null) beaconThread.interrupt();
        beaconThread = null;
    }

    /* ------------------------------------------------------------------ Invitado */

    synchronized void startDiscovery(Listener listener) {
        if (discoveryRunning) return;
        discoveryRunning = true;
        WifiManager wifi = (WifiManager) context.getSystemService(Context.WIFI_SERVICE);
        if (wifi != null) {
            multicastLock = wifi.createMulticastLock("agenda-room-discovery");
            multicastLock.setReferenceCounted(false);
            multicastLock.acquire();
        }
        discoveryThread = new Thread(() -> {
            try (DatagramSocket socket = new DatagramSocket(null)) {
                socket.setReuseAddress(true);
                socket.setBroadcast(true);
                socket.bind(new InetSocketAddress(LAN_BEACON_PORT));
                synchronized (LanBeacon.this) {
                    discoverySocket = socket;
                }
                byte[] buffer = new byte[MAX_BYTES + 1];
                while (discoveryRunning) {
                    DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
                    socket.receive(packet);
                    if (packet.getLength() > MAX_BYTES || !(packet.getAddress() instanceof Inet4Address)) continue;
                    String ip = packet.getAddress().getHostAddress();
                    if (!isPrivateIpv4(ip)) continue;
                    listener.onRoom(ip, new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8));
                }
            } catch (Exception ignored) {
                // stopDiscovery() cierra el socket y termina el hilo
            }
        }, "LanDiscovery");
        discoveryThread.start();
    }

    synchronized void stopDiscovery() {
        discoveryRunning = false;
        if (discoverySocket != null) discoverySocket.close();
        discoverySocket = null;
        discoveryThread = null;
        if (multicastLock != null && multicastLock.isHeld()) multicastLock.release();
        multicastLock = null;
    }

    void stopAll() {
        stopBeacon();
        stopDiscovery();
    }

    /* ------------------------------------------------------------------ Utilidades */

    private static byte[] limit(String text) {
        byte[] bytes = (text == null ? "" : text).getBytes(StandardCharsets.UTF_8);
        if (bytes.length <= MAX_BYTES) return bytes;
        byte[] cut = new byte[MAX_BYTES];
        System.arraycopy(bytes, 0, cut, 0, MAX_BYTES);
        return cut;
    }

    /** Difusión de cada red IPv4 activa (wifi o punto de acceso) más la general. */
    private static Set<InetAddress> broadcastTargets() {
        Set<InetAddress> targets = new LinkedHashSet<>();
        try {
            for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!network.isUp() || network.isLoopback()) continue;
                for (InterfaceAddress address : network.getInterfaceAddresses()) {
                    InetAddress broadcast = address.getBroadcast();
                    if (broadcast instanceof Inet4Address && address.getAddress() instanceof Inet4Address && isPrivateIpv4(address.getAddress().getHostAddress())) {
                        targets.add(broadcast);
                    }
                }
            }
            targets.add(InetAddress.getByName("255.255.255.255"));
        } catch (Exception ignored) {
            // Sin interfaces que enumerar: no hay a quién anunciar
        }
        return targets;
    }

    static boolean isPrivateIpv4(String ip) {
        String[] parts = ip.split("\\.");
        if (parts.length != 4) return false;
        try {
            int a = Integer.parseInt(parts[0]);
            int b = Integer.parseInt(parts[1]);
            return a == 10 || (a == 172 && b >= 16 && b <= 31) || (a == 192 && b == 168) || (a == 169 && b == 254);
        } catch (NumberFormatException e) {
            return false;
        }
    }
}
