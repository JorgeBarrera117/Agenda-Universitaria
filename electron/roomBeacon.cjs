/**
 * Sala Local: descubrimiento por wifi (ver ADR 013, «Salas en esta red»).
 *
 * El anfitrión anuncia su sala cada 2 s con un datagrama UDP de difusión (broadcast) en el puerto
 * LAN_BEACON_PORT. Los invitados que tienen abierta la recepción escuchan ese puerto y arman la lista
 * «Salas en esta red». El anuncio solo lleva datos públicos (nombre de la sala, anfitrión, puerto y
 * una etiqueta de la sesión): el PIN y el contenido siguen yendo cifrados por HTTP, como siempre.
 *
 * Este proceso no interpreta el anuncio: lo envía tal cual (lo arma la interfaz) y, al recibirlo,
 * solo comprueba el tamaño y que venga de una IPv4 privada antes de pasarlo a la ventana.
 */
const dgram = require('dgram');
const os = require('os');

const LAN_BEACON_PORT = 47811;
const BEACON_INTERVAL_MS = 2000;
const MAX_BEACON_BYTES = 1024;

/** 10/8, 172.16/12, 192.168/16 y 169.254/16 (enlace local de algunos puntos de acceso). */
function isPrivateIpv4(ip) {
  const parts = String(ip).split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  return parts[0] === 10 || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) || (parts[0] === 192 && parts[1] === 168) || (parts[0] === 169 && parts[1] === 254);
}

/** Direcciones de difusión de cada red IPv4 privada de la PC, más la general. */
function broadcastAddresses() {
  const targets = new Set(['255.255.255.255']);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family !== 'IPv4' || net.internal || !isPrivateIpv4(net.address)) continue;
      const ip = net.address.split('.').map(Number);
      const mask = net.netmask.split('.').map(Number);
      targets.add(ip.map((part, i) => (part & mask[i]) | (~mask[i] & 255)).join('.'));
    }
  }
  return [...targets];
}

/** Anuncia la sala hasta que se llame a stop(). `update(payload)` cambia lo anunciado. */
function startBeacon(initialPayload) {
  let payload = Buffer.from(String(initialPayload)).subarray(0, MAX_BEACON_BYTES);
  const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  let timer = null;
  const send = () => {
    for (const address of broadcastAddresses()) socket.send(payload, LAN_BEACON_PORT, address, () => undefined);
  };
  socket.on('error', () => undefined);
  socket.bind(0, () => {
    try {
      socket.setBroadcast(true);
    } catch {
      return;
    }
    send();
    timer = setInterval(send, BEACON_INTERVAL_MS);
  });
  return {
    update(next) {
      payload = Buffer.from(String(next)).subarray(0, MAX_BEACON_BYTES);
      send();
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      try {
        socket.close();
      } catch {
        // Ya estaba cerrado
      }
    },
  };
}

/** Escucha anuncios de salas. onRoom({ ip, payload }) por cada datagrama válido. */
function startDiscovery(onRoom) {
  const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  socket.on('error', () => undefined);
  socket.on('message', (message, remote) => {
    if (message.length > MAX_BEACON_BYTES || !isPrivateIpv4(remote.address)) return;
    onRoom({ ip: remote.address, payload: message.toString('utf8') });
  });
  socket.bind(LAN_BEACON_PORT);
  return {
    stop() {
      try {
        socket.close();
      } catch {
        // Ya estaba cerrado
      }
    },
  };
}

module.exports = { LAN_BEACON_PORT, startBeacon, startDiscovery, isPrivateIpv4 };
