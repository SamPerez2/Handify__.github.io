const videoEl = document.getElementById('input_video');
const canvasEl = document.getElementById('output_canvas');
const ctx = canvasEl.getContext('2d');

const statusEl = document.getElementById('status');
const translationEl = document.getElementById('translation');
const historyEl = document.getElementById('history');

const reloadBtn = document.getElementById('reloadBtn');
const speakBtn  = document.getElementById('speakBtn');
const clearBtn  = document.getElementById('clearBtn');
const downloadBtn = document.getElementById('downloadBtn');

canvasEl.width = 640;
canvasEl.height = 480;

// ========= MediaPipe =========
const hands = new Hands({
  locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`,
});
hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 1,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.7,
});

// Utilidad: ¿dedo extendido?
function isFingerExtended(lm, tip, pip){ return lm[tip].y < lm[pip].y }

// Reglas simples
function recognizeGesture(lm){
  const thumb  = isFingerExtended(lm, 4, 3);
  const index  = isFingerExtended(lm, 8, 6);
  const middle = isFingerExtended(lm,12,10);
  const ring   = isFingerExtended(lm,16,14);
  const pinky  = isFingerExtended(lm,20,18);

  if (thumb && index && middle && ring && pinky) return "👋 Hola";
  if (!thumb && index && middle && !ring && !pinky) return "✌ Adiós / Paz";
  if (thumb && index && !middle && !ring && pinky) return "🤟 Te quiero";
  return null;
}

let lastGesture = null;
let stableCount = 0;
const STABLE_FRAMES = 3;

hands.onResults((res)=>{
  ctx.save();
  ctx.clearRect(0,0,canvasEl.width,canvasEl.height);
  ctx.drawImage(res.image, 0, 0, canvasEl.width, canvasEl.height);

  let gesture = null;

  if (res.multiHandLandmarks && res.multiHandLandmarks.length){
    for (const lm of res.multiHandLandmarks){
      drawConnectors(ctx, lm, HAND_CONNECTIONS, { color:'#22d3ee', lineWidth: 3 });
      drawLandmarks (ctx, lm, { color:'#8b5cf6', lineWidth: 2, radius: 3 });
      const g = recognizeGesture(lm);
      if (g) gesture = g;
    }
  }

  if (gesture){
    translationEl.textContent = gesture;

    if (gesture === lastGesture){
      stableCount++;
    } else {
      lastGesture = gesture;
      stableCount = 1;
    }

    if (stableCount === STABLE_FRAMES){
      const li = document.createElement('li');
      li.textContent = "👉 " + gesture;
      historyEl.appendChild(li);
      historyEl.scrollTop = historyEl.scrollHeight;
    }
  }
  ctx.restore();
});

// Cámara
let camera;
function startCamera(){
  if (camera) camera.stop();
  camera = new Camera(videoEl, {
    onFrame: async () => { await hands.send({ image: videoEl }); },
    width: 640, height: 480,
  });
  camera.start()
    .then(()=>{
      statusEl.textContent = "✅ Cámara lista";
      statusEl.style.color = "#22c55e";
    })
    .catch(err=>{
      statusEl.textContent = "❌ Error cámara: " + err;
      statusEl.style.color = "#ef4444";
    });
}

// Botones
reloadBtn.addEventListener('click', startCamera);
speakBtn.addEventListener('click', ()=>{
  const t = translationEl.textContent?.trim();
  if (!t) return;
  const u = new SpeechSynthesisUtterance(t);
  u.lang = "es-ES";
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
});
clearBtn.addEventListener('click', ()=>{ historyEl.innerHTML = "" });

// Descargar historial
downloadBtn.addEventListener('click', ()=>{
  const items = [...historyEl.querySelectorAll("li")].map(li=>li.textContent);
  if (!items.length) return alert("Historial vacío");
  const blob = new Blob([items.join("\n")], {type:"text/plain"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "historial_handify.txt"; a.click();
  URL.revokeObjectURL(url);
});

// Arranque
startCamera();
