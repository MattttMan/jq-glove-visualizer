const statusText = document.getElementById('status-text');
const handType = document.getElementById('hand-type');
const totalForce = document.getElementById('total-force');

const imuW = document.getElementById('imu-w');
const imuX = document.getElementById('imu-x');
const imuY = document.getElementById('imu-y');
const imuZ = document.getElementById('imu-z');

const flexBars = {
    thumb: document.getElementById('flex-thumb'),
    index: document.getElementById('flex-index'),
    middle: document.getElementById('flex-middle'),
    ring: document.getElementById('flex-ring'),
    little: document.getElementById('flex-little'),
};
const flexVals = {
    thumb: document.getElementById('val-thumb'),
    index: document.getElementById('val-index'),
    middle: document.getElementById('val-middle'),
    ring: document.getElementById('val-ring'),
    little: document.getElementById('val-little'),
};

const svgSensors = document.getElementById('sensors');
const sensorNodes = new Array(256).fill(null);

// Raw Data Grid Init
const rawGrid = document.getElementById('raw-grid');
const rawCells = new Array(256);
for(let i=0; i<256; i++) {
    const d = document.createElement('div');
    d.className = 'raw-cell';
    d.innerText = `[${i+1}] 0`;
    rawGrid.appendChild(d);
    rawCells[i] = d;
}

function valueToColor(val) {
    if (val <= 0) return '#101625'; // Resting state: super dark navy
    
    // Gradient: #101625 -> #00d2ff(cyan) -> #00ff88(green) -> #ffea00(yellow) -> #ff2a5f(red)
    let r, g, b;
    if (val < 60) {
        r = 0; g = val*3.5; b = 255;
    } else if (val < 120) {
        r = 0; g = 255; b = 255 - (val-60)*4;
    } else if (val < 180) {
        r = (val-120)*4; g = 255; b = 0;
    } else {
        r = 255; g = 255 - (val-180)*3; b = 0;
    }
    return `rgb(${Math.min(255,r)},${Math.min(255,g)},${Math.min(255,b)})`;
}

function createSensor(index, x, y) {
    // We also draw a subtle stroke to indicate position even when idle
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
    circle.setAttribute("r", 6);
    circle.setAttribute("fill", "#101625");
    circle.setAttribute("stroke", "rgba(255,255,255,0.1)");
    circle.setAttribute("stroke-width", "1");
    circle.style.transition = "fill 0.1s, r 0.1s";
    svgSensors.appendChild(circle);
    sensorNodes[index] = circle;
}

// Exactly Map Fingers 3x4 layout
function mapFinger(idxArr, topX, topY, angDeg) {
    const spacingX = 14;
    const spacingY = 16;
    const rad = angDeg * Math.PI/180;
    
    for(let r=0; r<4; r++) {
        for(let c=0; c<3; c++) {
            const index = idxArr[r*3 + c] - 1;
            // Local coords
            const lx = (c - 1) * spacingX;
            const ly = r * spacingY;
            // Global rotation
            const gx = topX + lx * Math.cos(rad) - ly * Math.sin(rad);
            const gy = topY + lx * Math.sin(rad) + ly * Math.cos(rad);
            createSensor(index, gx, gy);
        }
    }
}

// Data Array Indices from Hardware Spec Page 13
const thm = [240,239,238, 256,255,254, 16,15,14, 32,31,30];
const ind = [237,236,235, 253,252,251, 13,12,11, 29,28,27];
const mid = [234,233,232, 250,249,248, 10,9,8,   26,25,24];
const rng = [231,230,229, 247,246,245, 7,6,5,     23,22,21];
const lit = [228,227,226, 244,243,242, 4,3,2,     20,19,18];

// Placed properly simulating a hand spread
mapFinger(thm, 70, 240, -40);
mapFinger(ind, 150, 60, -10);
mapFinger(mid, 220, 30, 0);
mapFinger(rng, 290, 50, 10);
mapFinger(lit, 370, 100, 25);

// Map Palm Matrix Array Explicitly from Spec
const palmRows = [
    [61,60,59,58,57,56,55,54,53,52,51,50],              // 12
    [80,79,78,77,76,75,74,73,72,71,70,69,68,67,66],     // 15
    [96,95,94,93,92,91,90,89,88,87,86,85,84,83,82],     // 15
    [112,111,110,109,108,107,106,105,104,103,102,101,100,99,98],  // 15
    [128,127,126,125,124,123,122,121,120,119,118,117,116,115,114] // 15
];

const palmBaseY = 260;
const palmSpacingY = 22;
// Smoothly space out rows to follow physical hand taper
palmRows.forEach((row, rIdx) => {
    // Row widths change to follow the hand visually
    let startX = 130;
    let endX = 350;
    if (rIdx === 0) { startX = 140; endX = 320; }  // Narrower near finger joints
    else if (rIdx === 4) { startX = 160; endX = 330; } // Taper bottom wrist
    
    const count = row.length;
    const spacingX = (endX - startX) / (count - 1);
    
    row.forEach((index, cIdx) => {
        const gx = startX + cIdx * spacingX;
        const gy = palmBaseY + rIdx * palmSpacingY;
        createSensor(index - 1, gx, gy);
    });
});

// Draw a simple path enclosing the hand
const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
// A hand-shaped polyline path wrapping nicely around the mapped boundaries
path.setAttribute("d", "M120,250 L140,50 L180,45 L190,200 L200,20 L240,20 L250,200 L260,40 L300,50 L300,200 L340,90 L380,110 L350,260 L360,370 L150,370 L110,290 L40,260 L60,200 Z");
path.setAttribute("stroke", "rgba(255,255,255,0.08)");
path.setAttribute("stroke-width", "2");
path.setAttribute("fill", "rgba(0,0,0,0.2)");
path.setAttribute("stroke-linejoin", "round");
// Insert before sensors so it wraps behind them
svgSensors.parentElement.insertBefore(path, svgSensors);


// WebSocket Streaming Logic
const wsParams = new URL(window.location.href);
const wsUrl = `ws://${wsParams.hostname}:${wsParams.port || 8000}/ws`;

let ws;
function connect() {
    ws = new WebSocket(wsUrl);
    ws.onopen = () => {
        statusText.innerText = "LINK ESTABLISHED";
        statusText.style.color = "#00ff88";
    };
    ws.onclose = () => {
        statusText.innerText = "LINK DISCONNECTED";
        statusText.style.color = "#ff2a5f";
        setTimeout(connect, 2000);
    };
    ws.onmessage = (e) => {
        const data = JSON.parse(e.data);
        updateUI(data);
    };
}
connect();

function updateUI(data) {
    if (!data.connected) {
        statusText.innerText = "GLOVE OFFLINE";
        statusText.style.color = "#64748b";
        return;
    }
    statusText.innerText = "STREAMING DATA";
    statusText.style.color = "#00ff88";

    handType.innerText = data.hand === 1 ? "LEFT" : (data.hand === 2 ? "RIGHT" : "UNKNOWN");

    let totalF = 0;
    for (let i = 0; i < 256; i++) {
        const val = data.pressures[i] || 0;
        totalF += val;
        
        // Visual Hand Map Update
        const node = sensorNodes[i];
        if (node) {
            node.setAttribute("fill", valueToColor(val));
            if (val > 10) {
                const s = 6 + (val/255)*6; 
                node.setAttribute("r", s);
                node.setAttribute("stroke", "rgba(0,0,0,0)");
            } else {
                node.setAttribute("r", 6);
                node.setAttribute("stroke", "rgba(255,255,255,0.1)");
            }
        }
        
        // Raw DB Panel Update
        const rawCell = rawCells[i];
        rawCell.innerText = `[${i+1}] ${val}`;
        if (val > 10) {
            rawCell.classList.add('active');
            rawCell.style.color = valueToColor(val);
        } else {
            rawCell.classList.remove('active');
            rawCell.style.color = "#888";
        }
    }
    
    totalForce.innerText = (totalF * 0.01).toFixed(1) + " N";

    // Exact Flexion indices provided by diagram Image 3
    let thumbF = data.pressures[47-1] || 0;
    let indexF = data.pressures[44-1] || 0;
    let middleF = data.pressures[41-1] || 0;
    let ringF = data.pressures[38-1] || 0;
    let littleF = data.pressures[35-1] || 0;

    const setFlex = (key, val) => {
        let pct = Math.min(100, Math.max(0, (val / 150) * 100)); // Threshold mapping
        flexBars[key].style.width = pct + "%";
        flexVals[key].innerText = Math.round(pct) + "%";
    };

    setFlex('thumb', thumbF);
    setFlex('index', indexF);
    setFlex('middle', middleF);
    setFlex('ring', ringF);
    setFlex('little', littleF);

    if (data.quaternion && data.quaternion.length === 4) {
        imuW.innerText = data.quaternion[0].toFixed(3);
        imuX.innerText = data.quaternion[1].toFixed(3);
        imuY.innerText = data.quaternion[2].toFixed(3);
        imuZ.innerText = data.quaternion[3].toFixed(3);
    }
}
