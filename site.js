const photos = window.birthdayPhotos;
const galleries = {
  wedding: document.querySelector('#wedding-gallery'),
  everyday: document.querySelector('#everyday-gallery'),
};
const viewer = document.querySelector('#lightbox');
const fullPhoto = document.querySelector('#full-photo');
const caption = document.querySelector('#photo-caption');
const photoIndex = document.querySelector('#photo-index');
let currentPhoto = 0;

function renderPhoto(index) {
  currentPhoto = (index + photos.length) % photos.length;
  const photo = photos[currentPhoto];
  fullPhoto.src = photo.src;
  fullPhoto.alt = photo.alt;
  caption.textContent = photo.caption || '';
  photoIndex.value = `${currentPhoto + 1} / ${photos.length}`;
}

if (photos.length) {
  const cover = new Image();
  cover.src = photos[0].src;
  cover.srcset = `${photos[0].thumbnail} 506w, ${photos[0].src} 1118w`;
  cover.sizes = '(max-width: 720px) 85vw, 36vw';
  cover.alt = photos[0].alt;
  cover.fetchPriority = 'high';
  document.querySelector('#portrait').replaceChildren(cover);
  document.querySelector('#memories').hidden = false;
  document.querySelector('#memories-link').hidden = false;
  photos.forEach((photo, index) => {
    const tile = document.createElement('button');
    const thumbnail = new Image();
    tile.type = 'button';
    tile.setAttribute('aria-label', `Open photo ${index + 1}: ${photo.alt}`);
    tile.classList.toggle('wide-photo', photo.wide);
    thumbnail.src = photo.thumbnail;
    thumbnail.decoding = 'async';
    thumbnail.alt = photo.alt;
    thumbnail.loading = 'lazy';
    tile.append(thumbnail);
    tile.addEventListener('click', () => {
      renderPhoto(index);
      viewer.showModal();
    });
    galleries[photo.chapter].append(tile);
  });
  document.querySelector('.lightbox-nav').hidden = photos.length === 1;
}

document.querySelector('#close-photo').addEventListener('click', () => viewer.close());
document.querySelector('#previous-photo').addEventListener('click', () => renderPhoto(currentPhoto - 1));
document.querySelector('#next-photo').addEventListener('click', () => renderPhoto(currentPhoto + 1));
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight') renderPhoto(currentPhoto + 1);
  if (event.key === 'ArrowLeft') renderPhoto(currentPhoto - 1);
});

const wishButton = document.querySelector('#wish-button');
const candle = document.querySelector('#candle');
const wishMessage = document.querySelector('#wish-message');
const confetti = document.querySelector('#confetti');
const birthdayReveal = document.querySelector('#birthday-reveal');

wishButton.addEventListener('click', () => {
  const extinguished = candle.classList.toggle('blown-out');
  wishButton.textContent = extinguished ? 'Light the candle again' : 'Blow out the candle';
  birthdayReveal.hidden = !extinguished;
  wishMessage.textContent = extinguished ? 'I hope it comes true, my love.' : '';
  confetti.replaceChildren();
  if (!extinguished || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#e1a682', '#f8d5aa', '#cf8195', '#fff4d9'];
  for (let index = 0; index < 36; index += 1) {
    const piece = document.createElement('span');
    piece.style.setProperty('--x', `${(Math.random() - .5) * 85}vw`);
    piece.style.setProperty('--delay', `${Math.random() * 350}ms`);
    piece.style.setProperty('--color', colors[index % colors.length]);
    piece.addEventListener('animationend', () => piece.remove(), { once: true });
    confetti.append(piece);
  }
});

const music = document.querySelector('#birthday-music');
const musicButton = document.querySelector('#music-button');
const musicLabel = document.querySelector('#music-label');
const musicStatus = document.querySelector('#music-status');

function updateMusicButton() {
  musicButton.setAttribute('aria-pressed', String(!music.paused));
  musicLabel.textContent = music.paused ? 'Play music' : 'Pause music';
}

musicButton.addEventListener('click', async () => {
  musicStatus.textContent = '';
  if (!music.paused) {
    music.pause();
    return;
  }
  try {
    await music.play();
  } catch {
    musicStatus.textContent = 'Music couldn’t play. Tap to try again.';
  }
});
music.addEventListener('playing', updateMusicButton);
music.addEventListener('pause', updateMusicButton);

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const reveal = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      reveal.unobserve(entry.target);
    });
  }, { threshold: .12 });
  document.querySelectorAll('.letter, .memories h2, .chapter h3, .gallery button, .wish h2').forEach(element => {
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    element.classList.add('scroll-reveal');
    reveal.observe(element);
  });
}
