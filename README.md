# AmbientIQ - Smart Ambient Light Dimmer

## Run the React dashboard
1. Open this folder in VS Code (the folder containing `package.json`).
2. Run `npm install`.
3. Run `npm run dev`.
4. Open the local URL printed by Vite.

## Run the Wokwi ESP32 simulation
1. Copy `wokwi_sketch.ino` into Wokwi's `sketch.ino`.
2. Ensure `libraries.txt` contains `PubSubClient`.
3. Start the simulation and check Serial Monitor for `WiFi Connected!` and `Connecting to MQTT... connected!`.

## MQTT configuration
Both clients use the EMQX public broker:
- ESP32 MQTT/TCP: `broker.emqx.io:1883`
- Dashboard MQTT/WSS: `wss://broker.emqx.io:8084/mqtt`
- Telemetry topic: `smartdimmer/data`
- Control topic: `smartdimmer/control`

The public broker is for testing only. Topics are public; do not send private data.
