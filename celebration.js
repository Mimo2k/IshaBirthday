const wish = document.querySelector('.wish');
const stage = document.querySelector('#cake-scene');
const wishButton = document.querySelector('#wish-button');
const relightButton = document.querySelector('#relight-button');
const popButton = document.querySelector('#pop-button');
const micButton = document.querySelector('#mic-button');
const diyaButton = document.querySelector('#diya-button');
const petalShower = document.querySelector('#petal-shower');
const reveal = document.querySelector('#birthday-reveal');
const status = document.querySelector('#cake-status');
const confetti = document.querySelector('#confetti');
const music = document.querySelector('#birthday-music');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const AudioEngine = window.AudioContext || window.webkitAudioContext;

let cake;
let sceneModule;
let microphone;
let audioContext;
let candlesAreOut = false;
let diyasAreLit = false;

function loadScene() {
  sceneModule ||= import('./birthday-3d.js');
  return sceneModule;
}

function activateNear(element, setup) {
  if (!('IntersectionObserver' in window)) {
    setup();
    return;
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    setup();
  }, { rootMargin: '300px 0px' });
  observer.observe(element);
}

function burst(x, y, count, power = 1) {
  if (reducedMotion.matches) return;
  const colors = ['#f8d690', '#f5f2ff', '#688aff', '#c9d7ff', '#ea5d76', '#ffc7ba'];
  const burstSize = stage.clientWidth;
  const pieces = document.createDocumentFragment();
  for (let index = 0; index < count; index += 1) {
    const piece = document.createElement('span');
    const angle = Math.random() * 2 * Math.PI;
    const distance = burstSize * (.13 + Math.random() * .35) * power;
    const horizontal = Math.cos(angle) * distance;
    const vertical = Math.sin(angle) * distance;
    piece.style.left = `${x}%`;
    piece.style.top = `${y}%`;
    piece.style.setProperty('--x', `${horizontal}px`);
    piece.style.setProperty('--y', `${vertical}px`);
    piece.style.setProperty('--fall', `${vertical + 95}px`);
    piece.style.setProperty('--spin', `${360 + Math.random() * 720}deg`);
    piece.style.setProperty('--delay', `${Math.random() * 240}ms`);
    piece.style.setProperty('--duration', `${800 + Math.random() * 1000}ms`);
    piece.style.setProperty('--color', colors[index % colors.length]);
    piece.classList.toggle('spark', index % 3 === 0);
    piece.addEventListener('animationend', () => piece.remove(), { once: true });
    pieces.append(piece);
  }
  confetti.append(pieces);
}

function showerPetals(count, manual = false) {
  if (document.hidden || (reducedMotion.matches && !manual)) return;
  petalShower.replaceChildren();
  const petals = document.createDocumentFragment();
  for (let index = 0; index < count; index += 1) {
    const petal = document.createElement('i');
    const scale = .45 + Math.random() * .8;
    const drift = (Math.random() - .5) * 20;
    petal.style.setProperty('--left', `${Math.random() * 100}%`);
    petal.style.setProperty('--height', `${Math.random() * 82 + 7}%`);
    petal.style.setProperty('--scale', scale);
    petal.style.setProperty('--drift', `${drift}vw`);
    petal.style.setProperty('--delay', `${Math.random() * 1900}ms`);
    petal.style.setProperty('--fall-time', `${3900 + Math.random() * 2700}ms`);
    petal.style.setProperty('--turn', `${(Math.random() - .5) * 240}deg`);
    petal.addEventListener('animationend', () => petal.remove(), { once: true });
    petals.append(petal);
  }
  petalShower.append(petals);
}

document.querySelector('#petal-button').addEventListener('click', () => showerPetals(26, true));
if ('IntersectionObserver' in window) {
  const petalObserver = new IntersectionObserver(entries => {
    const chapter = entries.find(entry => entry.isIntersecting);
    if (!chapter) return;
    petalObserver.unobserve(chapter.target);
    showerPetals(13);
  }, { threshold: .28 });
  document.querySelectorAll('.wedding .chapter-header, .everyday .chapter-header, .letter').forEach(chapter => {
    petalObserver.observe(chapter);
  });
}

function setDiyasLit(value) {
  diyasAreLit = value;
  wish.classList.toggle('diyas-lit', value);
  diyaButton.setAttribute('aria-pressed', String(value));
  cake?.setDiyasLit(value);
}
diyaButton.addEventListener('click', () => setDiyasLit(!diyasAreLit));

async function soundEngine() {
  if (!AudioEngine) return null;
  audioContext ||= new AudioEngine();
  if (audioContext.state === 'suspended') await audioContext.resume();
  return audioContext;
}

async function playPop(celebration = false) {
  if (microphone) return;
  try {
    const audio = await soundEngine();
    if (!audio) return;
    const hits = celebration ? [0, .12, .27] : [0];
    const length = Math.ceil(audio.sampleRate * (hits.at(-1) + .24));
    const buffer = audio.createBuffer(2, length, audio.sampleRate);
    const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
    hits.forEach((delay, index) => {
      const start = Math.round(delay * audio.sampleRate);
      const pan = index % 2 === 0 ? 0 : 1;
      for (let i = start; i < Math.min(length, start + audio.sampleRate * .22); i += 1) {
        const time = (i - start) / audio.sampleRate;
        const crack = (Math.random() * 2 - 1) * Math.exp(-time * 48);
        const thump = Math.sin(2 * Math.PI * (93 * time - 110 * time * time)) * Math.exp(-time * 34);
        const pop = (crack * .73 + thump * .38) * Math.min(1, time * 470);
        channels[pan][i] += pop;
        channels[1 - pan][i] += pop * .58;
      }
    });
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    gain.gain.value = celebration ? .44 : .19;
    source.buffer = buffer;
    source.connect(gain).connect(audio.destination);
    source.start();
  } catch {
    // The visual burst still works when sound is unavailable.
  }
}

function stopListening(message = '') {
  const session = microphone;
  microphone = null;
  if (session) {
    clearTimeout(session.timeout);
    cancelAnimationFrame(session.frame);
    session.source?.disconnect();
    session.stream?.getTracks().forEach(track => track.stop());
    music.volume = session.volume;
  }
  micButton.textContent = 'Use microphone';
  status.textContent = message;
}

function blowOut() {
  if (candlesAreOut) return;
  stopListening();
  candlesAreOut = true;
  wish.classList.add('is-celebrating');
  cake?.setExtinguished(true);
  if (!diyasAreLit) setDiyasLit(true);
  showerPetals(30);
  reveal.hidden = false;
  reveal.querySelector('.final-line').focus();
  const smoke = document.createElement('div');
  smoke.className = 'candle-smoke';
  smoke.addEventListener('animationend', () => smoke.remove(), { once: true });
  if (!reducedMotion.matches) confetti.append(smoke);
  burst(13, 75, 39);
  burst(87, 75, 39);
  burst(50, 24, 37, .86);
  playPop(true);
}

wishButton.addEventListener('click', blowOut);
relightButton.addEventListener('click', () => {
  candlesAreOut = false;
  cake?.setExtinguished(false);
  cake?.resetBalloons();
  popButton.textContent = 'Pop a balloon';
  wish.classList.remove('is-celebrating');
  reveal.hidden = true;
  confetti.replaceChildren();
  wishButton.focus({ preventScroll: true });
});

async function listenForBlow() {
  const session = { volume: music.volume };
  microphone = session;
  micButton.textContent = 'Cancel microphone';
  status.textContent = 'Allow microphone access when your browser asks.';
  try {
    const engine = await soundEngine();
    if (microphone !== session) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, autoGainControl: false, noiseSuppression: false },
    });
    if (microphone !== session) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    session.stream = stream;
    session.source = engine.createMediaStreamSource(stream);
    music.volume = session.volume * .15;
    const analyser = engine.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = .25;
    session.source.connect(analyser);
    const waveform = new Float32Array(analyser.fftSize);
    const spectrum = new Uint8Array(analyser.frequencyBinCount);
    const binHz = engine.sampleRate / analyser.fftSize;
    const firstBand = Math.ceil(450 / binHz);
    const lastBand = Math.floor(3500 / binHz);
    const start = performance.now();
    let roomNoise = 0;
    let strongSince = 0;
    status.textContent = 'Getting ready…';

    function check(now) {
      analyser.getFloatTimeDomainData(waveform);
      const volume = Math.sqrt(waveform.reduce((sum, value) => sum + value * value, 0) / waveform.length);
      if (now - start < 600) {
        roomNoise = Math.max(roomNoise, volume);
      } else {
        if (status.textContent === 'Getting ready…') status.textContent = 'Blow toward your microphone.';
        analyser.getByteFrequencyData(spectrum);
        let activeBins = 0;
        for (let bin = firstBand; bin <= lastBand; bin += 1) {
          if (spectrum[bin] > 84) activeBins += 1;
        }
        const blowing = volume > Math.max(.025, roomNoise * 2.5) && activeBins > (lastBand - firstBand) * .41;
        strongSince = blowing ? strongSince || now : 0;
        if (strongSince && now - strongSince > 155) {
          blowOut();
          return;
        }
      }
      session.frame = requestAnimationFrame(check);
    }
    session.timeout = setTimeout(() => stopListening('Didn’t catch that. Try again or tap “Blow out the candles.”'), 15000);
    session.frame = requestAnimationFrame(check);
  } catch {
    if (microphone === session) stopListening('Microphone unavailable. Tap “Blow out the candles” to make your wish.');
  }
}

if (navigator.mediaDevices?.getUserMedia && AudioEngine) {
  micButton.hidden = false;
  micButton.addEventListener('click', () => {
    if (microphone) stopListening();
    else listenForBlow();
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && microphone) stopListening();
});
window.addEventListener('pagehide', () => {
  if (microphone) stopListening();
});

const veilContainer = document.querySelector('#bridal-veil');
const replayVeil = document.querySelector('#replay-veil');
activateNear(veilContainer, async () => {
  try {
    const { createBridalVeil } = await import('./veil-3d.js');
    const veil = createBridalVeil(veilContainer);
    const updateReplay = () => { replayVeil.hidden = reducedMotion.matches; };
    updateReplay();
    reducedMotion.addEventListener('change', updateReplay);
    replayVeil.addEventListener('click', () => veil.replay());
    if ('IntersectionObserver' in window) {
      let leftTop = false;
      const observer = new IntersectionObserver(([entry]) => {
        const atTop = entry.intersectionRatio >= .75;
        if (atTop && leftTop && !reducedMotion.matches) veil.replay();
        leftTop = !atTop;
      }, { threshold: .75 });
      observer.observe(document.querySelector('#top'));
    }
  } catch {
    // Keep the photo and CSS gradient on devices without WebGL.
  }
});

activateNear(stage, async () => {
  try {
    const { createCakeScene } = await loadScene();
    cake = createCakeScene(stage, (x, y) => {
      burst(x, y, 22, .48);
      playPop();
    });
    cake.setExtinguished(candlesAreOut);
    cake.setDiyasLit(diyasAreLit);
    popButton.hidden = false;
    popButton.addEventListener('click', () => {
      if (popButton.textContent === 'Refill balloons') {
        cake.resetBalloons();
        popButton.textContent = 'Pop a balloon';
      } else if (!cake.popBalloon()) {
        popButton.textContent = 'Refill balloons';
      }
    });
  } catch {
    // The CSS cake and tap-to-blow interaction remain available.
  }
});
