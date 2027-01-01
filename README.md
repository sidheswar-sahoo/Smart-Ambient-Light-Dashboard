# AmbientIQ

A smart light dimmer built with an ESP32 and a React dashboard.

The idea is simple: when the room is bright or dark, the LED adjusts itself. If you'd rather decide yourself, switch to manual mode and use the slider. The ESP32 runs on Wokwi, so you can try it without any hardware.

## What it does

In **Auto** mode, the ESP32 reads the light sensor (LDR) and picks a brightness. In **Manual** mode, you choose a value from 0 to 255. You can also turn the LED on or off.

The dashboard shows the sensor value, an estimated lux reading, the current brightness and a small chart of recent readings.

## How it works

The ESP32 and the dashboard don't talk to each other directly. Both connect to the free EMQX broker over MQTT:

- The ESP32 sends readings to `smartdimmer/data` every second.
- The dashboard sends commands to `smartdimmer/control` (`AUTO`, `MANUAL:120`, `ON`, `OFF`).

```mermaid
flowchart LR
    LDR[Light sensor] --> ESP[ESP32]
    ESP --> LED[LED]
    ESP -->|sensor readings| B[EMQX broker]
    B -->|sensor readings| UI[React dashboard]
    UI -->|commands| B
    B -->|commands| ESP

    classDef green fill:#2e7d32,stroke:#1b5e20,color:#ffffff
    class LDR,ESP,LED,B,UI green
```

Built with React, Vite, MQTT.js and Arduino C++ (PubSubClient).

## Running it

Start the dashboard:

```bash
npm install
npm run dev
```

Then open the link that Vite prints.

For the ESP32 part:

1. Make a new ESP32 project on [Wokwi](https://wokwi.com).
2. Connect the LDR's analog output to GPIO 34 and an LED (with a resistor) to GPIO 18.
3. Paste `wokwi_sketch.ino` into `sketch.ino`.
4. Add `PubSubClient` to `libraries.txt`.
5. Hit start and wait for `connected!` in the Serial Monitor.

The sketch needs ESP32 Arduino core 3.x.

## Things to know

- The broker is public. Anyone who knows the topic names can read the data or control the LED, so treat this as a demo.
- Brightness changes one step per second, so big changes take a while.
- The lux value is a rough estimate tuned for the Wokwi sensor, not a real measurement.

## What may i improve in future 

- Faster, smoother fading
- A private broker with login
- Testing on a real ESP32  
