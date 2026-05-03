// ── Typewriter ──
const tagline = document.getElementById('tagline');
const msg = 'Authenticate media instantly with advanced neural networks.';
let ti = 0;
function type() {
    if (ti <= msg.length) {
        tagline.innerHTML = msg.slice(0, ti) + '<span class="cursor"></span>';
        ti++;
        setTimeout(type, 35);
    }
}
setTimeout(type, 600);

// ── Elements ──
const uploadZone = document.getElementById('uploadZone');
const fileInput = document.getElementById('fileInput');
const uploadEmpty = document.getElementById('uploadEmpty');
const filePreview = document.getElementById('filePreview');
const thumbImg = document.getElementById('thumbImg');
const thumbPlaceholder = document.getElementById('thumbPlaceholder');
const thumbPanel = document.getElementById('thumbPanel');
const typeBadge = document.getElementById('typeBadge');
const filenameText = document.getElementById('filenameText');
const fileSize = document.getElementById('fileSize');
const fileType = document.getElementById('fileType');
const removeBtn = document.getElementById('removeBtn');
const analyzeBtn = document.getElementById('analyzeBtn');
const btnLabel = document.getElementById('btnLabel');
const spinner = document.getElementById('spinner');
const hud = document.getElementById('hud');
const logs = [1, 2, 3, 4].map(i => document.getElementById('l' + i));
const resultCard = document.getElementById('resultCard');
const verdictBlock = document.getElementById('verdictBlock');
const verdictIcon = document.getElementById('verdictIcon');
const verdictName = document.getElementById('verdictName');
const verdictSub = document.getElementById('verdictSub');
const confBlock = document.getElementById('confBlock');
const confNum = document.getElementById('confNum');
const confBar = document.getElementById('confBar');
const canvas = document.getElementById('thumbCanvas');
const tryAgain = document.getElementById('tryAgain');

let currentFile = null;
let logTimer = null;

function fmtSize(b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
}

// ── Thumbnail generation ──
function generateThumbnail(file, cb) {
    const ext = file.name.split('.').pop().toUpperCase();
    typeBadge.textContent = ext;

    if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = e => cb(e.target.result);
        reader.readAsDataURL(file);
    } else if (file.type.startsWith('video/')) {
        const url = URL.createObjectURL(file);
        const video = document.createElement('video');
        video.src = url;
        video.muted = true;
        video.currentTime = 0.5;
        video.addEventListener('seeked', () => {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            canvas.getContext('2d').drawImage(video, 0, 0);
            cb(canvas.toDataURL('image/jpeg', 0.8));
            URL.revokeObjectURL(url);
        }, { once: true });
        video.load();
    } else {
        cb(null);
    }
}

// ── File handling ──
function handleFile(file) {
    currentFile = file;
    filenameText.textContent = file.name;
    fileSize.textContent = fmtSize(file.size);
    fileType.textContent = file.type || 'unknown';

    uploadEmpty.classList.add('hidden');
    filePreview.classList.add('visible');
    uploadZone.classList.add('has-file');

    thumbImg.classList.remove('visible');
    thumbPlaceholder.classList.remove('hidden');

    generateThumbnail(file, (src) => {
        if (src) {
            thumbImg.src = src;
            thumbImg.classList.add('visible');
            thumbPlaceholder.classList.add('hidden');
        }
    });

    analyzeBtn.disabled = false;
    resultCard.style.display = 'none';
}

// ── Drag & Drop ──
uploadZone.addEventListener('click', e => {
    if (!e.target.closest('.remove-btn')) fileInput.click();
});
uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', e => {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', () => { if (fileInput.files.length) handleFile(fileInput.files[0]); });

// ── Remove ──
removeBtn.addEventListener('click', e => {
    e.stopPropagation();
    currentFile = null;
    fileInput.value = '';
    filePreview.classList.remove('visible');
    uploadEmpty.classList.remove('hidden');
    uploadZone.classList.remove('has-file');
    thumbImg.classList.remove('visible');
    thumbImg.src = '';
    analyzeBtn.disabled = true;
    resultCard.style.display = 'none';
});

// ── Try again ──
tryAgain.addEventListener('click', () => {
    removeBtn.click();
});

// ── Analyze ──
analyzeBtn.addEventListener('click', async () => {
    if (!currentFile) return;

    analyzeBtn.disabled = true;
    btnLabel.textContent = 'Analyzing...';
    spinner.classList.add('active');
    resultCard.style.display = 'none';

    // Show HUD
    hud.classList.add('active');
    logs.forEach(l => { l.classList.remove('active', 'done'); });

    let li = 0;
    logTimer = setInterval(() => {
        if (li > 0) logs[li - 1].classList.add('done');
        if (li < logs.length) { logs[li].classList.add('active'); li++; }
    }, 700);

    const formData = new FormData();
    formData.append('file', currentFile);

    try {
        const response = await fetch('http://localhost:8000/predict', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) throw new Error('HTTP ' + response.status);

        const data = await response.json();

        // Complete last logs
        clearInterval(logTimer);
        logs[logs.length - 1].classList.add('done');

        await new Promise(r => setTimeout(r, 400));
        hud.classList.remove('active');
        displayResult(data);

    } catch (err) {
        clearInterval(logTimer);
        hud.classList.remove('active');
        console.error('API Error:', err);
        
        // Show error message instead of fake data
        alert('Error: Could not reach the model API. Make sure the server is running at http://localhost:8000\n\nError: ' + err.message);
    } finally {
        spinner.classList.remove('active');
        btnLabel.textContent = 'Analyze Media';
        analyzeBtn.disabled = false;
    }
});

function displayResult(data) {
    // Extract data from model response
    // Expected format: { prediction: "REAL" or "FAKE", confidence: 0.0-1.0 }
    const pred = data.prediction || 'UNKNOWN';
    const conf = data.confidence !== undefined ? data.confidence : 0;
    const pct = Math.min(Math.round(conf * 100), 99);

    // Reset classes
    verdictBlock.className = 'verdict-block';
    confBlock.className = 'conf-block';
    confBar.className = 'conf-bar';

    if (pred === 'FAKE') {
        verdictBlock.classList.add('fake');
        confBar.classList.add('fake');
        verdictIcon.innerHTML = '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>';
        verdictName.textContent = 'FAKE';
        verdictSub.textContent = 'Deepfake detected';
        confNum.textContent = pct + '%';
        confNum.style.color = 'var(--danger)';
    } else if (pred === 'REAL') {
        verdictBlock.classList.add('real');
        confBar.classList.add('real');
        verdictIcon.innerHTML = '<polyline points="20 6 9 17 4 12"/>';
        verdictName.textContent = 'REAL';
        verdictSub.textContent = 'Authentic media';
        confNum.textContent = pct + '%';
        confNum.style.color = 'var(--success)';
    } else {
        verdictName.textContent = pred;
        verdictSub.textContent = 'Inconclusive';
        confNum.textContent = '—';
    }

    // Show result card
    resultCard.style.display = 'block';

    // Animate bars after brief delay
    setTimeout(() => {
        confBar.style.width = pct + '%';
        
        // Use the actual confidence value for all three breakdown scores
        // This represents different aspects of the authentication
        animateBreakdown(conf, conf, conf);
    }, 120);
}

function animateBreakdown(s1, s2, s3) {
    const fills = ['bf1', 'bf2', 'bf3'];
    const vals = ['bv1', 'bv2', 'bv3'];
    const scores = [s1, s2, s3];
    fills.forEach((id, i) => {
        const el = document.getElementById(id);
        const vEl = document.getElementById(vals[i]);
        el.style.width = Math.round(scores[i] * 100) + '%';
        vEl.textContent = Math.round(scores[i] * 100) + '%';
    });
}

// ── INTERACTIVE UPGRADES ──

// 1. Mouse Glow Effect
const glow = document.createElement('div');
glow.className = 'mouse-glow';
document.body.appendChild(glow);

document.addEventListener('mousemove', (e) => {
    glow.style.opacity = '1';
    glow.style.left = e.clientX + 'px';
    glow.style.top = e.clientY + 'px';
});

document.addEventListener('mouseleave', () => {
    glow.style.opacity = '0';
});

// 2. 3D Card Tilt Effect
const cards = document.querySelectorAll('.card');
cards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const rotateX = ((y - centerY) / centerY) * -4;
        const rotateY = ((x - centerX) / centerX) * 4;

        card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.01, 1.01, 1.01)`;
        card.style.boxShadow = `
            ${(centerX - x) / 10}px ${(centerY - y) / 10}px 30px rgba(0,0,0,0.4),
            0 1px 0 rgba(255, 255, 255, 0.04) inset
        `;
    });

    card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
        card.style.boxShadow = '0 1px 0 rgba(255, 255, 255, 0.04) inset, 0 20px 60px -20px rgba(0, 0, 0, 0.5)';
    });
});

// 3. Add Scanner Line to Thumbnail
const scanLine = document.createElement('div');
scanLine.className = 'scan-line';
thumbPanel.appendChild(scanLine);

// 4. Number Counting Animation Function
function animateValue(obj, start, end, duration) {
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easeOutExpo = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        obj.innerHTML = Math.floor(easeOutExpo * (end - start) + start) + '%';
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

// 5. Override displayResult to animate values properly
const originalDisplayResult = displayResult;
displayResult = function(data) {
    thumbPanel.classList.remove('scanning');
    originalDisplayResult(data);
    
    const conf = data.confidence !== undefined ? data.confidence : 0;
    const pct = Math.min(Math.round(conf * 100), 99);
    animateValue(confNum, 0, pct, 1500); 
};

const originalAnimateBreakdown = animateBreakdown;
animateBreakdown = function(s1, s2, s3) {
    originalAnimateBreakdown(s1, s2, s3);
    const vals = ['bv1', 'bv2', 'bv3'];
    const scores = [
        Math.round(s1 * 100),
        Math.round(s2 * 100),
        Math.round(s3 * 100)
    ];
    
    vals.forEach((id, i) => {
        const vEl = document.getElementById(id);
        animateValue(vEl, 0, scores[i], 1500);
    });
};