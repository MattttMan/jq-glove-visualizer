// UI Elements
const dot = document.getElementById('connection-dot');
const statusText = document.getElementById('connection-text');
const elHandType = document.getElementById('hand-type');
const elTotalForce = document.getElementById('total-force');

const imuW = document.getElementById('imu-w');
const imuX = document.getElementById('imu-x');
const imuY = document.getElementById('imu-y');
const imuZ = document.getElementById('imu-z');

const bars = {
    thumb: document.getElementById('bar-thumb'),
    index: document.getElementById('bar-index'),
    middle: document.getElementById('bar-middle'), 
    ring: document.getElementById('bar-ring'),
    little: document.getElementById('bar-little'),
};
const vals = {
    thumb: document.getElementById('val-thumb'),
    index: document.getElementById('val-index'),
    middle: document.getElementById('val-middle'),
    ring: document.getElementById('val-ring'),
    little: document.getElementById('val-little'),
};

function valueToColor(val) {
    if (val <= 0) return 'rgba(17, 34, 51, 0.4)'; // resting state (dark blue-grey)
    
    // Gradient: #112233 -> #00d2ff(cy) -> #00ff88(gr) -> #ffea00(yl) -> #ff2a5f(rd)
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

// Right hand sensor indices from PDF
const idxThumb = [240,239,238,256,255,254,16,15,14,32,31,30].map(v=>v-1); 
const idxIndex = [237,236,235,253,252,251,13,12,11,29,28,27].map(v=>v-1);
const idxMiddle = [234,233,232,250,249,248,10,9,8,26,25,24].map(v=>v-1);
const idxRing = [231,230,229,247,246,245,7,6,5,23,22,21].map(v=>v-1);
const idxLittle = [228,227,226,244,243,242,4,3,2,20,19,18].map(v=>v-1);

// Generating Palm indices (remaining block)
const mappedIndices = new Set([...idxThumb, ...idxIndex, ...idxMiddle, ...idxRing, ...idxLittle]);
const idxPalm = [];
for(let i=0; i<256; i++) {
    // Arbitrary selection of roughly 100 unused indices to represent palm for demo
    if(!mappedIndices.has(i) && (i % 2 === 0) && idxPalm.length < 90) {
        idxPalm.push(i);
    }
}

const handContainer = document.getElementById('hand-ui');
const sensorNodes = new Array(256).fill(null);

function lerp2D(p1, p2, t) {
    return { x: p1.x + (p2.x - p1.x)*t, y: p1.y + (p2.y - p1.y)*t };
}

function drawFinger(indices, basePoint, tipPoint) {
    indices.forEach((sensorIndex, i) => {
        const t = i / (indices.length - 1);
        const pos = lerp2D(basePoint, tipPoint, t);
        
        const div = document.createElement('div');
        div.className = 'sensor-node';
        div.style.left = pos.x + 'px';
        div.style.top = pos.y + 'px';
        handContainer.appendChild(div);
        sensorNodes[sensorIndex] = div;
    });
}

// Map centers of the CSS finger divs defined in index.html
drawFinger(idxThumb, {x: 170, y: 350}, {x: 100, y: 280});
drawFinger(idxIndex, {x: 200, y: 250}, {x: 190, y: 120});
drawFinger(idxMiddle, {x: 250, y: 250}, {x: 250, y: 100});
drawFinger(idxRing, {x: 300, y: 250}, {x: 310, y: 120});
drawFinger(idxLittle, {x: 340, y: 260}, {x: 360, y: 160});

// Draw Palm cleanly within the rounded rect (160x180 at 170, 260) -> Center: 250, 350
// We place them in a neat neat hexagonal or grid array instead of random to make it look extremely clean
let count = 0;
for(let row=0; row<10; row++) {
    for(let col=0; col<9; col++) {
        if (count >= idxPalm.length) break;
        // Check if inside ellipse for neatness
        const dx = (col - 4)*15;
        const dy = (row - 4.5)*15;
        if ((dx*dx)/(70*70) + (dy*dy)/(80*80) <= 1.0) {
            const div = document.createElement('div');
            div.className = 'sensor-node';
            div.style.left = (250 + dx) + 'px';
            div.style.top = (350 + dy) + 'px';
            handContainer.appendChild(div);
            sensorNodes[idxPalm[count]] = div;
            count++;
        }
    }
}

// WebSocket logic
const wsParams = new URL(window.location.href);
const wsUrl = `ws://${wsParams.hostname}:${wsParams.port || 8000}/ws`;

let ws;
function connect() {
    ws = new WebSocket(wsUrl);
    ws.onopen = () => {
        dot.className = 'dot connected';
        statusText.innerText = "LINK ESTABLISHED";
        statusText.style.color = "var(--success)";
    };
    ws.onclose = () => {
        dot.className = 'dot disconnected';
        statusText.innerText = "LINK DISCONNECTED";
        statusText.style.color = "var(--danger)";
        setTimeout(connect, 2000);
    };
    ws.onmessage = (e) => {
        const data = JSON.parse(e.data);
        updateUI(data);
    };
}
connect();

function getAvg(arr, idxList) {
    if(!arr || arr.length < 256) return 0;
    let sum = 0;
    for(let i of idxList) sum += arr[i];
    return sum / idxList.length;
}

function updateUI(data) {
    if (!data.connected) {
        statusText.innerText = "GLOVE OFFLINE";
        statusText.style.color = "var(--text-muted)";
        return;
    }
    statusText.innerText = "DATA STREAMING";
    statusText.style.color = "var(--success)";

    elHandType.innerText = data.hand === 1 ? "LEFT" : (data.hand === 2 ? "RIGHT" : "UNKNOWN");

    let totalF = 0;
    for(let i=0; i<256; i++) {
        const val = data.pressures[i] || 0;
        totalF += val;
        
        const node = sensorNodes[i];
        if (node) {
            node.style.backgroundColor = valueToColor(val);
            if (val > 20) {
                const s = 1 + (val/255)*1.2;
                node.style.transform = `translate(-50%, -50%) scale(${s})`;
                node.style.boxShadow = `0 0 ${8*s}px ${valueToColor(val)}`;
                node.style.border = 'none';
            } else {
                node.style.transform = `translate(-50%, -50%) scale(1)`;
                node.style.boxShadow = `none`;
                node.style.border = '1px solid rgba(255,255,255,0.1)';
            }
        }
    }
    elTotalForce.innerText = (totalF * 0.01).toFixed(1) + " N";

    // Flexion specific updates using mapped array lists derived from PDF pg 13
    let thumbF = getAvg(data.pressures, [5, 114]);
    let indexF = getAvg(data.pressures, [8, 24]);
    let middleF = getAvg(data.pressures, [11, 27]);
    let ringF = getAvg(data.pressures, [14, 30]);
    let littleF = getAvg(data.pressures, [232]);

    const setBar = (key, val) => {
        let pct = Math.min(100, Math.max(0, (val / 100) * 100)); // Flexion threshold mapping
        bars[key].style.width = pct + "%";
        vals[key].innerText = Math.round(pct) + "%";
    };

    setBar('thumb', thumbF);
    setBar('index', indexF);
    setBar('middle', middleF);
    setBar('ring', ringF);
    setBar('little', littleF);

    // IMU Quaternions Explicit Readout
    if(data.quaternion && data.quaternion.length === 4) {
        const [w, x, y, z] = data.quaternion;
        imuW.innerText = w.toFixed(3);
        imuX.innerText = x.toFixed(3);
        imuY.innerText = y.toFixed(3);
        imuZ.innerText = z.toFixed(3);
    }
}
