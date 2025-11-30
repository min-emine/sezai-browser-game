const socket = io.connect(location.protocol + '//' + document.domain + ':' + location.port);

const video = document.getElementById('webcam');
const displayCanvas = document.getElementById('display-canvas');
const ctx = displayCanvas.getContext('2d');
const statusDiv = document.getElementById('status');
const progressBar = document.getElementById('progress-bar');
const nextLevelButton = document.getElementById('next-level-button');

const WEBCAM_WIDTH = 320;  
const WEBCAM_HEIGHT = 240;
const FPS = 25;            

async function setupWebcam() {
    statusDiv.innerText = "Kamera erişimi bekleniyor...";
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: {
                width: WEBCAM_WIDTH,
                height: WEBCAM_HEIGHT
            }
        });
        video.srcObject = stream;
        video.onloadedmetadata = () => {
            video.play();
            displayCanvas.width = WEBCAM_WIDTH;
            displayCanvas.height = WEBCAM_HEIGHT;
            statusDiv.innerText = "Kamera Açıldı. Tespit bekleniyor...";
            startSendingFrames();
        };
    } catch (err) {
        statusDiv.innerText = "🔴 Hata: Kamera erişimi reddedildi veya bulunamadı.";
        console.error("Kamera hatası:", err);
    }
}

function startSendingFrames() {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    tempCanvas.width = WEBCAM_WIDTH;
    tempCanvas.height = WEBCAM_HEIGHT;

    setInterval(() => {
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
            tempCtx.drawImage(video, 0, 0, WEBCAM_WIDTH, WEBCAM_HEIGHT);
            
            const frameData = tempCanvas.toDataURL('image/jpeg', 0.4); 
            
            socket.emit('video_frame', frameData);
        }
    }, 1000 / FPS); 
}

socket.on('processed_frame', function(data) {
    const img = new Image();
    img.onload = function() {
        ctx.save();
        ctx.clearRect(0, 0, WEBCAM_WIDTH, WEBCAM_HEIGHT);
        ctx.translate(WEBCAM_WIDTH, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, WEBCAM_WIDTH, WEBCAM_HEIGHT);
        ctx.restore();
    };
    img.src = data;
});

socket.on('game_status', function(data) {
    progressBar.style.width = `${data.progress}%`;

    if (data.status === 'LEVEL_PASSED') {
        statusDiv.innerText = "🎉 Level 1 Tamamlandı! Level 2'ye Geç butonu aktif.";
        nextLevelButton.disabled = false;
        nextLevelButton.classList.add('active');
        
    } else {
        nextLevelButton.disabled = true;
        nextLevelButton.classList.remove('active');

        if (data.status === 'WAVING') {
            statusDiv.innerText = `👋 El Sallama Tespit Edildi! (%${data.progress.toFixed(1)})`;
        } else if (data.status === 'WAITING') {
            statusDiv.innerText = "Lütfen kameraya görünün ve el sallayın.";
        } else if (data.status === 'ERROR') {
            statusDiv.innerText = "❌ Sunucu Hatası veya Model Yüklenemedi.";
        }
    }
});

nextLevelButton.addEventListener('click', () => {
    if (!nextLevelButton.disabled) {
        window.location.href = "/level2"; 
    }
});

setupWebcam();