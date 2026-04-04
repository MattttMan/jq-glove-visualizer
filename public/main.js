const statusText   = document.getElementById('status-text');
const handType     = document.getElementById('hand-type');
const totalForce   = document.getElementById('total-force');
const canvasTitle  = document.getElementById('canvas-title');

const imuW = document.getElementById('imu-w');
const imuX = document.getElementById('imu-x');
const imuY = document.getElementById('imu-y');
const imuZ = document.getElementById('imu-z');

const flexBars = {
    thumb:  document.getElementById('flex-thumb'),
    index:  document.getElementById('flex-index'),
    middle: document.getElementById('flex-middle'),
    ring:   document.getElementById('flex-ring'),
    little: document.getElementById('flex-little'),
};
const flexVals = {
    thumb:  document.getElementById('val-thumb'),
    index:  document.getElementById('val-index'),
    middle: document.getElementById('val-middle'),
    ring:   document.getElementById('val-ring'),
    little: document.getElementById('val-little'),
};

const svgSensors = document.getElementById('sensors');

// Raw Data Grid
const rawGrid = document.getElementById('raw-grid');
const rawCells = new Array(256);
for (let i = 0; i < 256; i++) {
    const d = document.createElement('div');
    d.className = 'raw-cell';
    d.innerText = `[${i + 1}] 0`;
    rawGrid.appendChild(d);
    rawCells[i] = d;
}

function valueToColor(val) {
    if (val <= 0) return '#101625';
    let r, g, b;
    if (val < 60)        { r = 0;           g = val * 3.5;       b = 255; }
    else if (val < 120)  { r = 0;           g = 255;             b = 255 - (val - 60) * 4; }
    else if (val < 180)  { r = (val-120)*4; g = 255;             b = 0; }
    else                 { r = 255;         g = 255-(val-180)*3; b = 0; }
    return `rgb(${Math.min(255,r)},${Math.min(255,g)},${Math.min(255,b)})`;
}

let activeSensors = [];

function clearSensors() {
    svgSensors.innerHTML = '';
    activeSensors = [];
}

function createSensor(index, x, y) {
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
    circle.setAttribute("r", 4.5);
    circle.setAttribute("fill", "#101625");
    circle.setAttribute("stroke", "rgba(255,255,255,0.12)");
    circle.setAttribute("stroke-width", "0.8");
    circle.style.transition = "fill 0.08s, r 0.08s, stroke 0.08s";
    svgSensors.appendChild(circle);
    activeSensors.push({ circle, index });
}

// =============================
// CSV SENSOR POSITIONS (from glove_dots_final.csv)
// 162 physical sensor dot positions [x_mm, y_mm] for RIGHT hand
// Left hand mirrors x (negates x_mm)
// =============================
const CSV_POSITIONS = [
    [11.97,0.00],[18.12,0.47],[24.46,0.52],[23.94,4.60],[13.15,4.65],
    [18.04,4.80],[38.87,7.08],[44.63,7.39],[50.88,7.49],[14.29,8.55],
    [18.22,8.83],[22.03,8.84],[-15.29,10.70],[38.90,11.28],[-8.93,11.36],
    [44.63,11.57],[49.57,11.74],[-2.03,11.84],[13.41,13.00],[17.92,13.00],
    [21.41,13.00],[45.02,15.68],[40.45,15.69],[48.20,15.95],[-14.65,16.01],
    [-9.30,16.40],[-3.88,16.86],[44.18,18.94],[40.07,19.35],[-10.59,19.76],
    [-14.89,19.97],[48.07,19.97],[-6.69,20.58],[-14.07,23.87],[-10.38,23.87],
    [-6.89,24.69],[68.21,32.77],[73.88,32.97],[63.11,33.08],[17.51,33.51],
    [63.18,37.36],[68.17,37.36],[73.16,37.36],[42.53,39.04],[-11.00,40.07],
    [64.60,41.64],[68.17,41.64],[72.03,41.66],[67.35,44.79],[64.28,45.20],
    [70.84,45.20],[17.10,45.40],[41.92,50.73],[-11.41,52.17],[15.26,57.91],
    [67.76,60.78],[-11.61,62.43],[41.92,63.04],[67.35,68.99],[14.64,71.45],
    [-12.23,75.55],[41.30,75.76],[67.35,75.76],[-61.52,78.92],[-68.06,82.66],
    [-59.70,83.25],[66.94,83.76],[14.44,84.17],[40.89,85.19],[-12.64,86.01],
    [-73.88,86.69],[-65.42,86.83],[-56.91,86.91],[-71.72,90.19],[-63.20,90.35],
    [-53.96,90.94],[66.53,91.14],[14.44,91.34],[-12.43,92.16],[40.07,93.19],
    [-69.11,94.07],[-60.37,94.73],[66.53,96.27],[-66.67,98.71],[18.83,105.33],
    [25.13,105.44],[12.53,105.84],[-52.84,105.91],[32.06,106.34],[7.30,106.87],
    [37.79,108.00],[1.56,108.33],[43.92,110.12],[-49.76,110.21],[49.43,112.51],
    [-46.89,114.11],[53.90,115.56],[-43.61,118.62],[58.68,118.72],[62.39,123.01],
    [-39.92,123.55],[15.70,125.47],[21.97,125.51],[9.85,125.83],[-36.84,126.42],
    [28.15,126.57],[1.81,126.89],[33.88,127.53],[38.91,129.39],[-8.44,130.29],
    [44.38,131.14],[-18.17,133.42],[49.47,133.88],[-26.90,136.76],[54.54,137.27],
    [-34.86,140.30],[58.96,141.64],[21.08,143.72],[15.26,143.85],[8.92,143.93],
    [27.13,144.54],[2.30,144.69],[33.03,145.45],[-4.84,146.12],[38.58,146.81],
    [-11.72,147.66],[43.80,148.84],[-16.89,149.48],[48.91,151.49],[-22.53,151.66],
    [-28.28,153.14],[53.66,154.68],[15.66,157.76],[21.38,157.94],[9.90,157.98],
    [3.63,158.98],[27.14,158.99],[31.67,160.25],[-2.49,160.46],[-7.49,161.81],
    [36.48,161.83],[-12.56,163.11],[-18.49,163.99],[40.36,163.99],[-25.00,165.49],
    [45.15,166.72],[48.91,168.35],[9.30,174.36],[13.90,174.71],[19.57,174.78],
    [3.97,174.98],[-1.94,175.28],[24.46,175.28],[28.50,175.47],[-7.44,175.48],
    [32.05,176.19],[-13.27,176.66],[35.67,176.87],[39.39,177.50],[43.17,178.00],
    [-20.38,178.12],[47.32,179.00]
];

// =============================
// DOT-TO-SENSOR INDEX MAPPING (all 0-based)
// Maps each CSV dot (0-161) to pressure array index (0-based)
// Derived from JQ spec pages 12-13 finger grids + palm grid
// Fingers mapped L→R/T→B per spec; palm rows spatially matched
// =============================

// RIGHT HAND — JQGY-YL-31
const RIGHT_SENSOR_MAP = [
    // Middle finger (dots 0-5, 9-11, 18-20)
    233,232,231,  // dots 0-2: row 1 (spec 234,233,232)
    247,249,248,  // dots 3-5: row 2 (spec 248,250,249)
    // Ring finger (dots 6-8)
    230,229,228,  // dots 6-8: row 1 (spec 231,230,229)
    // Middle row 3
    9,8,7,        // dots 9-11: (spec 10,9,8)
    // Index row 1 + Ring row 2 interleaved
    236,          // dot 12: index r1 left (spec 237)
    246,          // dot 13: ring r2 left (spec 247)
    235,          // dot 14: index r1 mid (spec 236)
    245,244,      // dots 15-16: ring r2 mid/right (spec 246,245)
    234,          // dot 17: index r1 right (spec 235)
    // Middle row 4
    25,24,23,     // dots 18-20: (spec 26,25,24)
    // Ring row 3 (sorted by x: dot22,dot21,dot23)
    5,6,4,        // dots 21-23: (spec 6,7,5)
    // Index row 2
    252,251,250,  // dots 24-26: (spec 253,252,251)
    // Ring row 4 + Index row 3 interleaved
    21,22,        // dots 27-28: ring r4 mid/left (spec 22,23)
    11,12,        // dots 29-30: index r3 mid/left (spec 12,13)
    20,           // dot 31: ring r4 right (spec 21)
    10,           // dot 32: index r3 right (spec 11)
    // Index row 4
    28,27,26,     // dots 33-35: (spec 29,28,27)
    // Little finger row 1 (sorted by x: dot38,dot36,dot37)
    226,225,227,  // dots 36-38: (spec 227,226,228)
    // Transition
    0,            // dot 39
    // Little row 2
    243,242,241,  // dots 40-42: (spec 244,243,242)
    // Transition
    16,32,        // dots 43-44
    // Little row 3
    3,2,1,        // dots 45-47: (spec 4,3,2)
    // Little row 4 (sorted by x: dot49,dot48,dot50)
    18,19,17,     // dots 48-50: (spec 19,20,18)
    // Transition zone (inter-finger / side sensors)
    33,34,35,36,37,38,39,40,41,42,43,44,  // dots 51-62
    // Thumb row 1 (sorted by x: dot64,dot63,dot65)
    238,239,237,  // dots 63-65: (spec 239,240,238)
    // Transition
    45,46,47,48,  // dots 66-69
    // Thumb row 2
    255,254,253,  // dots 70-72: (spec 256,255,254)
    // Thumb row 3
    15,14,13,     // dots 73-75: (spec 16,15,14)
    // Transition
    61,80,96,112, // dots 76-79
    // Thumb row 4 (sorted by x: dot80,dot83,dot81)
    31,29,        // dots 80-81: (spec 32,30)
    // Transition
    240,          // dot 82
    // Thumb row 4 mid
    30,           // dot 83: (spec 31)
    // Palm row 1 (spec 61..50, 0-based 60..49)
    60,59,58,57,56,55,54,53,52,51,50,49,
    // Palm gap
    62,63,64,
    // Palm row 2 (spec 80..66, 0-based 79..65)
    79,78,77,76,75,74,73,72,71,70,69,68,67,66,65,
    // Palm row 3 (spec 96..82, 0-based 95..81)
    95,94,93,92,91,90,89,88,87,86,85,84,83,82,81,
    // Palm row 4 (spec 112..98, 0-based 111..97)
    111,110,109,108,107,106,105,104,103,102,101,100,99,98,97,
    // Palm row 5 (spec 128..114, 0-based 127..113)
    127,126,125,124,123,122,121,120,119,118,117,116,115,114,113,
    // Palm extra
    128,129,130
];

// LEFT HAND — JQGY-YL-11
// Mirror of right hand positions (x negated), with left hand spec indices
// Finger L→R ordering is REVERSED because x is mirrored
const LEFT_SENSOR_MAP = [
    // Middle finger — left spec: 25,24,23, 9,8,7, 249,248,247, 233,232,231
    // After x-mirror, original L→R becomes R→L, so assignment reverses
    22,23,24,     // dots 0-2: row 1 → left spec reversed: 23,24,25 → 0b: 22,23,24
    8,6,7,        // dots 3-5: row 2 → left spec reversed: 7,9,8 → 0b: 6,8,7 → sorted: 8,6,7
    // Ring — left spec: 28,27,26, 12,11,10, 252,251,250, 236,235,234
    25,26,27,     // dots 6-8: row 1 reversed
    // Middle row 3
    246,247,248,  // dots 9-11
    // Index r1 left + Ring r2 interleaved — left index spec: 22,21,20, 6,5,4, 246,245,244, 230,229,228
    19,           // dot 12: index r1 (mirror-right → spec 20 → 0b 19)
    9,            // dot 13: ring r2 (mirror-right → spec 10 → 0b 9)
    20,           // dot 14: index r1 mid
    10,11,        // dots 15-16: ring r2
    21,           // dot 17: index r1 (mirror-left → spec 22 → 0b 21)
    // Middle row 4
    230,231,232,  // dots 18-20
    // Ring row 3
    250,249,251,  // dots 21-23
    // Index row 2
    3,4,5,        // dots 24-26: left spec 6,5,4 reversed → 4,5,6 → 0b 3,4,5
    // Ring r4 + Index r3 interleaved
    234,233,      // dots 27-28: ring r4
    244,243,      // dots 29-30: index r3
    235,          // dot 31: ring r4
    245,          // dot 32: index r3
    // Index row 4
    227,228,229,  // dots 33-35: left spec 230,229,228 reversed → 228,229,230 → 0b 227,228,229
    // Little — left spec: 31,30,29, 15,14,13, 255,254,253, 239,238,237
    29,30,28,     // dots 36-38: row 1 reversed
    // Transition
    15,           // dot 39
    // Little row 2
    12,13,14,     // dots 40-42: reversed
    // Transition
    31,32,        // dots 43-44
    // Little row 3
    252,253,254,  // dots 45-47: reversed
    // Little row 4
    237,236,238,  // dots 48-50: reversed
    // Transition zone
    33,34,35,36,37,38,39,207,208,210,211,213,  // dots 51-62
    // Thumb — left spec: 19,18,17, 3,2,1, 243,242,241, 227,226,225
    17,16,18,     // dots 63-65: row 1 reversed
    // Transition
    214,216,217,219,  // dots 66-69
    // Thumb row 2
    0,1,2,        // dots 70-72: reversed
    // Thumb row 3
    240,241,242,  // dots 73-75: reversed
    // Transition
    220,222,223,239,  // dots 76-79
    // Thumb row 4
    224,226,      // dots 80-81
    // Transition
    255,          // dot 82
    // Thumb row 4 mid
    225,          // dot 83
    // Palm — left spec rows: 207..196, 191..177, 175..161, 159..145, 143..129
    // 0-based: 206..195, 190..176, 174..160, 158..144, 142..128
    206,205,204,203,202,201,200,199,198,197,196,195,  // row 1
    194,193,192,                                        // gap
    190,189,188,187,186,185,184,183,182,181,180,179,178,177,176,  // row 2
    175,                                                // gap
    174,173,172,171,170,169,168,167,166,165,164,163,162,161,160,  // row 3
    159,                                                // gap
    158,157,156,155,154,153,152,151,150,149,148,147,146,145,144,  // row 4
    143,                                                // gap
    142,141,140,139,138,137,136,135,134,133,132,131,130,129,128   // row 5
];

// Flexion sensor indices (1-based, for flexion bar display)
const flexMaps = {
    right: { thumb: 47, index: 44, middle: 41, ring: 38, little: 35 },
    left:  { thumb: 210, index: 213, middle: 216, ring: 219, little: 222 },
};

// =============================
// RENDER — CSV-based for both hands
// =============================
let currentRenderedGlove = null;

function renderGloveShape(gloveKey) {
    if (currentRenderedGlove === gloveKey) return;
    currentRenderedGlove = gloveKey;
    clearSensors();

    const SVG_W = 450, SVG_H = 550;
    const margin = 35;
    const xMin = -76, xMax = 76;
    const yMin = -3,  yMax = 182;

    const sensorMap = (gloveKey === 'right') ? RIGHT_SENSOR_MAP : LEFT_SENSOR_MAP;
    const mirrorX = (gloveKey === 'left');

    for (let i = 0; i < CSV_POSITIONS.length; i++) {
        let [xmm, ymm] = CSV_POSITIONS[i];
        if (mirrorX) xmm = -xmm;  // flip for left hand
        const sx = (xmm - xMin) / (xMax - xMin) * (SVG_W - 2 * margin) + margin;
        const sy = (ymm - yMin) / (yMax - yMin) * (SVG_H - 2 * margin) + margin;
        createSensor(sensorMap[i], sx, sy);
    }

    canvasTitle.innerText = (gloveKey === 'left') ? 'LEFT HAND TOPOLOGY' : 'RIGHT HAND TOPOLOGY';
}

// =============================
// GLOVE SELECTION STATE
// =============================
let activeGlove = 'right';
let lastData = null;

function selectGlove(key) {
    activeGlove = key;
    document.getElementById('tab-left').classList.toggle('active',  key === 'left');
    document.getElementById('tab-right').classList.toggle('active', key === 'right');
    currentRenderedGlove = null;
    if (lastData) updateUI(lastData);
}

// =============================
// WEBSOCKET
// =============================
const wsParams = new URL(window.location.href);
const wsUrl    = `ws://${wsParams.hostname}:${wsParams.port || 8000}/ws`;

let ws;
function connect() {
    ws = new WebSocket(wsUrl);
    ws.onopen  = () => { statusText.innerText = "LINK ESTABLISHED"; statusText.style.color = "#00ff88"; };
    ws.onclose = () => { statusText.innerText = "LINK DISCONNECTED"; statusText.style.color = "#ff2a5f"; setTimeout(connect, 2000); };
    ws.onmessage = (e) => {
        lastData = JSON.parse(e.data);
        updateDots(lastData);
        updateUI(lastData);
    };
}
connect();

function updateDots(data) {
    ['left', 'right'].forEach(k => {
        const dot = document.getElementById(`dot-${k}`);
        if (dot) dot.classList.toggle('online', !!(data[k] && data[k].connected));
    });
}

function updateUI(data) {
    const gloveData = data[activeGlove];

    if (!gloveData || !gloveData.connected) {
        statusText.innerText = "GLOVE OFFLINE";
        statusText.style.color = "#64748b";
        handType.innerText = `${activeGlove.toUpperCase()} — OFFLINE`;
        return;
    }

    statusText.innerText = "STREAMING DATA";
    statusText.style.color = "#00ff88";
    handType.innerText    = `${activeGlove.toUpperCase()} HAND — ONLINE`;

    renderGloveShape(activeGlove);

    const pressures = gloveData.pressures;
    const flexMap   = flexMaps[activeGlove];

    let totalF = 0;
    for (let i = 0; i < 256; i++) {
        const val = pressures[i] || 0;
        totalF += val;
        rawCells[i].innerText = `[${i + 1}] ${val}`;
        if (val > 10) {
            rawCells[i].classList.add('active');
            rawCells[i].style.color = valueToColor(val);
        } else {
            rawCells[i].classList.remove('active');
            rawCells[i].style.color = "#888";
        }
    }

    // Update SVG sensor circles
    activeSensors.forEach(sensor => {
        const val = pressures[sensor.index] || 0;
        sensor.circle.setAttribute("fill", valueToColor(val));
        if (val > 10) {
            sensor.circle.setAttribute("r", 4.5 + (val / 255) * 5);
            sensor.circle.setAttribute("stroke", "rgba(0,0,0,0)");
        } else {
            sensor.circle.setAttribute("r", 4.5);
            sensor.circle.setAttribute("stroke", "rgba(255,255,255,0.12)");
        }
    });

    totalForce.innerText = (totalF * 0.01).toFixed(1) + " N";

    // Flexion bars (1-based index → 0-based)
    const setFlex = (key, idx) => {
        const val = pressures[idx - 1] || 0;
        const pct = Math.min(100, Math.max(0, (val / 150) * 100));
        flexBars[key].style.width = pct + "%";
        flexVals[key].innerText   = Math.round(pct) + "%";
    };
    setFlex('thumb',  flexMap.thumb);
    setFlex('index',  flexMap.index);
    setFlex('middle', flexMap.middle);
    setFlex('ring',   flexMap.ring);
    setFlex('little', flexMap.little);

    // IMU quaternion
    if (gloveData.quaternion && gloveData.quaternion.length === 4) {
        imuW.innerText = gloveData.quaternion[0].toFixed(3);
        imuX.innerText = gloveData.quaternion[1].toFixed(3);
        imuY.innerText = gloveData.quaternion[2].toFixed(3);
        imuZ.innerText = gloveData.quaternion[3].toFixed(3);
    }
}

// Set default active tab to right
document.getElementById('tab-left').classList.remove('active');
document.getElementById('tab-right').classList.add('active');

// Initial render
renderGloveShape('right');
