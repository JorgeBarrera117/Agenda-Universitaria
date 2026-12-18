package com.agenda.universitaria;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Servidor HTTP temporal para `agenda-share://v1` (ADR 046 §3B).
 * Sirve bloques de 512 KiB ya cifrados en JS (AES-256-GCM con AAD): Java nunca ve los datos en claro
 * y no usa java.util.Base64 (compatibilidad con Android 7 / minSdk 24).
 */
public final class QuickShareServer {

    public interface Listener {
        void onEvent(String type, int index, int chunks);
    }

    public interface ChunkProvider {
        CompletableFuture<String> requestChunk(int index);
    }

    public static final class Info {
        public final int port;
        public final List<String> hosts;
        public final String token;
        public final long expiresAt;

        Info(int port, List<String> hosts, String token, long expiresAt) {
            this.port = port;
            this.hosts = hosts;
            this.token = token;
            this.expiresAt = expiresAt;
        }
    }

    private static final String BASE_PATH = "/agenda-share/v1";
    private static final long SESSION_TTL_MS = 5 * 60_000L;
    private static final long CHUNK_TIMEOUT_SEC = 30L;
    private static final int MAX_HEADER_BYTES = 16 * 1024;
    private static final int MAX_BAD_REQUESTS = 20;

    private final String helloJson;
    private final int totalChunks;
    private final ChunkProvider chunkProvider;
    private final Listener listener;

    private final AtomicBoolean finished = new AtomicBoolean(false);
    private final AtomicInteger badRequests = new AtomicInteger(0);
    private final ExecutorService workers = Executors.newCachedThreadPool();
    private final ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor();
    private ServerSocket serverSocket;
    private String token;

    public QuickShareServer(String helloJson, int totalChunks, ChunkProvider chunkProvider, Listener listener) {
        if (totalChunks < 1 || totalChunks > 2000) throw new IllegalArgumentException("Cantidad de bloques no válida.");
        this.helloJson = helloJson;
        this.totalChunks = totalChunks;
        this.chunkProvider = chunkProvider;
        this.listener = listener;
    }

    public Info start() throws IOException {
        List<String> hosts = LocalTransferServer.lanAddresses();
        if (hosts.isEmpty()) throw new IOException("NO_LAN");

        byte[] random = new byte[18];
        new SecureRandom().nextBytes(random);
        StringBuilder hex = new StringBuilder();
        for (byte value : random) hex.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        token = hex.toString();

        serverSocket = new ServerSocket(0, 16);
        long expiresAt = System.currentTimeMillis() + SESSION_TTL_MS;
        timer.schedule(() -> finish("expired"), SESSION_TTL_MS, TimeUnit.MILLISECONDS);

        Thread acceptor = new Thread(this::acceptLoop, "agenda-quick-share-accept");
        acceptor.setDaemon(true);
        acceptor.start();
        return new Info(serverSocket.getLocalPort(), hosts, token, expiresAt);
    }

    public void stop() {
        finish(null);
    }

    private void acceptLoop() {
        while (!finished.get()) {
            try {
                Socket socket = serverSocket.accept();
                workers.execute(() -> handle(socket));
            } catch (IOException e) {
                if (!finished.get()) finish("error");
                return;
            }
        }
    }

    private void finish(String type) {
        if (!finished.compareAndSet(false, true)) return;
        try {
            if (serverSocket != null) serverSocket.close();
        } catch (IOException ignored) {
        }
        timer.shutdownNow();
        workers.shutdown();
        if (type != null && listener != null) listener.onEvent(type, -1, totalChunks);
    }

    private void handle(Socket socket) {
        try (Socket s = socket) {
            s.setSoTimeout(60_000);
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream out = s.getOutputStream();

            String head = readHead(in);
            if (head == null) return;
            String[] lines = head.split("\r\n");
            String[] requestLine = lines[0].split(" ");
            if (requestLine.length < 2) {
                respondJson(out, 400, "{\"error\":\"bad-request\"}");
                return;
            }
            String method = requestLine[0];
            String fullPath = requestLine[1];
            int queryIdx = fullPath.indexOf('?');
            String path = queryIdx >= 0 ? fullPath.substring(0, queryIdx) : fullPath;
            String query = queryIdx >= 0 ? fullPath.substring(queryIdx + 1) : "";
            Map<String, String> headers = new HashMap<>();
            for (int i = 1; i < lines.length; i++) {
                int colon = lines[i].indexOf(':');
                if (colon > 0) {
                    headers.put(lines[i].substring(0, colon).trim().toLowerCase(Locale.ROOT), lines[i].substring(colon + 1).trim());
                }
            }

            if (finished.get()) {
                respondJson(out, 410, "{\"error\":\"closed\"}");
                return;
            }
            if (!path.startsWith(BASE_PATH + "/")) {
                respondJson(out, 404, "{\"error\":\"not-found\"}");
                return;
            }
            if (!tokensMatch(headers.get("x-agenda-token"))) {
                respondJson(out, 403, "{\"error\":\"forbidden\"}");
                if (badRequests.incrementAndGet() >= MAX_BAD_REQUESTS) finish("blocked");
                return;
            }

            String route = path.substring(BASE_PATH.length());
            if ("/hello".equals(route) && "GET".equals(method)) {
                respondJson(out, 200, helloJson);
                if (listener != null) listener.onEvent("connected", -1, totalChunks);
                return;
            }

            if ("/chunk".equals(route) && "GET".equals(method)) {
                int index = parseIndex(query);
                if (index < 0 || index >= totalChunks) {
                    respondJson(out, 400, "{\"error\":\"invalid-chunk\"}");
                    return;
                }
                try {
                    String data = chunkProvider.requestChunk(index).get(CHUNK_TIMEOUT_SEC, TimeUnit.SECONDS);
                    if (finished.get()) {
                        respondJson(out, 410, "{\"error\":\"closed\"}");
                        return;
                    }
                    if (data == null || data.isEmpty()) {
                        respondJson(out, 500, "{\"error\":\"empty-chunk\"}");
                        return;
                    }
                    respond(out, 200, "text/plain; charset=utf-8", data.getBytes(StandardCharsets.UTF_8));
                    if (listener != null) listener.onEvent("progress", index, totalChunks);
                } catch (Exception e) {
                    respondJson(out, 500, "{\"error\":\"chunk-failed\"}");
                }
                return;
            }

            if ("/done".equals(route) && "POST".equals(method)) {
                respondJson(out, 200, "{\"ok\":true}");
                finish("sent");
                return;
            }

            respondJson(out, 404, "{\"error\":\"not-found\"}");
        } catch (IOException ignored) {
        }
    }

    private static int parseIndex(String query) {
        if (query == null || query.isEmpty()) return -1;
        for (String pair : query.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0 && "i".equals(pair.substring(0, eq))) {
                try {
                    return Integer.parseInt(pair.substring(eq + 1));
                } catch (NumberFormatException e) {
                    return -1;
                }
            }
        }
        return -1;
    }

    private static String readHead(InputStream in) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        int last4 = 0;
        int b;
        while ((b = in.read()) != -1) {
            buffer.write(b);
            if (buffer.size() > MAX_HEADER_BYTES) return null;
            last4 = (last4 << 8) | b;
            if (last4 == 0x0D0A0D0A) return buffer.toString(StandardCharsets.ISO_8859_1.name()).trim();
        }
        return null;
    }

    private static void respondJson(OutputStream out, int status, String json) throws IOException {
        respond(out, status, "application/json; charset=utf-8", json.getBytes(StandardCharsets.UTF_8));
    }

    private static void respond(OutputStream out, int status, String contentType, byte[] body) throws IOException {
        String head = "HTTP/1.1 " + status + " " + reason(status) + "\r\n"
            + "Content-Type: " + contentType + "\r\n"
            + "Content-Length: " + body.length + "\r\n"
            + "Cache-Control: no-store\r\n"
            + "Connection: close\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.ISO_8859_1));
        out.write(body);
        out.flush();
    }

    private static String reason(int status) {
        switch (status) {
            case 200: return "OK";
            case 400: return "Bad Request";
            case 403: return "Forbidden";
            case 404: return "Not Found";
            case 410: return "Gone";
            default: return "Error";
        }
    }

    private boolean tokensMatch(String received) {
        if (received == null || token == null) return false;
        return MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8), received.getBytes(StandardCharsets.UTF_8));
    }
}
