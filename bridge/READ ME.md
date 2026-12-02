# Local NMEA WebSocket Bridge

Browsers cannot read raw TCP or UDP streams directly, so `nmea-bridge.mjs` runs locally and forwards NMEA 0183 (`RMC` / `GGA`) sentences to the Windy plugin over WebSocket.

## Run (TCP default on 127.0.0.1:10110 -> ws://localhost:8085)
node bridge/nmea-bridge.mjs

## Custom host/port or UDP mode
NMEA_MODE=tcp NMEA_HOST=127.0.0.1 NMEA_PORT=10110 WS_PORT=8085 node bridge/nmea-bridge.mjs
NMEA_MODE=udp NMEA_PORT=10110 WS_PORT=8085 node bridge/nmea-bridge.mjs