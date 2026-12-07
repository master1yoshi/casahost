"""
CASAHOST - Door Controller (ESP32-S3 MicroPython)
Client ID : CSHOST-DOOR-01
Broker    : 192.168.137.209:1883
Topics    : cshost/door/command (sub), cshost/door/status (pub), cshost/qr/status (sub)
Hardware  : OLED SPI (12-16), Keypad 4x4 (4-11), PIR (1), Servo (2), LEDs (18, 21)
"""
import network, time
from machine import Pin, SPI, PWM
from umqtt.simple import MQTTClient
import ssd1306

# -------- Config reseau --------
WIFI_SSID     = "YOUR_WIFI_SSID"
WIFI_PASSWORD = "YOUR_WIFI_PASSWORD"
MQTT_BROKER   = "192.168.137.209"
MQTT_PORT     = 1883
CLIENT_ID     = "CSHOST-DOOR-01"
TOPIC_CMD     = b"cshost/door/command"
TOPIC_STATUS  = b"cshost/door/status"
TOPIC_QR      = b"cshost/qr/status"

MAX_ESSAIS     = 3
VALID_PIN      = "1234"
ADMIN_PIN      = "0000"
SERVO_OPEN_NS  = 2_000_000
SERVO_CLOSE_NS = 1_000_000

# -------- Hardware --------
spi  = SPI(2, baudrate=10_000_000, polarity=0, phase=0, sck=Pin(12), mosi=Pin(13))
oled = ssd1306.SSD1306_SPI(128, 64, spi, Pin(14), Pin(15), Pin(16))

ROWS = [Pin(p, Pin.OUT)             for p in (4, 5, 6, 7)]
COLS = [Pin(p, Pin.IN, Pin.PULL_UP) for p in (8, 9, 10, 11)]
KEYS = [["1","2","3","A"],["4","5","6","B"],["7","8","9","C"],["*","0","#","D"]]

pir       = Pin(1, Pin.IN)
servo     = PWM(Pin(2), freq=50)
led_green = Pin(18, Pin.OUT)
led_red   = Pin(21, Pin.OUT)

# -------- Etat --------
tentatives     = 0
locked         = False
qr_mode_active = False
buffer_pin     = ""
door_open      = False
client         = None

# -------- Affichage --------
def afficher(l1="", l2="", l3=""):
    oled.fill(0)
    oled.text("CASAHOST DOOR", 0, 0)
    oled.text("-" * 16, 0, 10)
    if l1: oled.text(l1, 0, 20)
    if l2: oled.text(l2, 0, 32)
    if l3: oled.text(l3, 0, 44)
    oled.show()

def set_door(state):
    global door_open
    door_open = state
    servo.duty_ns(SERVO_OPEN_NS if state else SERVO_CLOSE_NS)

# -------- MQTT --------
def publier(msg):
    try:
        client.publish(TOPIC_STATUS, msg)
        print("[MQTT] PUB", TOPIC_STATUS.decode(), "->", msg)
    except Exception as e:
        print("[MQTT] PUB ERR", e)

def mqtt_callback(topic, msg):
    global qr_mode_active
    topic_s = topic.decode() if isinstance(topic, bytes) else topic
    msg_s   = msg.decode()   if isinstance(msg, bytes)   else msg

    if topic_s == TOPIC_CMD.decode():
        if msg == b"REMOTE_OPEN":
            # FIX: REMOTE_OPEN doit ouvrir meme si qr_mode_active == False, respectant lockout.
            if locked:
                publier("REMOTE_OPEN_REJECTED:LOCKOUT")
                afficher("REMOTE OPEN", "REJECTED", "LOCKOUT")
            else:
                set_door(True)
                publier("REMOTE_OPEN_OK")
                afficher("REMOTE OPEN", "DOOR OPEN", "")
                time.sleep(3)
                set_door(False)
                publier("DOOR_CLOSED")
                afficher("DOOR", "CLOSED", "")
        elif msg == b"REMOTE_CLOSE":
            set_door(False)
            publier("REMOTE_CLOSE_OK")
    elif topic_s == TOPIC_QR.decode():
        if msg_s.upper() == "ENABLED":
            qr_mode_active = True
            afficher("QR MODE", "ENABLED", "")
        elif msg_s.upper() == "DISABLED":
            qr_mode_active = False
            afficher("QR MODE", "DISABLED", "")

# -------- Keypad --------
def lire_keypad():
    for r_idx, row in enumerate(ROWS):
        row.value(0)
        for c_idx, col in enumerate(COLS):
            if col.value() == 0:
                time.sleep_ms(20)
                if col.value() == 0:
                    while col.value() == 0:
                        time.sleep_ms(10)
                    row.value(1)
                    return KEYS[r_idx][c_idx]
        row.value(1)
    return None

# -------- PIN --------
def verifier_pin(pin):
    global tentatives, locked
    if pin == ADMIN_PIN:
        # FIX: 0000 efface le lockout et leve l'alarme
        locked = False
        tentatives = 0
        led_red.value(0)
        led_green.value(1)
        publier("LOCKOUT_CLEARED")
        afficher("ADMIN", "LOCKOUT CLEARED", "")
        time.sleep(2)
        led_green.value(0)
        return
    if locked:
        afficher("LOCKED", "USE 0000", "")
        return
    if pin == VALID_PIN:
        tentatives = 0
        set_door(True)
        led_green.value(1)
        publier("ACCESS_GRANTED")
        afficher("ACCESS", "GRANTED", "")
        time.sleep(3)
        set_door(False)
        led_green.value(0)
        publier("DOOR_CLOSED")
    else:
        tentatives += 1
        publier("ACCESS_DENIED:{}".format(tentatives))
        afficher("ACCESS", "DENIED", "TRY {}/{}".format(tentatives, MAX_ESSAIS))
        time.sleep(1)
        if tentatives >= MAX_ESSAIS:
            locked = True
            led_red.value(1)
            # FIX: LOCKOUT_ALARM publie quand tentatives >= MAX_ESSAIS
            publier("LOCKOUT_ALARM")
            afficher("!! LOCKOUT !!", "MAX ATTEMPTS", "USE 0000")

# -------- Wi-Fi / MQTT --------
def connect_wifi():
    wlan = network.WLAN(network.STA_IF)
    wlan.active(True)
    if not wlan.isconnected():
        wlan.connect(WIFI_SSID, WIFI_PASSWORD)
        for _ in range(30):
            if wlan.isconnected(): break
            time.sleep(1)
    return wlan.isconnected()

def connect_mqtt():
    global client
    client = MQTTClient(CLIENT_ID, MQTT_BROKER, port=MQTT_PORT)
    client.set_callback(mqtt_callback)
    client.connect()
    client.subscribe(TOPIC_CMD)
    client.subscribe(TOPIC_QR)
    publier("ONLINE")

# -------- Main --------
def main():
    global buffer_pin
    led_green.value(0); led_red.value(0)
    set_door(False)
    afficher("BOOT", "Wi-Fi...", "")
    if not connect_wifi():
        afficher("Wi-Fi", "FAILED", "")
        return
    afficher("Wi-Fi", "OK", "MQTT...")
    try:
        connect_mqtt()
    except Exception as e:
        afficher("MQTT", "FAILED", str(e)[:16])
        return
    afficher("READY", "ENTER PIN", "")
    last_ping = time.time()
    while True:
        try:
            client.check_msg()
        except Exception as e:
            time.sleep(2)
            try: connect_mqtt()
            except: pass

        key = lire_keypad()
        if key:
            if key == "#":
                if buffer_pin:
                    verifier_pin(buffer_pin)
                    buffer_pin = ""
                    if not locked:
                        afficher("READY", "ENTER PIN", "")
            elif key == "*":
                buffer_pin = ""
                afficher("READY", "CLEARED", "")
            elif key.isdigit() and len(buffer_pin) < 8:
                buffer_pin += key
                afficher("PIN:", "*" * len(buffer_pin), "")

        if pir.value() and not door_open:
            afficher("MOTION", "DETECTED", "")

        if time.time() - last_ping > 30:
            publier("HEARTBEAT")
            last_ping = time.time()
        time.sleep_ms(50)

main()
