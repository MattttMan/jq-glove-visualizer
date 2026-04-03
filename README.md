# JQ Precision Glove Visualizer

A real-time telemetry and 2D topology visualizer for JQ Precision Tactile Gloves (Specifically configured for the Right Hand format).

## Features
- **Clean 2D CSS Hardware Outline**: A minimalist right-hand outline exactly housing the 162 active pressure sensor points.
- **Force Gradient Mapping**: The active pressure points map via a dynamic color gradient: 
  `Dark Navy (Idle) → Cyan (Light) → Green (Medium) → Yellow (Strong) → Red (Maximum)`
- **Isolated Telemetry Feed**: Real-time readout of 6-axis IMU Hardware Quaternions (`W, X, Y, Z`) and dedicated Finger Flexion values extracted from the active grid arrays.
- **WebSockets + FastAPI**: Ultra-low latency backend Python parser interacting directly over USB-Serial to process byte frames and ship them to the web UI at 30+ updates per second.

## Setup & Connection Instructions

### 1. Requirements
Ensure you are using python 3.10+ and standard tools installed. Wait to plug the glove's USB Bluetooth receiver dongle into your computer.

### 2. Installation
Navgiate to this codebase and set up a virtual environment:
```bash
python3 -m venv venv
source venv/bin/activate
pip install fastapi uvicorn websockets pyserial
```

### 3. Connect the Device
1. Put the glove on your right hand and press the main board switch to **Power On** (Blue flash).
2. Plug the USB Dongle Receiver into your computer. Wait until the receiver blinks and binds. You should see it connect successfully.
3. The port will typically bind as `/dev/cu.usbmodem5B3D0317811` (or similar depending on machine). The script automatically scans for `usbmodem` and connects gracefully.

### 4. Running the Dashboard
Start the Python backend which will handle Serial-to-WebSockets automatically:
```bash
python backend.py
```

### 5. Access the Visualizer
In your browser (Chrome recommended), navigate to:
```
http://127.0.0.1:8000/static/index.html
```
Press down on individual fingers and you will instantly see the dynamic gradient trigger on your exact joint and the total grip force (N) rise alongside real-time orientation offsets from the Kinematic Quaternions.

## Accessing Raw Data Yourself
If you want to plug the glove into a different format (like Unity or Robot OS), simply listen to the WebSocket from the FastApi server:
```javascript
const ws = new WebSocket('ws://127.0.0.1:8000/ws');
ws.onmessage = (e) => {
    const data = JSON.parse(e.data);
    // data.pressures = [0, 0, ... 255] (length 256 array)
    // data.quaternion = [0.99, 0.01, 0.01, 0.0]
    // data.hand = 2 (Right Hand)
}
```
