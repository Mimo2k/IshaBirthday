const leo = document.querySelector('#leo');
const leoButton = document.querySelector('#leo-button');
const leoCard = document.querySelector('#leo-card');
const message = document.querySelector('#leo-message');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const greeting = message.textContent;

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    leo.classList.toggle('is-following', entry.intersectionRatio < .55);
  }, { threshold: .55 });
  observer.observe(document.querySelector('.hero'));
}

function sayGreeting() {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  const utterance = new SpeechSynthesisUtterance(greeting);
  utterance.lang = 'en-IN';
  utterance.pitch = 1.25;
  utterance.rate = .92;
  const localVoice = speechSynthesis.getVoices().find(voice => voice.localService && /^en(-|$)/i.test(voice.lang));
  if (localVoice) utterance.voice = localVoice;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

function setCard(open) {
  leoCard.hidden = !open;
  leoButton.setAttribute('aria-expanded', String(open));
  if (open) message.textContent = greeting;
}

leoButton.addEventListener('click', () => {
  const open = leoCard.hidden;
  setCard(open);
  if (open) sayGreeting();
});
leoCard.querySelector('a').addEventListener('click', () => setCard(false));
document.addEventListener('pointerdown', event => {
  if (!leoCard.hidden && !leo.contains(event.target)) setCard(false);
});
leo.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !leoCard.hidden) {
    setCard(false);
    leoButton.focus();
  }
});

document.querySelector('#leo-treat').addEventListener('click', () => {
  message.textContent = 'That earned a tail wag!';
  if (reduced.matches) return;
  leo.querySelector('.leo-puppy').animate([
    { transform: 'translateY(0) rotate(0)' },
    { transform: 'translateY(-5px) rotate(-11deg)' },
    { transform: 'translateY(-6px) rotate(10deg)' },
    { transform: 'translateY(-3px) rotate(-7deg)' },
    { transform: 'translateY(0) rotate(0)' },
  ], { duration: 570, easing: 'ease-in-out' });
});

const postcardButton = document.querySelector('#save-postcard');
const postcardStatus = document.querySelector('#postcard-status');

postcardButton.addEventListener('click', async () => {
  const photo = document.querySelector('.hero-image');
  postcardButton.disabled = true;
  postcardStatus.textContent = '';
  try {
    await photo.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1440;
    const context = canvas.getContext('2d');

    // Crop around the center of the bridal portrait for a vertical keepsake.
    const scale = Math.max(canvas.width / photo.naturalWidth, canvas.height / photo.naturalHeight);
    const width = photo.naturalWidth * scale;
    const height = photo.naturalHeight * scale;
    context.fillStyle = '#40201e';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(photo, (canvas.width - width) * .55, (canvas.height - height) * .43, width, height);

    const fade = context.createLinearGradient(0, 470, 0, 1440);
    fade.addColorStop(0, 'rgba(32, 14, 15, 0)');
    fade.addColorStop(.48, 'rgba(42, 15, 17, .51)');
    fade.addColorStop(1, 'rgba(29, 11, 12, .97)');
    context.fillStyle = fade;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#f1c785';
    context.lineWidth = 2;
    context.strokeRect(36, 36, 1008, 1368);

    context.fillStyle = '#fff0d7';
    context.font = '500 32px Georgia, serif';
    context.fillText('08 DECEMBER', 88, 1000);
    context.font = '500 76px Georgia, serif';
    context.fillText('Happy 23rd,', 84, 1097);
    context.font = 'italic 166px Georgia, serif';
    context.fillText('Isha.', 71, 1246);
    context.font = 'italic 38px Georgia, serif';
    context.fillText('Your first birthday as my wife.', 87, 1338);

    const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!image) throw new Error('The postcard could not be rendered.');
    const url = URL.createObjectURL(image);
    const download = document.createElement('a');
    download.href = url;
    download.download = 'Happy-23rd-Birthday-Isha.png';
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    postcardStatus.textContent = 'Your postcard is ready.';
  } catch {
    postcardStatus.textContent = 'The postcard couldn’t be saved. Try again.';
  } finally {
    postcardButton.disabled = false;
  }
});
