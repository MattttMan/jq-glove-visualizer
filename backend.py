import asyncio
import serial
import serial.tools.list_ports
import struct
import json
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import threading

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="public"), name="static")

# Per-hand glove state — keyed "left" (0x01) and "right" (0x02)
glove_states = {
    "left":  {"connected": False, "pressures": [0] * 256, "quaternion": [1.0, 0.0, 0.0, 0.0]},
    "right": {"connected": False, "pressures": [0] * 256, "quaternion": [1.0, 0.0, 0.0, 0.0]},
}

HAND_ID_TO_KEY = {0x01: "left", 0x02: "right"}

active_connections = set()

# Ports currently being read — used by the hotplug watcher to avoid duplicates
active_ports: set[str] = set()
active_ports_lock = threading.Lock()


def _is_glove_port(p) -> bool:
    dev  = p.device.lower()
    desc = (p.description or "").lower()
    return ('usbmodem' in dev or 'usbserial' in dev or
            'ch340' in desc or 'cp210' in desc or 'ftdi' in desc)


def _start_port(port_device: str):
    with active_ports_lock:
        if port_device in active_ports:
            return
        active_ports.add(port_device)
    print(f"Hotplug: new port detected → {port_device}")
    threading.Thread(target=read_serial, args=(port_device,), daemon=True).start()


def hotplug_watcher():
    """Poll for new USB serial ports every 2 seconds and start readers as needed."""
    while True:
        threading.Event().wait(2)
        for p in serial.tools.list_ports.comports():
            if _is_glove_port(p):
                _start_port(p.device)


def read_serial(port_device):
    """One thread per USB serial port (one per Bluetooth receiver)."""
    print(f"Opening port {port_device} at 921600 baud")
    try:
        ser = serial.Serial(port_device, 921600, timeout=1)
    except Exception as e:
        print(f"Failed to open {port_device}: {e}")
        with active_ports_lock:
            active_ports.discard(port_device)
        return

    sync_pattern = b'\xaa\x55\x03\x99'
    buf = bytearray()

    # Per-hand seq1 cache local to this port's thread
    # Keyed by hand_id byte so one receiver feeding two hands still works
    seq1_cache = {}

    while True:
        try:
            if ser.in_waiting:
                buf.extend(ser.read(ser.in_waiting))
            else:
                buf.extend(ser.read(100))

            # Process every complete packet in the buffer
            while True:
                pos = buf.find(sync_pattern)
                if pos == -1:
                    break
                start = pos + 4  # first byte after the 4-byte sync
                next_pos = buf.find(sync_pattern, start)
                if next_pos == -1:
                    break  # wait for more data

                packet = buf[start:next_pos]
                buf = buf[next_pos:]  # consume up to (not including) next sync

                # Protocol layout (page 15 of spec):
                # [AA 55 03 99] [Packet Order] [Sensor Type] [Data...]
                #   already consumed ^          ^               ^
                if len(packet) < 2:
                    continue

                seq  = packet[0]   # 0x01 = first packet,  0x02 = second packet
                hand = packet[1]   # 0x01 = LH,             0x02 = RH

                hand_key = HAND_ID_TO_KEY.get(hand)
                if hand_key is None:
                    continue  # unknown device type (foot etc.) — ignore

                if seq == 0x01:
                    # First packet: 128 bytes of sensor data (indices 1-128)
                    if len(packet) >= 130:
                        seq1_cache[hand] = list(packet[2:130])

                elif seq == 0x02:
                    # Second packet: 128 bytes sensor data (indices 129-256) + 16 bytes quaternion
                    if len(packet) >= 130 and hand in seq1_cache:
                        seq2_data = list(packet[2:130])
                        glove_states[hand_key]["pressures"] = seq1_cache[hand] + seq2_data
                        glove_states[hand_key]["connected"] = True

                        # Quaternion: 4 × float32 little-endian
                        if len(packet) >= 146:
                            q_bytes = packet[130:146]
                            q = struct.unpack('<ffff', q_bytes)
                            glove_states[hand_key]["quaternion"] = list(q)

        except Exception as e:
            print(f"Serial error on {port_device}: {e}")
            for key in glove_states:
                glove_states[key]["connected"] = False
            break

    with active_ports_lock:
        active_ports.discard(port_device)
    print(f"Port {port_device} closed — will re-detect on reconnect")


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_connections.add(websocket)
    try:
        while True:
            await websocket.send_json(glove_states)
            await asyncio.sleep(0.03)  # ~30 fps
    except WebSocketDisconnect:
        active_connections.discard(websocket)
    except Exception as e:
        print("WS Error:", e)
        active_connections.discard(websocket)


@app.on_event("startup")
async def startup_event():
    ports = serial.tools.list_ports.comports()
    found = [p.device for p in ports if _is_glove_port(p)]

    if not found:
        print("WARNING: No USB serial ports found for gloves.")
        print("Available ports:", [p.device for p in ports])
    else:
        print(f"Found {len(found)} serial port(s): {found}")
        for port in found:
            _start_port(port)

    # Background thread watches for newly plugged-in gloves
    threading.Thread(target=hotplug_watcher, daemon=True).start()
    print("Hotplug watcher started — will auto-detect new gloves every 2 s")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
