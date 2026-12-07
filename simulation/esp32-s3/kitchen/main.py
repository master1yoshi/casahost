"""
CASAHOST - Kitchen Controller (ESP32-S3 MicroPython)
Client ID : CSHOST-KITCHEN-02
Broker    : 192.168.137.209:1883
Hardware  : OLED SPI (12-16), DHT22 (6), PIR (7), MQ-2 (4/8), Water (5/9), LEDs (10,17,18,21)
"""
import network, time, json
from machine import Pin, SPI, ADC
from umqtt.simple import MQTTClient
import ssd1306, dht

WIFI_SSID     = "YOUR_WIFI_SSID"
WIFI_PASSWORD = "YOUR_WIFI_PASSWORD"
MQTT_BROKER   = "192.168.137.209"
MQTT_PORT     = 1883
CLIENT_ID     = "CSHOST-KITCHEN-02"
TOPIC_TEL     = b"cshost/kitchen/telemetry"
TOPIC_STATUS  = b"cshost/kitchen/status"

TEMP_ALERT_THRESHOLD = 29.0
HUM_ALERT_THRESHOLD  = 70.0
MQ2_DANGER_LEVEL     = 1500
MQ2_CLEAR_LEVEL      = 3000

# -------- Hardware --------
spi  = SPI(2, baudrate=10_000_000, polarity=0, phase=0, sck=Pin(12), mosi=Pin(13))
oled = ssd1306.SSD1306_SPI(128, 64, spi, Pin(14), Pin(15), Pin(16))

sensor_dht = dht.DHT22(Pin(6))
pir        = Pin(7, Pin.IN)
mq2_ao     = ADC(Pin(4)); mq2_ao.atten(ADC.ATTN_11DB)
mq2_do     = Pin(8, Pin.IN)
water_ao   = ADC(Pin(5)); water_ao.atten(ADC.ATTN_11DB)
water_do   = Pin(9, Pin.IN)
led_green  = Pin(10, Pin.OUT)
led_yellow = Pin(17, Pin.OUT)
led_orange = Pin(18, Pin.OUT)
led_red    = Pin(21, Pin.OUT)

client    = None

def afficher(l1="", l2="", l3="", l4=""):
    oled.fill(0)
    oled.text("CASAHOST KITCHEN", 0, 0)
    oled.text("-" * 16, 0, 10)
    if l1: oled.text(l1, 0, 18)
    if l2: oled.text(l2, 0, 30)
    if l3: oled.text(l3, 0, 42)
    if l4: oled.text(l4, 0, 54)
    oled.show()

def publier(topic, msg):
    try: client.publish(topic, msg)
    except Exception as e: pass

def actualiser_ecran(temp, hum, gas, water, alert):
    # FIX: Seuil dynamique au lieu de "SEUIL TEMP:40C" code en dur
    l1 = "TEMP: {:.1f}C".format(temp) if temp is not None else "TEMP: --"
    l2 = "HUM : {:.0f}%".format(hum)  if hum  is not None else "HUM : --"
    l3 = "GAZ : {}".format(gas)
    l4 = "SEUIL TEMP:{}C".format(int(TEMP_ALERT_THRESHOLD))
    if alert:
        l4 = "!! {} !!".format(alert)
    afficher(l1, l2, l3, l4)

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
    client.connect()
    publier(TOPIC_STATUS, "ONLINE")

def main():
    led_green.value(0); led_yellow.value(0)
    led_orange.value(0); led_red.value(0)
    afficher("BOOT", "Wi-Fi...")
    if not connect_wifi(): return
    try: connect_mqtt()
    except Exception: return

    while True:
        try:
            sensor_dht.measure()
            temp = sensor_dht.temperature()
            hum  = sensor_dht.humidity()
        except Exception:
            temp, hum = None, None

        gas          = mq2_ao.read()
        water        = water_ao.read()
        pir_detected = bool(pir.value())
        gas_danger   = gas <= MQ2_DANGER_LEVEL
        water_danger = water <= MQ2_DANGER_LEVEL

        alert = ""
        if gas_danger:
            alert = "GAZ DANGER"
            led_red.value(1); led_green.value(0)
        elif temp is not None and temp >= TEMP_ALERT_THRESHOLD:
            alert = "TEMP ALERT"
            led_orange.value(1); led_green.value(0)
        elif pir_detected:
            led_yellow.value(1); led_green.value(0)
        else:
            led_green.value(1)
            led_red.value(0); led_orange.value(0); led_yellow.value(0)

        actualiser_ecran(temp, hum, gas, water, alert)

        payload = json.dumps({
            "client_id": CLIENT_ID, "temp": temp, "hum": hum,
            "gas": gas, "gas_danger": gas_danger,
            "water": water, "water_danger": water_danger,
            "pir": pir_detected, "alert": alert,
        })
        publier(TOPIC_TEL, payload)
        time.sleep(5)

main()
