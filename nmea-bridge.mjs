import net from 'node:net';
import http from 'node:http';
import crypto from 'node:crypto';

const TCP_HOST = process.env.NMEA_TCP_HOST || '127.0.0.1';
const TCP_PORT = Number(process.env.NMEA_TCP_PORT || 10110);
const WS_PORT = Number(process.env.NMEA_WS_PORT || 8085);

const clients = new Set();

function wsFrame(text) {
    const payload = Buffer.from(text, 'utf8');
    const len = payload.length;
    if (len < 126) {
        return Buffer.concat([Buffer.from([0x81, len]), payload]);
    }
    const header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
    return Buffer.concat([header, payload]);
}

const server = http.createServer((req, res) => {
    res.writeHead(200);
    res.end('NMEA WS Bridge running');
});

server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key) return socket.destroy();
    const accept = crypto
        .createHash('sha1')
        .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
        .digest('base64');
    socket.write(
        'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    clients.add(socket);
    socket.on('close', () => clients.delete(socket));
    socket.on('error', () => clients.delete(socket));
});

server.listen(WS_PORT, '127.0.0.1', () => {
    console.log(`NMEA WebSocket bridge listening on ws://127.0.0.1:${WS_PORT}`);
});

function connectTcp() {
    const sock = net.createConnection({ host: TCP_HOST, port: TCP_PORT }, () => {
        console.log(`Connected to OpenCPN TCP stream at ${TCP_HOST}:${TCP_PORT}`);
    });
    let buf = '';
    sock.on('data', (chunk) => {
        buf += chunk.toString('utf8');
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() || '';
        for (const line of lines) {
            if (!line.trim()) continue;
            const frame = wsFrame(line.trim());
            for (const c of clients) {
                try { c.write(frame); } catch {}
            }
        }
    });
    sock.on('error', () => {});
    sock.on('close', () => setTimeout(connectTcp, 2000));
}

connectTcp();