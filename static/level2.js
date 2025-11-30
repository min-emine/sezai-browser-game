const canvas = document.getElementById('drawing-canvas');
const ctx = canvas.getContext('2d');
const clearButton = document.getElementById('clear-btn');
const level3Button = document.getElementById('level3-btn');
const colorButtons = document.querySelectorAll('.color-button');
const similarityDisplay = document.getElementById('similarity-display');
let isDrawing = false;
let lastX = 0;
let lastY = 0;
const defaultColorButton = document.querySelector('.color-button.selected') || colorButtons[0];
let currentColor = (defaultColorButton && defaultColorButton.dataset.color) || '#FF5733';
const brushSize = 5;
const REQUIRED_SIMILARITY = 70;
let analysisTimeout;

function scheduleAnalysis(delay = 600) {
    clearTimeout(analysisTimeout);
    analysisTimeout = setTimeout(analyzeDrawing, delay);
}

async function analyzeDrawing() {
    const base64Image = canvas.toDataURL('image/jpeg', 0.8);

    similarityDisplay.textContent = "Benzerlik: Analiz Ediliyor...";

    try {
        const response = await fetch('/classify_drawing', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ image: base64Image }), 
        });

        if (!response.ok) {
            throw new Error(`HTTP Hata: ${response.status}`);
        }

        const data = await response.json();
        const similarity = data.similarity;

        similarityDisplay.textContent = `Benzerlik: %${similarity}`;

        if (similarity >= REQUIRED_SIMILARITY) {
            activateLevel3Button();
        } else {
            level3Button.disabled = true;
            level3Button.classList.remove('active');
        }

    } catch (error) {
        console.error("Çizim analizi başarısız oldu:", error);
        similarityDisplay.textContent = "Benzerlik: Sunucu Hatası";
        level3Button.disabled = true;
        level3Button.classList.remove('active');
    }
}

function activateLevel3Button() {
    level3Button.disabled = false;
    level3Button.classList.add('active');
    similarityDisplay.textContent += " (Görev Tamamlandı!)";
}

function draw(e) {
    if (!isDrawing) return; 
    
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(e.offsetX, e.offsetY);
    
    ctx.strokeStyle = currentColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.stroke();

    [lastX, lastY] = [e.offsetX, e.offsetY];

        scheduleAnalysis(500);
}

canvas.addEventListener('mousedown', (e) => {
    isDrawing = true;
    [lastX, lastY] = [e.offsetX, e.offsetY];
    clearTimeout(analysisTimeout); 
});

canvas.addEventListener('mousemove', draw);

canvas.addEventListener('mouseup', () => {
    isDrawing = false;
    scheduleAnalysis(700);
});

canvas.addEventListener('mouseout', () => {
    isDrawing = false;
    scheduleAnalysis(800);
});

function handleColorChange(event) {
    const target = event.currentTarget;
    colorButtons.forEach(btn => btn.classList.remove('selected'));
    target.classList.add('selected');

    const swatchColor = target.dataset.color || window.getComputedStyle(target).backgroundColor;
    currentColor = swatchColor;
    ctx.strokeStyle = currentColor;
}

colorButtons.forEach(btn => {
    btn.addEventListener('click', handleColorChange);
});

clearButton.addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    level3Button.disabled = true;
    level3Button.classList.remove('active');
    similarityDisplay.textContent = "Benzerlik: %0";
    clearTimeout(analysisTimeout);
});

level3Button.addEventListener('click', () => {
    if (!level3Button.disabled) {
        window.location.href = "/level3"; 
    }
});

window.onload = () => {
    ctx.strokeStyle = currentColor;
}