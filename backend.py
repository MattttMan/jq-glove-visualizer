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

# Serve the static HTML frontend
app.mount("/static", StaticFiles(directory="public"), name="static")

# Globals for glove data
glove_state = {
    "connected": False,
    "hand": 0,
    "pressures": [0] * 256,
    "quaternion": [1.0, 0.0, 0.0, 0.0]
}

active_connections = set()

def read_serial():
    ports = serial.tools.list_ports.comports()
    target_port = None
    for p in ports:
        if 'usbmodem' in p.device or 'usbserial' in p.device:
            target_port = p.device
            break

    if not target_port:
        print("No serial port found for gloves.")
        return

    print(f"Opening port {target_port} at 921600 baud")
    try:
        ser = serial.Serial(target_port, 921600, timeout=1)
        glove_state["connected"] = True
    except Exception as e:
        print("Failed to open serial:", e)
        return

    sync_pattern = b'\xaa\x55\x03\x99'
    buf = bytearray()
    
    seq1_data = [0]*128

    while True:
        try:
            if ser.in_waiting:
                buf.extend(ser.read(ser.in_waiting))
            else:
                buf.extend(ser.read(100))
                
            pos = buf.find(sync_pattern)
            if pos != -1:
                # We found sync. Find the next sync to extract a complete packet.
                start = pos + 4
                next_pos = buf.find(sync_pattern, start)
                if next_pos != -1:
                    packet = buf[start:next_pos]
                    # Process the packet
                    if len(packet) >= 2:
                        hand = packet[0]
                        seq = packet[1]
                        
                        glove_state["hand"] = hand
                        
                        if seq == 1 and len(packet) >= 130:
                            seq1_data = list(packet[2:130])
                        elif seq == 2 and len(packet) >= 146:
                            seq2_data = list(packet[2:130])
                            
                            # Combine
                            glove_state["pressures"] = seq1_data + seq2_data
                            
                            # Extract Quaternion (16 bytes = 4 floats, little endian)
                            q_bytes = packet[130:146]
                            if len(q_bytes) == 16:
                                q = struct.unpack('<ffff', q_bytes)
                                glove_state["quaternion"] = list(q)
                            
                    # Remove the processed data from buffer
                    buf = buf[next_pos:]
        except Exception as e:
            print("Serial error:", e)
            glove_state["connected"] = False
            break

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_connections.add(websocket)
    try:
        while True:
            await websocket.send_json(glove_state)
            await asyncio.sleep(0.03) # ~30fps update rate
    except WebSocketDisconnect:
        active_connections.remove(websocket)
    except Exception as e:
        print("WS Error:", e)
        if websocket in active_connections:
            active_connections.remove(websocket)

@app.on_event("startup")
async def startup_event():
    threading.Thread(target=read_serial, daemon=True).start()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)

