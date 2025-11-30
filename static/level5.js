const socket = io.connect(location.protocol + '//' + document.domain + ':' + location.port);

const video = document.getElementById('webcam-l5');
const processedCanvas = document.getElementById('level5-processed');
const processedCtx = processedCanvas.getContext('2d');
const cameraStatus = document.getElementById('level5-camera-status');
const statusText = document.getElementById('level5-status');
const blinkInfo = document.getElementById('level5-blink-info');
const resetButton = document.getElementById('level5-reset-btn');
const finishButton = document.getElementById('level5-next-btn');

const gameCanvas = document.getElementById('level5-game');
const ctx = gameCanvas.getContext('2d');

const WEBCAM_WIDTH = 320;
const WEBCAM_HEIGHT = 240;
const FPS = 24;

const hero = {
    width: 44,
    height: 60,
    x: 50,
    y: 280,
    vx: 0,
    vy: 0,
    speed: 2.8,
    jumpForce: 9.2,
    onGround: false,
    lastBlinkTime: 0,
};

const gravity = 0.5;
const damping = 0.82;
const ground = { y: 360, height: 40 };
const gaps = [
    { start: 210, end: 310 },
    { start: 410, end: 520 },
];
const flag = { x: 600, y: 210, width: 30, height: 90 };

const keys = { a: false, d: false };
let levelCompleted = false;
let analysisInterval;
let blinkStatusTimeout;
let heroSprite = null;
let heroSpriteReady = false;
const HERO_SPRITE_PATH = '/static/assets/hero.png';
const CONFETTI_COLORS = ['#f97316', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];
let confettiPieces = [];
let confettiActive = false;

async function setupWebcam() {
    cameraStatus.textContent = 'Kamera erişimi bekleniyor...';
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: WEBCAM_WIDTH, height: WEBCAM_HEIGHT }
        });
        video.srcObject = stream;
        video.onloadedmetadata = () => {
            video.play();
            startSendingFrames();
            cameraStatus.textContent = 'Kamera aktif, göz kırpma algılanacak.';
            blinkInfo.textContent = 'Göz kırpınca kahraman zıplayacak.';
        };
    } catch (error) {
        console.error('Kamera hatası:', error);
        cameraStatus.textContent = 'Kamera erişimi reddedildi veya bulunamadı.';
        blinkInfo.textContent = 'Kamera olmadan bu level oynanamaz.';
    }
}

function startSendingFrames() {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = WEBCAM_WIDTH;
    tempCanvas.height = WEBCAM_HEIGHT;
    const tempCtx = tempCanvas.getContext('2d');

    analysisInterval = setInterval(() => {
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
            tempCtx.drawImage(video, 0, 0, WEBCAM_WIDTH, WEBCAM_HEIGHT);
            const frameData = tempCanvas.toDataURL('image/jpeg', 0.45);
            socket.emit('video_frame', frameData);
        }
    }, 1000 / FPS);
}

window.addEventListener('beforeunload', () => {
    if (analysisInterval) {
        clearInterval(analysisInterval);
    }
});

socket.on('processed_frame', (data) => {
    const img = new Image();
    img.onload = () => {
        processedCtx.save();
        processedCtx.clearRect(0, 0, WEBCAM_WIDTH, WEBCAM_HEIGHT);
        processedCtx.translate(WEBCAM_WIDTH, 0);
        processedCtx.scale(-1, 1);
        processedCtx.drawImage(img, 0, 0, WEBCAM_WIDTH, WEBCAM_HEIGHT);
        processedCtx.restore();
    };
    img.src = data;
});

socket.on('blink_event', () => {
    handleBlinkJump();
});

function handleBlinkJump() {
    if (levelCompleted) {
        return;
    }
    const now = performance.now();
    if (now - hero.lastBlinkTime < 250) {
        return;
    }
    hero.lastBlinkTime = now;
    blinkInfo.textContent = 'Göz kırpma algılandı! Zıplıyorsun...';
    clearTimeout(blinkStatusTimeout);
    blinkStatusTimeout = setTimeout(() => {
        blinkInfo.textContent = 'Hazır olduğunda tekrar göz kırp.';
    }, 1200);

    if (hero.onGround) {
        hero.vy = -hero.jumpForce;
        hero.onGround = false;
    }
}

function handleInput() {
    hero.vx = 0;
    if (keys.a) hero.vx -= hero.speed;
    if (keys.d) hero.vx += hero.speed;
}

function applyPhysics() {
    hero.vy += gravity;
    hero.x += hero.vx;
    hero.y += hero.vy;
    hero.vx *= damping;

    if (hero.x < 0) hero.x = 0;
    if (hero.x + hero.width > gameCanvas.width) hero.x = gameCanvas.width - hero.width;

    if (hero.y > gameCanvas.height + 40) {
        failLevel();
    }
}

function isOverGap() {
    const center = hero.x + hero.width / 2;
    return gaps.some(gap => center > gap.start && center < gap.end);
}

function resolveGround() {
    const heroBottom = hero.y + hero.height;
    if (heroBottom >= ground.y) {
        if (isOverGap()) {
            hero.onGround = false;
            return;
        }
        hero.y = ground.y - hero.height;
        hero.vy = 0;
        hero.onGround = true;
    } else {
        hero.onGround = false;
    }
}

function checkFlagCollision() {
    if (
        hero.x < flag.x + flag.width &&
        hero.x + hero.width > flag.x &&
        hero.y < flag.y + flag.height &&
        hero.y + hero.height > flag.y
    ) {
        levelCompleted = true;
        finishButton.disabled = false;
        statusText.textContent = '🎉 Tebrikler! Bayrağa ulaştın. Yeni level yakında!';
        triggerConfetti();
    }
}

function failLevel() {
    statusText.textContent = 'Düştün! En baştan dene ve doğru zamanda zıpla.';
    resetLevel();
}

function drawGround() {
    ctx.fillStyle = '#3d5a3d';
    ctx.fillRect(0, ground.y, gameCanvas.width, ground.height);
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(0, ground.y - 12, gameCanvas.width, 12);

    ctx.fillStyle = '#bae6fd';
    gaps.forEach((gap) => {
        ctx.fillRect(gap.start, ground.y - 2, gap.end - gap.start, ground.height + 20);
    });
}

function drawFlag() {
    ctx.fillStyle = '#37474f';
    ctx.fillRect(flag.x, flag.y, 6, flag.height);
    ctx.fillStyle = '#ffeb3b';
    ctx.beginPath();
    ctx.moveTo(flag.x + 6, flag.y + 4);
    ctx.lineTo(flag.x + 6 + 28, flag.y + 16);
    ctx.lineTo(flag.x + 6, flag.y + 28);
    ctx.closePath();
    ctx.fill();
}

function drawHero() {
    if (heroSpriteReady && heroSprite) {
        ctx.drawImage(heroSprite, hero.x, hero.y, hero.width, hero.height);
        return;
    }

    ctx.fillStyle = '#ff7043';
    ctx.fillRect(hero.x, hero.y, hero.width, hero.height);
    ctx.fillStyle = '#ffe0b2';
    ctx.fillRect(hero.x + 6, hero.y + 6, hero.width - 12, hero.height - 22);
}

function drawGame() {
    ctx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);
    drawGround();
    drawFlag();
    drawHero();
    drawConfetti();

    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    gaps.forEach((gap) => {
        ctx.fillRect(gap.start, ground.y + ground.height - 6, gap.end - gap.start, 6);
    });
}

function resetLevel() {
    hero.x = 50;
    hero.y = 280;
    hero.vx = 0;
    hero.vy = 0;
    hero.onGround = false;
    levelCompleted = false;
    confettiActive = false;
    confettiPieces = [];
    finishButton.disabled = true;
    statusText.textContent = 'Göz kırpınca kahraman zıplayacak. Boşlukları geç!';
}

function gameLoop() {
    if (!levelCompleted) {
        handleInput();
        applyPhysics();
        resolveGround();
        checkFlagCollision();
    }
    updateConfetti();
    drawGame();
    requestAnimationFrame(gameLoop);
}

window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (keys.hasOwnProperty(key)) {
        keys[key] = true;
    }
    if (key === ' ') {
        handleBlinkJump();
    }
});

window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (keys.hasOwnProperty(key)) {
        keys[key] = false;
    }
});

resetButton.addEventListener('click', () => {
    resetLevel();
});

finishButton.addEventListener('click', () => {
    if (!levelCompleted) {
        return;
    }
    window.location.href = '/';
});

function loadHeroSprite() {
    const img = new Image();
    img.onload = () => {
        heroSprite = img;
        heroSpriteReady = true;
    };
    img.onerror = () => {
        heroSprite = null;
        heroSpriteReady = false;
        console.warn('Level 5 hero sprite could not be loaded, using default rectangle.');
    };
    img.src = HERO_SPRITE_PATH;
}

function triggerConfetti() {
    confettiActive = true;
    confettiPieces = Array.from({ length: 140 }, () => ({
        x: Math.random() * gameCanvas.width,
        y: -20 - Math.random() * 80,
        size: 4 + Math.random() * 6,
        speedY: 2 + Math.random() * 3,
        drift: -1.5 + Math.random() * 3,
        rotation: Math.random() * Math.PI,
        rotationSpeed: -0.1 + Math.random() * 0.2,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        opacity: 0.7 + Math.random() * 0.3,
    }));
}

function updateConfetti() {
    if (!confettiActive) {
        return;
    }

    confettiPieces.forEach((piece) => {
        piece.y += piece.speedY;
        piece.x += piece.drift;
        piece.rotation += piece.rotationSpeed;
        piece.opacity -= 0.0025;
    });

    confettiPieces = confettiPieces.filter((piece) => piece.y < gameCanvas.height + 40 && piece.opacity > 0);

    if (confettiPieces.length === 0) {
        confettiActive = false;
    }
}

function drawConfetti() {
    if (!confettiActive) {
        return;
    }

    confettiPieces.forEach((piece) => {
        ctx.save();
        ctx.translate(piece.x, piece.y);
        ctx.rotate(piece.rotation);
        ctx.globalAlpha = Math.max(piece.opacity, 0);
        ctx.fillStyle = piece.color;
        ctx.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * 0.6);
        ctx.restore();
    });
    ctx.globalAlpha = 1;
}

setupWebcam();
resetLevel();
loadHeroSprite();
gameLoop();
