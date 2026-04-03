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
    // Also remove any outline path that was inserted before svgSensors
    const existingPath = svgSensors.parentElement.querySelector('path.hand-outline');
    if (existingPath) existingPath.remove();
    activeSensors = [];
}

function createSensor(index, x, y) {
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
    circle.setAttribute("r", 6);
    circle.setAttribute("fill", "#101625");
    circle.setAttribute("stroke", "rgba(255,255,255,0.1)");
    circle.setAttribute("stroke-width", "1");
    circle.style.transition = "fill 0.1s, r 0.1s, stroke 0.1s";
    svgSensors.appendChild(circle);
    activeSensors.push({ circle, index });
}

// Map a 4-row × 3-col finger block of 12 sensors.
// idxArr: 12 1-based indices;  topX/topY: tip position;  angDeg: angle from vertical
function mapFinger(idxArr, topX, topY, angDeg) {
    const spacingX = 14;
    const spacingY = 16;
    const rad = angDeg * Math.PI / 180;
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
            const index = idxArr[r * 3 + c] - 1;  // convert to 0-based
            const lx = (c - 1) * spacingX;
            const ly = r * spacingY;
            const gx = topX + lx * Math.cos(rad) - ly * Math.sin(rad);
            const gy = topY + lx * Math.sin(rad) + ly * Math.cos(rad);
            createSensor(index, gx, gy);
        }
    }
}

// Map palm rows. mirrorX=true flips x within SVG width (450).
function mapPalm(palmRowsArr, mirrorX) {
    const SVG_W = 450;
    const palmBaseY = 260;
    const palmSpacingY = 22;
    palmRowsArr.forEach((row, rIdx) => {
        let startX = 130;
        let endX   = 350;
        if (rIdx === 0) { startX = 140; endX = 320; }
        if (rIdx === 4) { startX = 160; endX = 330; }

        const count = row.length;
        const spacingX = (endX - startX) / (count - 1);

        row.forEach((index, cIdx) => {
            let gx = startX + cIdx * spacingX;
            if (mirrorX) gx = SVG_W - gx;
            const gy = palmBaseY + rIdx * palmSpacingY;
            createSensor(index - 1, gx, gy);
        });
    });
}

// =============================
// HARDWARE SENSOR MAPPINGS
// From JQ spec pages 12-13 (1-based indices)
// =============================
const maps = {
    // Left Hand — JQGY-YL-11
    left: {
        thmArr: [19,18,17,  3, 2, 1, 243,242,241, 227,226,225],
        indArr: [22,21,20,  6, 5, 4, 246,245,244, 230,229,228],
        midArr: [25,24,23,  9, 8, 7, 249,248,247, 233,232,231],
        rngArr: [28,27,26, 12,11,10, 252,251,250, 236,235,234],
        litArr: [31,30,29, 15,14,13, 255,254,253, 239,238,237],
        palmArr: [
            [207,206,205,204,203,202,201,200,199,198,197,196],
            [191,190,189,188,187,186,185,184,183,182,181,180,179,178,177],
            [175,174,173,172,171,170,169,168,167,166,165,164,163,162,161],
            [159,158,157,156,155,154,153,152,151,150,149,148,147,146,145],
            [143,142,141,140,139,138,137,136,135,134,133,132,131,130,129],
        ],
        // Flexion sensor: 1-based index into pressure array
        flex: { thumb: 210, index: 213, middle: 216, ring: 219, little: 222 },
    },
    // Right Hand — JQGY-YL-31
    right: {
        thmArr: [240,239,238, 256,255,254,  16, 15, 14,  32, 31, 30],
        indArr: [237,236,235, 253,252,251,  13, 12, 11,  29, 28, 27],
        midArr: [234,233,232, 250,249,248,  10,  9,  8,  26, 25, 24],
        rngArr: [231,230,229, 247,246,245,   7,  6,  5,  23, 22, 21],
        litArr: [228,227,226, 244,243,242,   4,  3,  2,  20, 19, 18],
        palmArr: [
            [ 61, 60, 59, 58, 57, 56, 55, 54, 53, 52, 51, 50],
            [ 80, 79, 78, 77, 76, 75, 74, 73, 72, 71, 70, 69, 68, 67, 66],
            [ 96, 95, 94, 93, 92, 91, 90, 89, 88, 87, 86, 85, 84, 83, 82],
            [112,111,110,109,108,107,106,105,104,103,102,101,100, 99, 98],
            [128,127,126,125,124,123,122,121,120,119,118,117,116,115,114],
        ],
        flex: { thumb: 47, index: 44, middle: 41, ring: 38, little: 35 },
    },
};

// Finger tip positions and angles for RIGHT hand (palm-up view).
// Left hand mirrors these x-coordinates within SVG width=450.
const fingerLayout = {
    right: [
        // [thmArr/indArr/…, tipX, tipY, angleDeg]
        { key: 'thmArr', x:  70, y: 240, a: -40 },
        { key: 'indArr', x: 150, y:  60, a: -10 },
        { key: 'midArr', x: 220, y:  30, a:   0 },
        { key: 'rngArr', x: 290, y:  50, a:  10 },
        { key: 'litArr', x: 370, y: 100, a:  25 },
    ],
    left: [
        { key: 'thmArr', x: 380, y: 240, a:  40 },
        { key: 'indArr', x: 300, y:  60, a:  10 },
        { key: 'midArr', x: 230, y:  30, a:   0 },
        { key: 'rngArr', x: 160, y:  50, a: -10 },
        { key: 'litArr', x:  80, y: 100, a: -25 },
    ],
};

let currentRenderedGlove = null;

function renderGloveShape(gloveKey) {
    if (currentRenderedGlove === gloveKey) return;
    currentRenderedGlove = gloveKey;
    clearSensors();

    const mode   = maps[gloveKey];
    const layout = fingerLayout[gloveKey];
    const mirror = (gloveKey === 'left');

    layout.forEach(({ key, x, y, a }) => mapFinger(mode[key], x, y, a));
    mapPalm(mode.palmArr, mirror);

    // Subtle hand-outline path
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.classList.add('hand-outline');
    if (gloveKey === 'right') {
        path.setAttribute("d", "M120,250 L140,50 L180,45 L190,200 L200,20 L240,20 L250,200 L260,40 L300,50 L300,200 L340,90 L380,110 L350,260 L360,370 L150,370 L110,290 L40,260 L60,200 Z");
    } else {
        path.setAttribute("d", "M330,250 L310,50 L270,45 L260,200 L250,20 L210,20 L200,200 L190,40 L150,50 L150,200 L110,90 L70,110 L100,260 L90,370 L300,370 L340,290 L410,260 L390,200 Z");
    }
    path.setAttribute("stroke", "rgba(255,255,255,0.08)");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("fill", "rgba(0,0,0,0.2)");
    path.setAttribute("stroke-linejoin", "round");
    svgSensors.parentElement.insertBefore(path, svgSensors);

    canvasTitle.innerText = (gloveKey === 'left') ? 'LEFT HAND TOPOLOGY' : 'RIGHT HAND TOPOLOGY';
}

// =============================
// GLOVE SELECTION STATE
// =============================
let activeGlove = 'left';   // which glove the UI is currently displaying
let lastData = null;         // latest full {left:…, right:…} from WebSocket

function selectGlove(key) {
    activeGlove = key;

    document.getElementById('tab-left').classList.toggle('active',  key === 'left');
    document.getElementById('tab-right').classList.toggle('active', key === 'right');

    // Force re-render of shape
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
        // Update connection dot indicators regardless of active glove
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
    const flexMap   = maps[activeGlove].flex;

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
            sensor.circle.setAttribute("r", 6 + (val / 255) * 6);
            sensor.circle.setAttribute("stroke", "rgba(0,0,0,0)");
        } else {
            sensor.circle.setAttribute("r", 6);
            sensor.circle.setAttribute("stroke", "rgba(255,255,255,0.1)");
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

// Initial render while waiting for first WebSocket data
renderGloveShape('left');
