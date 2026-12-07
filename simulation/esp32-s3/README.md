# CASAHOST - ESP32-S3 Firmware (Door & Kitchen Nodes)

MicroPython firmware for the two ESP32-S3-WROOM-1 boards.
- **Broker MQTT** : `192.168.137.209:1883`
- **Protocole** : `umqtt.simple`

---

## 1. Door Controller - `door/main.py`

| Element | GPIO | Note |
| :--- | :---: | :--- |
| OLED SSD1306 `SCK` / `MOSI` / `CS` / `DC` / `RST` | 12 / 13 / 14 / 15 / 16 | SPI2 |
| Keypad 4x4 - rows / cols | 4-7 / 8-11 | |
| PIR motion | 1 | entree |
| Servo SG90 | 2 | PWM 50 Hz |
| LED verte (OK) / rouge (alarme) | 18 / 21 | sortie |

**Client ID** : `CSHOST-DOOR-01`
**Constantes** : `MAX_ESSAIS = 3`, `VALID_PIN = "1234"`, `ADMIN_PIN = "0000"`

### Topics MQTT
| Direction | Topic | Payload |
| :--- | :--- | :--- |
| Subscribe | `cshost/door/command` | `REMOTE_OPEN` / `REMOTE_CLOSE` |
| Subscribe | `cshost/qr/status` | `ENABLED` / `DISABLED` |
| Publish | `cshost/door/status` | `ONLINE`, `ACCESS_GRANTED`, `ACCESS_DENIED:N`, `LOCKOUT_ALARM`, `LOCKOUT_CLEARED`, `REMOTE_OPEN_OK`, `REMOTE_OPEN_REJECTED:LOCKOUT`, `DOOR_CLOSED`, `HEARTBEAT` |

### Comportement cle
- **REMOTE_OPEN** ouvre la porte **meme si** `qr_mode_active == False`, mais **est rejete** si `locked == True`.
- **LOCKOUT_ALARM** est publie apres `MAX_ESSAIS` (3) PIN incorrects.
- **LOCKOUT_CLEARED** est publie lorsque l'admin saisit `0000`.

---

## 2. Kitchen Controller - `kitchen/main.py`

| Element | GPIO | Note |
| :--- | :---: | :--- |
| OLED SSD1306 `SCK` / `MOSI` / `CS` / `DC` / `RST` | 12 / 13 / 14 / 15 / 16 | SPI2 |
| DHT22 data | 6 | seuil `TEMP_ALERT_THRESHOLD = 29.0C` |
| PIR motion | 7 | entree |
| MQ-2 `AO` / `DO` | 4 / 8 | ADC / digital |
| Water MH-RD `AO` / `DO` | 5 / 9 | ADC / digital |
| LEDs verte / jaune / orange / rouge | 10 / 17 / 18 / 21 | sortie |

**Client ID** : `CSHOST-KITCHEN-02`
**Seuils** : `TEMP_ALERT_THRESHOLD = 29.0`, `MQ2_DANGER_LEVEL = 1500`

### Topics MQTT
| Direction | Topic | Payload |
| :--- | :--- | :--- |
| Publish | `cshost/kitchen/telemetry` | JSON (toutes les 5s) |
| Publish | `cshost/kitchen/status` | `ONLINE` |

### Comportement cle
- L'ecran OLED affiche **`SEUIL TEMP:{TEMP_ALERT_THRESHOLD}C`** dynamiquement (ex: `SEUIL TEMP:29C`), et non plus `SEUIL TEMP:40C` code en dur.
