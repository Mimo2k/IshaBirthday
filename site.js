const photoLinks = [...document.querySelectorAll('.photo-link')];
const viewer = document.querySelector('#lightbox');
const fullPhoto = document.querySelector('#full-photo');
const caption = document.querySelector('#photo-caption');
const photoIndex = document.querySelector('#photo-index');
let currentPhoto = 0;

function showPhoto(index) {
  currentPhoto = (index + photoLinks.length) % photoLinks.length;
  const link = photoLinks[currentPhoto];
  fullPhoto.src = link.href;
  fullPhoto.alt = link.querySelector('img')?.alt || document.querySelector('.hero-image').alt;
  caption.textContent = link.dataset.caption || link.closest('figure').querySelector('figcaption').textContent;
  photoIndex.value = `${currentPhoto + 1} / ${photoLinks.length}`;
}

photoLinks.forEach((link, index) => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showPhoto(index);
    viewer.showModal();
  });
});
document.querySelector('#close-photo').addEventListener('click', () => viewer.close());
document.querySelector('#previous-photo').addEventListener('click', () => showPhoto(currentPhoto - 1));
document.querySelector('#next-photo').addEventListener('click', () => showPhoto(currentPhoto + 1));
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight') showPhoto(currentPhoto + 1);
  if (event.key === 'ArrowLeft') showPhoto(currentPhoto - 1);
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

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.replace('scroll-pending', 'scroll-visible');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: .05 });

  document.querySelectorAll('[data-reveal]').forEach(element => {
    if (element.getBoundingClientRect().top < innerHeight) return;
    element.classList.add('scroll-pending');
    observer.observe(element);
  });
}
