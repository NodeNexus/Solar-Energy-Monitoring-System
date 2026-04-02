# Solar monitor

Measures a 12 V panel and connects a load only while the sun can carry it.

**[Try it in your browser](https://nodenexus.github.io/Solar-Energy-Monitoring-System/)**

[![Solar monitor, shown in its browser demo](https://nodenexus.github.io/Solar-Energy-Monitoring-System/preview.png)](https://nodenexus.github.io/Solar-Energy-Monitoring-System/)

## What it does

- Shows volts, amps, watts and watt-hours live.
- Connects the load after ten seconds above 15 V, so a passing gap in the clouds is not enough.
- Lets go when the panel sags below 11.5 V, rests for a minute and tries again.
- Finds the current sensor's true zero by itself whenever the load is off.

## Parts

- ESP32 dev board
- 12 V solar panel
- 100 kΩ and 15 kΩ resistor for the voltage
- ACS712 5 A current sensor
- 10 kΩ and 20 kΩ resistor for the current sensor
- Relay board

## Wiring

| Part | Pin | Board | Note |
|---|---|---|---|
| Panel + | through the divider | GPIO34 | 100 kΩ from the panel, 15 kΩ to GND |
| ACS712 | OUT | GPIO35 | through a 10 kΩ / 20 kΩ divider |
| Load relay | IN | GPIO27 |  |

ACS712 and relay to 5 V. Join the panel's negative wire to the ESP32 ground.

## Build it

1. Next to `SolarEnergyMonitoringSystem.ino`, copy `secrets.example.h` to `secrets.h` and put your Wi-Fi name and password in it. Git ignores that file.
2. Open `SolarEnergyMonitoringSystem.ino` in the Arduino IDE, choose the board **ESP32 Dev Module** and upload.
3. Open the Serial Monitor at 115200 baud. It prints the address to open on your phone.

Libraries, from the Arduino Library Manager: ArduinoJson 7.4.3.

## Settings

At the top of `SolarEnergyMonitoringSystem.ino`:

| Setting | Default | What it does |
|---|---|---|
| `CONNECT_VOLTS` | 15 | Unloaded voltage that counts as good light. |
| `DISCONNECT_VOLTS` | 11.5 | Sagging below this means the load is too heavy. |
| `MIN_WATTS` | 1 | Below this there is no load worth powering. |

## How it works

With the relay open no current flows, so the power reads zero however bright it is. A sketch that waits for enough *power* before connecting waits forever. This one decides by *voltage*, and checks the power once the load is running.

## Tested

The sketch compiles for the **ESP32 Dev Module** (esp32:esp32 4.0.0), and GitHub compiles it again on every push. The code was rewritten in December 2026 and has not run on a real board since. Check the wiring and try it without a load first.

## Good to know

- Do not use the common 30k / 7.5k voltage module here. A "12 V" panel reaches about 21 V, which would put more than 4 V on the pin.
- This is a monitor and a switch, not a battery charge controller.

## Licence

[MIT](LICENSE)
