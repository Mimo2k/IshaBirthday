const photos = window.birthdayPhotos;
const gallery = document.querySelector('#gallery');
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
    thumbnail.src = photo.src;
    thumbnail.alt = photo.alt;
    thumbnail.loading = 'lazy';
    tile.append(thumbnail);
    tile.addEventListener('click', () => {
      renderPhoto(index);
      viewer.showModal();
    });
    gallery.append(tile);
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

wishButton.addEventListener('click', () => {
  const extinguished = candle.classList.toggle('blown-out');
  wishButton.textContent = extinguished ? 'Light the candle again' : 'Blow out the candle';
  wishMessage.textContent = extinguished ? 'I hope it comes true. Happy birthday, my love! ♡' : '';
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
