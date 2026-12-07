#!/usr/bin/env python3
"""CASAHOST Raspberry Pi / Laptop Live MQTT Bridge for the IRL ESP32-S3 Maquette.

Connects to the local Mosquitto broker (default: 192.168.137.209:1883) used by
CSHOST-DOOR-01 and CSHOST-KITCHEN-02 and exposes a local HTTP API on port 8090
so CASAHOST Admin Desktop can display live sensor readings and trigger
REMOTE_OPEN directly on the physical servo lock.

Usage:
    pip install paho-mqtt
    python bridge.py
"""

from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import threading
import paho.mqtt.client as mqtt

MQTT_HOST = os.getenv("PI_MQTT_HOST", "192.168.137.209")
MQTT_PORT = int(os.getenv("PI_MQTT_PORT", "1883"))
HTTP_HOST = os.getenv("BRIDGE_HTTP_HOST", "0.0.0.0")
HTTP_PORT = int(os.getenv("BRIDGE_HTTP_PORT", "8090"))

TOPIC_DOOR_COMMAND = "cshost/door/command"
TOPIC_DOOR_STATUS = "cshost/door/status"
TOPIC_KITCHEN_STATUS = "cshost/kitchen/status"
TOPIC_KITCHEN_ALERT = "cshost/kitchen/alert"
TOPIC_KITCHEN_TEMP = "cshost/kitchen/temperature"
TOPIC_KITCHEN_HUM = "cshost/kitchen/humidity"
TOPIC_KITCHEN_PRESENCE = "cshost/kitchen/presence"
TOPIC_KITCHEN_GAS = "cshost/kitchen/gas"
TOPIC_KITCHEN_WATER = "cshost/kitchen/water"

state_lock = threading.Lock()
maquette_state = {
    "door": {
        "clientId": "CSHOST-DOOR-01",
        "status": "UNKNOWN",
        "lockoutAlarm": False,
        "pirMotion": False,
        "lastSource": "MQTT",
        "updatedAt": "Waiting for ESP32...",
    },
    "kitchen": {
        "clientId": "CSHOST-KITCHEN-02",
        "temperature": 0.0,
        "humidity": 0.0,
        "gasRaw": 4095,
        "gasAlert": False,
        "gasReady": False,
        "waterAlert": False,
        "waterRaw": 4095,
        "presence": False,
        "priority": "NORMAL",
        "updatedAt": "Waiting for ESP32...",
    },
}


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%H:%M:%S UTC")


def on_connect(client: mqtt.Client, _userdata, _flags, reason_code, _properties=None):
    print(f"[MQTT] Connected to {MQTT_HOST}:{MQTT_PORT} (rc={reason_code})")
    client.subscribe("cshost/#", qos=1)


def on_message(_client: mqtt.Client, _userdata, msg: mqtt.MQTTMessage):
    topic = msg.topic
    raw = msg.payload.decode("utf-8", errors="ignore").strip()
    ts = now_iso()

    with state_lock:
        if topic == TOPIC_DOOR_STATUS:
            maquette_state["door"]["status"] = raw
            maquette_state["door"]["updatedAt"] = ts
            if raw == "LOCKOUT_ALARM":
                maquette_state["door"]["lockoutAlarm"] = True
            elif raw in ("LOCKOUT_CLEARED", "OPEN", "CLOSED", "ONLINE"):
                maquette_state["door"]["lockoutAlarm"] = False

        elif topic == TOPIC_KITCHEN_STATUS:
            try:
                data = json.loads(raw)
                k = maquette_state["kitchen"]
                if data.get("temperature") is not None:
                    k["temperature"] = float(data["temperature"])
                if data.get("humidity") is not None:
                    k["humidity"] = float(data["humidity"])
                if data.get("gas_raw") is not None:
                    k["gasRaw"] = int(data["gas_raw"])
                k["gasAlert"] = data.get("gas") == "DANGER"
                k["gasReady"] = data.get("gas") != "WARMUP"
                k["waterAlert"] = bool(data.get("water", False))
                if data.get("water_raw") is not None:
                    k["waterRaw"] = int(data["water_raw"])
                k["presence"] = bool(data.get("presence", False))
                if data.get("priority") in ("NORMAL", "HIGH_TEMP", "WATER_ALERT", "GAS_DANGER"):
                    k["priority"] = data["priority"]
                k["updatedAt"] = ts
            except (ValueError, TypeError):
                pass

        elif topic == TOPIC_KITCHEN_TEMP:
            try:
                maquette_state["kitchen"]["temperature"] = float(raw)
                maquette_state["kitchen"]["updatedAt"] = ts
            except ValueError:
                pass

        elif topic == TOPIC_KITCHEN_HUM:
            try:
                maquette_state["kitchen"]["humidity"] = float(raw)
                maquette_state["kitchen"]["updatedAt"] = ts
            except ValueError:
                pass

        elif topic == TOPIC_KITCHEN_PRESENCE:
            maquette_state["kitchen"]["presence"] = raw == "1"
            maquette_state["kitchen"]["updatedAt"] = ts

        elif topic == TOPIC_KITCHEN_GAS:
            try:
                data = json.loads(raw)
                maquette_state["kitchen"]["gasRaw"] = int(data.get("raw", 4095))
                maquette_state["kitchen"]["gasAlert"] = bool(data.get("alert", False))
                maquette_state["kitchen"]["gasReady"] = bool(data.get("ready", True))
                maquette_state["kitchen"]["updatedAt"] = ts
            except (ValueError, TypeError):
                pass

        elif topic == TOPIC_KITCHEN_WATER:
            try:
                data = json.loads(raw)
                maquette_state["kitchen"]["waterRaw"] = int(data.get("raw", 4095))
                maquette_state["kitchen"]["waterAlert"] = bool(data.get("alert", False))
                maquette_state["kitchen"]["updatedAt"] = ts
            except (ValueError, TypeError):
                pass

        elif topic == TOPIC_KITCHEN_ALERT:
            if raw in ("NORMAL", "HIGH_TEMP", "WATER_ALERT", "GAS_DANGER"):
                maquette_state["kitchen"]["priority"] = raw
            elif raw == "GAS_DETECTED":
                maquette_state["kitchen"]["gasAlert"] = True
                maquette_state["kitchen"]["priority"] = "GAS_DANGER"
            elif raw == "WATER_DETECTED":
                maquette_state["kitchen"]["waterAlert"] = True
            maquette_state["kitchen"]["updatedAt"] = ts


mqtt_client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="CASAHOST-PI-BRIDGE")
mqtt_client.on_connect = on_connect
mqtt_client.on_message = on_message


class BridgeHandler(BaseHTTPRequestHandler):
    def _send_cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors()
        self.end_headers()

    def do_GET(self):
        if self.path == "/api/maquette/state":
            with state_lock:
                body = json.dumps(maquette_state).encode("utf-8")
            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(404)
        self._send_cors()
        self.end_headers()

    def do_POST(self):
        if self.path == "/api/maquette/door/unlock":
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length).decode("utf-8", errors="ignore") if length else "{}"
            try:
                payload = json.loads(raw_body)
            except ValueError:
                payload = {}
            cmd = str(payload.get("command", "REMOTE_OPEN"))
            mqtt_client.publish(TOPIC_DOOR_COMMAND, cmd, qos=1)
            print(f"[BRIDGE -> ESP32] Published {cmd} to {TOPIC_DOOR_COMMAND}")
            self.send_response(202)
            self._send_cors()
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"ok": True, "command": cmd}).encode("utf-8"))
            return
        self.send_response(404)
        self._send_cors()
        self.end_headers()

    def log_message(self, format, *args):
        return


def main():
    print(f"[BRIDGE] Connecting to local MQTT broker {MQTT_HOST}:{MQTT_PORT} ...")
    mqtt_client.connect_async(MQTT_HOST, MQTT_PORT, keepalive=60)
    mqtt_client.loop_start()

    server = ThreadingHTTPServer((HTTP_HOST, HTTP_PORT), BridgeHandler)
    print(f"[BRIDGE] Live Maquette API listening on http://{HTTP_HOST}:{HTTP_PORT}/api/maquette/state")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        mqtt_client.loop_stop()
        server.server_close()


if __name__ == "__main__":
    main()