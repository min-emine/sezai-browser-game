const socket = io.connect(location.protocol + '//' + document.domain + ':' + location.port);

const video = document.getElementById('webcam-l4');
const processedCanvas = document.getElementById('level4-processed');
const processedCtx = processedCanvas.getContext('2d');
const cameraStatus = document.getElementById('level4-camera-status');
const statusText = document.getElementById('level4-status');
const resetButton = document.getElementById('level4-reset-btn');
const finishButton = document.getElementById('level4-next-btn');

const gameCanvas = document.getElementById('level4-game');
const ctx = gameCanvas.getContext('2d');

const WEBCAM_WIDTH = 320;
const WEBCAM_HEIGHT = 240;
const FPS = 24;

const hero = {
    width: 75,
    height: 95,
    x: 80,
    y: 280,
    vx: 0,
    vy: 0,
    speed: 2.6,
    jumpForce: 8.5,
    onGround: false,
    onHand: false,
};

const gravity = 0.42;
const damping = 0.82;
let levelCompleted = false;

const platforms = [
    { x: 40, y: 350, width: 360, height: 22 },
    { x: 380, y: 250, width: 220, height: 22 },
];

const flag = { x: 540, y: 190, width: 28, height: 80 };

const handPlatform = {
    visible: false,
    x: 260,
    y: 260,
    width: 120,
    height: 18,
    targetX: 260,
    targetY: 260,
};

const keys = {
    w: false,
    a: false,
    s: false,
    d: false,
};

let analysisInterval;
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
            cameraStatus.textContent = 'Kamera aktif. Elini kadrajda tut.';
        };
    } catch (error) {
        console.error('Kamera hatası:', error);
        cameraStatus.textContent = 'Kamera erişimi reddedildi veya bulunamadı.';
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

socket.on('hand_position', (payload) => {
    if (!payload || !payload.visible) {
        handPlatform.visible = false;
        return;
    }

    handPlatform.visible = true;
    const span = payload.size || 0.15;
    handPlatform.width = clamp(80 + span * 280, 90, 200);
    const mappedX = (1 - payload.x) * gameCanvas.width;
    const mappedY = payload.y * gameCanvas.height;

    handPlatform.targetX = clamp(mappedX - handPlatform.width / 2, 20, gameCanvas.width - 20 - handPlatform.width);
    handPlatform.targetY = clamp(mappedY - 15, 40, gameCanvas.height - 40);
});

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function updateHandPlatform() {
    if (!handPlatform.visible) {
        return;
    }
    handPlatform.x += (handPlatform.targetX - handPlatform.x) * 0.25;
    handPlatform.y += (handPlatform.targetY - handPlatform.y) * 0.25;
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
    if (hero.y + hero.height > gameCanvas.height) {
        hero.y = gameCanvas.height - hero.height;
        hero.vy = 0;
        hero.onGround = true;
        hero.onHand = false;
    }
}

function resolvePlatformCollision(platform) {
    if (
        hero.x < platform.x + platform.width &&
        hero.x + hero.width > platform.x &&
        hero.y + hero.height > platform.y &&
        hero.y + hero.height < platform.y + platform.height + Math.abs(hero.vy) + 4 &&
        hero.vy >= 0
    ) {
        hero.y = platform.y - hero.height;
        hero.vy = 0;
        hero.onGround = true;
        hero.onHand = false;
    }
}

function resolveHandCollision() {
    if (!handPlatform.visible) {
        return;
    }

    const platform = {
        x: handPlatform.x,
        y: handPlatform.y,
        width: handPlatform.width,
        height: handPlatform.height,
    };

    if (
        hero.x < platform.x + platform.width &&
        hero.x + hero.width > platform.x &&
        hero.y + hero.height > platform.y - 5 &&
        hero.y + hero.height < platform.y + platform.height + 8 &&
        hero.vy >= 0
    ) {
        hero.y = platform.y - hero.height;
        hero.vy = 0;
        hero.onGround = false;
        hero.onHand = true;
    } else if (hero.onHand) {
        hero.onHand = false;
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
        hero.vx = 0;
        hero.vy = 0;
        hero.onHand = false;
        finishButton.disabled = false;
        statusText.textContent = '🎉 Tebrikler! Bayrağa ulaştın.';
        triggerConfetti();
    }
}

function drawGame() {
    ctx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);

    platforms.forEach((platform) => {
        ctx.fillStyle = '#4e342e';
        ctx.fillRect(platform.x, platform.y, platform.width, platform.height);
        ctx.fillStyle = '#795548';
        ctx.fillRect(platform.x, platform.y - 6, platform.width, 6);
    });

    if (handPlatform.visible) {
        ctx.fillStyle = 'rgba(0, 255, 200, 0.8)';
        ctx.fillRect(handPlatform.x, handPlatform.y, handPlatform.width, handPlatform.height);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fillRect(handPlatform.x + 4, handPlatform.y + 4, handPlatform.width - 8, handPlatform.height / 3);
    }

    ctx.fillStyle = '#37474f';
    ctx.fillRect(flag.x, flag.y, 6, flag.height);
    ctx.fillStyle = '#ffea00';
    ctx.beginPath();
    ctx.moveTo(flag.x + 6, flag.y);
    ctx.lineTo(flag.x + 6 + 24, flag.y + 12);
    ctx.lineTo(flag.x + 6, flag.y + 24);
    ctx.closePath();
    ctx.fill();

    if (heroSpriteReady && heroSprite) {
        ctx.drawImage(heroSprite, hero.x, hero.y, hero.width, hero.height);
    } else {
        ctx.fillStyle = '#ff7043';
        ctx.fillRect(hero.x, hero.y, hero.width, hero.height);
        ctx.fillStyle = '#ffe0b2';
        ctx.fillRect(hero.x + 6, hero.y + 6, hero.width - 12, hero.height - 20);
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(hero.x + 10, hero.y + hero.height - 12, hero.width - 20, 8);
    }

    drawConfetti();
}

function resetLevel() {
    hero.x = 80;
    hero.y = 280;
    hero.vx = 0;
    hero.vy = 0;
    hero.onGround = false;
    hero.onHand = false;
    levelCompleted = false;
    confettiActive = false;
    confettiPieces = [];
    finishButton.disabled = true;
    statusText.textContent = 'Platforma ulaşmak için karakteri kontrol et.';
}

function gameLoop() {
    if (!levelCompleted) {
        handleInput();
        applyPhysics();
        hero.onGround = false;
        platforms.forEach(resolvePlatformCollision);
        updateHandPlatform();
        resolveHandCollision();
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
    window.location.href = '/level4';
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
        console.warn('Level 3 hero sprite could not be loaded, using default rectangle.');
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
