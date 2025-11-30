const canvas = document.getElementById('level3-canvas');
const ctx = canvas.getContext('2d');
const wordInput = document.getElementById('target-word');
const startButton = document.getElementById('start-level3');
const clearButton = document.getElementById('clear-level3');
const refreshButton = document.getElementById('refresh-level3');
const predictionList = document.getElementById('prediction-list');
const statusText = document.getElementById('level3-status');
const blocker = document.getElementById('canvas-blocker');
const nextLevelButton = document.getElementById('next-level-btn');
const colorButtons = document.querySelectorAll('.color-btn');
const allowedWords = (window.LEVEL4_ALLOWED_WORDS || []).map((word) =>
    word.toLocaleLowerCase('tr-TR')
);

let isDrawing = false;
let drawingEnabled = false;
let lastX = 0;
let lastY = 0;
let analysisTimeout;
let normalizedTarget = '';
let levelCompleted = false;
let hasInk = false;
let currentColor = '#1f2933';

ctx.lineWidth = 5;
ctx.lineCap = 'round';
ctx.strokeStyle = currentColor;

function initializeColorPalette() {
    if (!colorButtons.length) {
        return;
    }

    let initialSet = false;
    colorButtons.forEach((button) => {
        const color = button.dataset.color;
        if (!color) {
            return;
        }

        if (!initialSet) {
            button.classList.add('active');
            initialSet = true;
        }

        button.addEventListener('click', () => {
            currentColor = color;
            ctx.strokeStyle = currentColor;
            colorButtons.forEach((btn) => {
                btn.classList.toggle('active', btn === button);
            });
        });
    });
}

function normalizeWord(value) {
    if (!value) return '';
    return value.trim().toLocaleLowerCase('tr-TR');
}

function resetPredictions() {
    predictionList.innerHTML = '';
    const placeholder = document.createElement('li');
    placeholder.textContent = 'Henüz çizim yok.';
    predictionList.appendChild(placeholder);
}

function formatScore(score) {
    if (typeof score !== 'number' || Number.isNaN(score)) {
        return '';
    }
    return ` (%${Math.round(score * 100)})`;
}

function scheduleAnalysis(delay = 350) {
    if (!drawingEnabled || levelCompleted || !hasInk) {
        return;
    }
    clearTimeout(analysisTimeout);
    analysisTimeout = setTimeout(analyzeDrawing, delay);
}

async function analyzeDrawing() {
    if (!drawingEnabled || levelCompleted || !hasInk) {
        return;
    }

    try {
        const base64Image = canvas.toDataURL('image/png', 0.85);
        const response = await fetch('/level4/analyze_drawing', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: base64Image })
        });

        if (!response.ok) {
            throw new Error('HTTP ' + response.status);
        }

        const data = await response.json();
        const predictions = Array.isArray(data.predictions) ? data.predictions : [];
        updatePredictions(predictions);
    } catch (error) {
        console.error('Level 4 analizi başarısız:', error);
        statusText.textContent = 'Yapay zeka tahmini alınamadı, çizime devam et.';
    }
}

function updatePredictions(predictions) {
    predictionList.innerHTML = '';

    if (!predictions.length) {
        const empty = document.createElement('li');
        empty.textContent = 'Tahmin üretilemedi.';
        predictionList.appendChild(empty);
        if (!levelCompleted) {
            statusText.textContent = 'Çizime devam et, daha fazla ipucu ver.';
        }
        return;
    }

    predictions.slice(0, 5).forEach((entry, index) => {
        const word = typeof entry.word === 'string' ? entry.word : '';
        const score = typeof entry.score === 'number' ? entry.score : null;
        const item = document.createElement('li');
        if (index === 0) {
            item.innerHTML = `<strong>${word}${formatScore(score)}</strong>`;
        } else {
            item.textContent = `${word}${formatScore(score)}`;
        }
        predictionList.appendChild(item);
    });

    const bestEntry = predictions[0] || {};
    const topGuess = bestEntry.word ? normalizeWord(bestEntry.word) : '';
    if (topGuess && topGuess === normalizedTarget) {
        handleSuccess(bestEntry.word);
    } else if (!levelCompleted) {
        statusText.textContent = bestEntry.word
            ? `Yapay zeka tahminleri güncellendi (en güçlü: "${bestEntry.word}")`
            : 'Yapay zeka tahminleri güncellendi.';
    }
}

function handleSuccess(word) {
    levelCompleted = true;
    isDrawing = false;
    drawingEnabled = false;
    blocker.textContent = 'Tahmin başarılı!';
    blocker.classList.remove('hidden');
    statusText.textContent = `Tebrikler! Yapay zeka "${word}" kelimesini bildi.`;
    nextLevelButton.disabled = false;
    clearButton.disabled = true;
    refreshButton.disabled = true;
}

function startDrawing(event) {
    if (!drawingEnabled || levelCompleted) {
        return;
    }
    isDrawing = true;
    [lastX, lastY] = [event.offsetX, event.offsetY];
}

function stopDrawing() {
    isDrawing = false;
}

function draw(event) {
    if (!isDrawing || !drawingEnabled || levelCompleted) {
        return;
    }

    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(event.offsetX, event.offsetY);
    ctx.strokeStyle = currentColor;
    ctx.stroke();

    [lastX, lastY] = [event.offsetX, event.offsetY];
    hasInk = true;
    scheduleAnalysis(500);
}

canvas.addEventListener('mousedown', startDrawing);
canvas.addEventListener('mouseup', () => {
    stopDrawing();
    scheduleAnalysis(500);
});
canvas.addEventListener('mouseleave', () => {
    stopDrawing();
    scheduleAnalysis(600);
});
canvas.addEventListener('mousemove', draw);

startButton.addEventListener('click', () => {
    const word = normalizeWord(wordInput.value);
    if (!word) {
        statusText.textContent = 'Lütfen önce tahmin edilmesini istediğin kelimeyi yaz.';
        wordInput.focus();
        return;
    }
    if (allowedWords.length && !allowedWords.includes(word)) {
        statusText.textContent = `Bu level için desteklenen kelimeler: ${allowedWords.join(', ')}`;
        wordInput.focus();
        return;
    }

    normalizedTarget = word;
    drawingEnabled = true;
    wordInput.disabled = true;
    startButton.disabled = true;
    blocker.classList.add('hidden');
    statusText.textContent = 'Çizim aktif! Yapay zekayı yönlendirmek için ipuçları çiz.';
    clearButton.disabled = false;
    refreshButton.disabled = false;
    resetPredictions();
});

clearButton.addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasInk = false;
    resetPredictions();
    statusText.textContent = 'Yeni bir yaklaşım dene ve çizmeye devam et.';
});

refreshButton.addEventListener('click', () => {
    if (!drawingEnabled || levelCompleted) {
        return;
    }
    if (!hasInk) {
        statusText.textContent = 'Önce birkaç çizgi çiz, sonra tahmini yenileyebilirsin.';
        return;
    }
    statusText.textContent = 'Tahmin yenileniyor...';
    clearTimeout(analysisTimeout);
    analyzeDrawing();
});

nextLevelButton.addEventListener('click', () => {
    window.location.href = '/level5';
});

initializeColorPalette();
resetPredictions();