// Telemetry Elements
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
const svgOutlines = document.getElementById('outlines');
const sensorNodes = new Array(256).fill(null);

function valueToColor(val) {
    if (val <= 0) return '#101625'; // Resting state: super dark navy
    
    // Gradient: #112a46 -> #00d2ff(cyan) -> #00ff88(green) -> #ffea00(yellow) -> #ff2a5f(red)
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

// Build 3x4 Grids for each finger
function buildFingerGrid(baseX, baseY, width, height, indices, angleDeg=0) {
    // indices comes in rows of 3 (Top to Bottom)
    // Draw an outline boundary capsule for the finger
    const rad = angleDeg * (Math.PI / 180);
    const hw = width / 2;
    
    // Create outline rect
    const outline = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    outline.setAttribute("x", -width/2);
    outline.setAttribute("y", 0);
    outline.setAttribute("width", width);
    outline.setAttribute("height", height);
    outline.setAttribute("rx", width/2);
    
    // Apply transform relative to the SVG root
    outline.setAttribute("transform", `translate(${baseX},${baseY}) rotate(${angleDeg})`);
    svgOutlines.appendChild(outline);
    
    // Matrix spacing
    const ySpacing = height / 5;
    const xSpacing = width / 4;
    
    for (let r=0; r<4; r++) {
        for (let c=0; c<3; c++) {
            const index = indices[r*3 + c] - 1; // 1-based to 0-based
            const lx = -width/2 + xSpacing * (c + 1);
            const ly = ySpacing * (r + 1);
            
            // Rotate the local coordinate into global space
            const gx = baseX + lx * Math.cos(rad) - ly * Math.sin(rad);
            const gy = baseY + lx * Math.sin(rad) + ly * Math.cos(rad);
            
            createSensor(index, gx, gy);
        }
    }
}

// Build Palm Grid
function buildPalmGrid(baseX, baseY, width, height, rowsArr) {
    const outline = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    outline.setAttribute("x", baseX - width/2);
    outline.setAttribute("y", baseY);
    outline.setAttribute("width", width);
    outline.setAttribute("height", height);
    outline.setAttribute("rx", 20);
    svgOutlines.appendChild(outline);
    
    const ySpacing = height / 6;
    rowsArr.forEach((rowIndices, rIdx) => {
        const xSpacing = width / (rowIndices.length + 1);
        rowIndices.forEach((index, cIdx) => {
            const gx = (baseX - width/2) + xSpacing * (cIdx + 1);
            const gy = baseY + ySpacing * (rIdx + 1);
            createSensor(index - 1, gx, gy);
        });
    });
}

function createSensor(index, x, y) {
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
    circle.setAttribute("r", 5);
    circle.setAttribute("fill", "#101625");
    circle.style.transition = "fill 0.1s, r 0.1s";
    svgSensors.appendChild(circle);
    sensorNodes[index] = circle;
}

// Data Arrays explicitly from JQ manual
const thm = [240,239,238, 256,255,254, 16,15,14, 32,31,30];
const ind = [237,236,235, 253,252,251, 13,12,11, 29,28,27];
const mid = [234,233,232, 250,249,248, 10,9,8,     26,25,24];
const rng = [231,230,229, 247,246,245, 7,6,5,       23,22,21];
const lit = [228,227,226, 244,243,242, 4,3,2,       20,19,18];

const palmRows = [
    [61,60,59,58,57,56,55,54,53,52,51,50],
    [80,79,78,77,76,75,74,73,72,71,70,69,68,67,66],
    [96,95,94,93,92,91,90,89,88,87,86,85,84,83,82],
    [112,111,110,109,108,107,106,105,104,103,102,101,100,99,98],
    [128,127,126,125,124,123,122,121,120,119,118,117,116,115,114]
];

// Layout logic for visual right hand spread
buildFingerGrid(150, 220, 44, 130, thm, -35); // Thumb (angled left)
buildFingerGrid(220, 80, 36, 170, ind, -8);   // Index
buildFingerGrid(280, 50, 38, 190, mid, 0);    // Middle
buildFingerGrid(340, 70, 36, 180, rng, 8);    // Ring
buildFingerGrid(400, 140, 34, 140, lit, 20);  // Little

buildPalmGrid(275, 270, 200, 200, palmRows);  // Massive Palm Block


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
        
        const node = sensorNodes[i];
        if (node) {
            node.setAttribute("fill", valueToColor(val));
            if (val > 20) {
                const s = 5 + (val/255)*4; // Grow dot radius slightly on press
                node.setAttribute("r", s);
                // Optional SVG glow filter could be added, but standard filling is cleaner as requested
            } else {
                node.setAttribute("r", 5);
            }
        }
    }
    
    // Scale heuristic (display arbitrary Newtons)
    totalForce.innerText = (totalF * 0.01).toFixed(1) + " N";

    // Exact Flexion indices provided by diagram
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
