const box = document.querySelector('#lightbox');
const photo = box.querySelector('img');
const caption = box.querySelector('.lightbox__cap');
const counter = box.querySelector('.counter');
const shots = [...document.querySelectorAll('.gallery .shot')];
const pad = n => String(n).padStart(2, '0');
let current = 0;

function showPhoto(index) {
  current = (index + shots.length) % shots.length;
  const shot = shots[current];
  const image = shot.querySelector('img');
  photo.src = image.src;
  photo.alt = image.alt;
  caption.textContent = shot.querySelector('figcaption').textContent;
  counter.textContent = pad(current + 1) + ' / ' + pad(shots.length);
}

shots.forEach((shot, index) => {
  shot.tabIndex = 0;
  shot.setAttribute('role', 'button');
  shot.setAttribute('aria-haspopup', 'dialog');
  shot.setAttribute('aria-label', 'Enlarge ' + shot.querySelector('figcaption').textContent);
  shot.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      shot.click();
    }
  });
  shot.addEventListener('click', () => {
    showPhoto(index);
    box.showModal();
  });
});

box.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => showPhoto(current + Number(button.dataset.step)));
});
box.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showPhoto(current - 1);
  if (event.key === 'ArrowRight') showPhoto(current + 1);
});
box.querySelector('.lightbox__close').addEventListener('click', () => box.close());
box.addEventListener('click', event => {
  if (event.target === box) box.close();
});
