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

// Raw Data Grid Init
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

let activeSensors = [];

function clearSensors() {
    svgSensors.innerHTML = '';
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

function mapFinger(idxArr, topX, topY, angDeg) {
    const spacingX = 14;
    const spacingY = 16;
    const rad = angDeg * Math.PI / 180;
    
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
            const index = idxArr[r * 3 + c] - 1;
            const lx = (c - 1) * spacingX;
            const ly = r * spacingY;
            const gx = topX + lx * Math.cos(rad) - ly * Math.sin(rad);
            const gy = topY + lx * Math.sin(rad) + ly * Math.cos(rad);
            createSensor(index, gx, gy);
        }
    }
}

function mapPalm(palmRowsArr) {
    const palmBaseY = 260;
    const palmSpacingY = 22;
    palmRowsArr.forEach((row, rIdx) => {
        let startX = 130;
        let endX = 350;
        if (rIdx === 0) { startX = 140; endX = 320; }
        else if (rIdx === 4) { startX = 160; endX = 330; }
        
        const count = row.length;
        const spacingX = (endX - startX) / (count - 1);
        
        row.forEach((index, cIdx) => {
            const gx = startX + cIdx * spacingX;
            const gy = palmBaseY + rIdx * palmSpacingY;
            createSensor(index - 1, gx, gy);
        });
    });
}

// =============================
// HARDWARE MAPPINGS
// =============================
const maps = {
    // Left Hand Hardware Array Map (Matches 0x01 stream signature)
    left: {
        thm: [31,30,29, 15,14,13, 255,254,253, 239,238,237].reverse(), // Spec maps this array backwards structurally compared to right. Wait, the spec says "Little Finger Pressure [31,30...]". 
        // Wait! Look at lines 489-493 of my log.
        // Left Hand thumb is [19,18,17, 3,2,1, 243,242,241, 227,226,225]
        thmArr: [19,18,17, 3,2,1, 243,242,241, 227,226,225],
        indArr: [22,21,20, 6,5,4, 246,245,244, 230,229,228],
        midArr: [25,24,23, 9,8,7, 249,248,247, 233,232,231],
        rngArr: [28,27,26, 12,11,10, 252,251,250, 236,235,234],
        litArr: [31,30,29, 15,14,13, 255,254,253, 239,238,237],
        palmArr: [
            [207,206,205,204,203,202,201,200,199,198,197,196],
            [191,190,189,188,187,186,185,184,183,182,181,180,179,178,177],
            [175,174,173,172,171,170,169,168,167,166,165,164,163,162,161],
            [159,158,157,156,155,154,153,152,151,150,149,148,147,146,145],
            [143,142,141,140,139,138,137,136,135,134,133,132,131,130,129]
        ],
        flex: { thumb: 210, index: 213, middle: 216, ring: 219, little: 222 }
    },
    // Right Hand Hardware Array Map (Matches 0x02 stream signature)
    right: {
        thmArr: [240,239,238, 256,255,254, 16,15,14, 32,31,30],
        indArr: [237,236,235, 253,252,251, 13,12,11, 29,28,27],
        midArr: [234,233,232, 250,249,248, 10,9,8,   26,25,24],
        rngArr: [231,230,229, 247,246,245, 7,6,5,    23,22,21],
        litArr: [228,227,226, 244,243,242, 4,3,2,    20,19,18],
        palmArr: [
            [61,60,59,58,57,56,55,54,53,52,51,50],
            [80,79,78,77,76,75,74,73,72,71,70,69,68,67,66],
            [96,95,94,93,92,91,90,89,88,87,86,85,84,83,82],
            [112,111,110,109,108,107,106,105,104,103,102,101,100,99,98],
            [128,127,126,125,124,123,122,121,120,119,118,117,116,115,114]
        ],
        flex: { thumb: 47, index: 44, middle: 41, ring: 38, little: 35 }
    }
};

let currentHandId = null; 
let activeFlex = maps.right.flex;

function switchMapping(handTypeIdentifier) {
    if (handTypeIdentifier === currentHandId) return;
    currentHandId = handTypeIdentifier;
    clearSensors();

    const mode = (handTypeIdentifier === 1) ? maps.left : maps.right;
    activeFlex = mode.flex;
    
    // We render the visual as a Right Hand spread regardless, allowing the physical 
    // Left Hand firmware to map to its proper visual positions.
    mapFinger(mode.thmArr, 70, 240, -40);
    mapFinger(mode.indArr, 150, 60, -10);
    mapFinger(mode.midArr, 220, 30, 0);
    mapFinger(mode.rngArr, 290, 50, 10);
    mapFinger(mode.litArr, 370, 100, 25);
    mapPalm(mode.palmArr);
    
    // Ensure the background SVG path wrapper sits behind these new sensors
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M120,250 L140,50 L180,45 L190,200 L200,20 L240,20 L250,200 L260,40 L300,50 L300,200 L340,90 L380,110 L350,260 L360,370 L150,370 L110,290 L40,260 L60,200 Z");
    path.setAttribute("stroke", "rgba(255,255,255,0.08)");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("fill", "rgba(0,0,0,0.2)");
    path.setAttribute("stroke-linejoin", "round");
    svgSensors.parentElement.insertBefore(path, svgSensors);
}

// Fallback to right hand map on load
switchMapping(2);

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

    // Switch logical mappings dynamically if firmware signature changes
    switchMapping(data.hand);
    
    handType.innerText = data.hand === 1 ? "HAND TYPE: LH FIRMWARE" : (data.hand === 2 ? "HAND TYPE: RH FIRMWARE" : "UNKNOWN");

    let totalF = 0;
    for (let i = 0; i < 256; i++) {
        const val = data.pressures[i] || 0;
        totalF += val;
        
        // Update raw grid explicitly
        const rawCell = rawCells[i];
        rawCell.innerText = `[${i + 1}] ${val}`;
        if (val > 10) {
            rawCell.classList.add('active');
            rawCell.style.color = valueToColor(val);
        } else {
            rawCell.classList.remove('active');
            rawCell.style.color = "#888";
        }
    }
    
    // Update graphic nodes mapped previously
    activeSensors.forEach(sensor => {
        const val = data.pressures[sensor.index] || 0;
        sensor.circle.setAttribute("fill", valueToColor(val));
        if (val > 10) {
            const s = 6 + (val / 255) * 6;
            sensor.circle.setAttribute("r", s);
            sensor.circle.setAttribute("stroke", "rgba(0,0,0,0)");
        } else {
            sensor.circle.setAttribute("r", 6);
            sensor.circle.setAttribute("stroke", "rgba(255,255,255,0.1)");
        }
    });
    
    totalForce.innerText = (totalF * 0.01).toFixed(1) + " N";

    // Update dynamically routed flexion indices
    let thumbF  = data.pressures[activeFlex.thumb - 1] || 0;
    let indexF  = data.pressures[activeFlex.index - 1] || 0;
    let middleF = data.pressures[activeFlex.middle - 1] || 0;
    let ringF   = data.pressures[activeFlex.ring - 1] || 0;
    let littleF = data.pressures[activeFlex.little - 1] || 0;

    const setFlex = (key, val) => {
        let pct = Math.min(100, Math.max(0, (val / 150) * 100)); 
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
