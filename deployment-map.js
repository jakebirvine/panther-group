(() => {
  const map = document.querySelector('.deployment-map');
  if (!map) return;

  // Percentages on the three regional illustrations, not unit positions.
  const places = {
    'Dobropillia': ['Ukraine', 71.2, 51.4],
    'Pokrovsk': ['Ukraine', 70.7, 54.9],
    'Donbas': ['Ukraine', 75, 53],
    'Ukraine': ['Ukraine', 45, 47],
    'Chasiv Yar': ['Ukraine', 73.8, 51.3],
    'Bakhmut': ['Ukraine', 74.6, 51.2],
    'Vovchansk': ['Ukraine', 73.6, 30.1],
    'Homs': ['Syria', 35.1, 54.6],
    'Aleppo': ['Syria', 34.7, 29],
    'Syria': ['Syria', 51, 52],
    'Northern Yemen': ['Yemen', 38, 43],
    'Sa’dah': ['Yemen', 32.6, 43.4]
  };
  const select = map.querySelector('select');
  const image = map.querySelector('img');
  const point = map.querySelector('.map-point');
  const sectorImage = image.getAttribute('src');
  const sectorAlt = image.alt;
  const entries = [...document.querySelectorAll('.timeline [data-place]')].reverse();
  for (const entry of entries) {
    const date = entry.querySelector('.timeline__date').textContent;
    const current = entry.hasAttribute('aria-current') ? 'Current · ' : '';
    select.add(new Option(current + date + ' — ' + entry.dataset.place, entry.dataset.place));
  }
  function showPlace() {
    const place = select.value;
    const [country, x, y] = places[place];
    const sector = entries[select.selectedIndex].hasAttribute('aria-current');
    map.classList.toggle('sector', sector);
    image.src = sector ? sectorImage : 'assets/map-' + country.toLowerCase() + '.svg';
    image.alt = sector ? sectorAlt : country + ' and surrounding region';
    point.style.left = x + '%';
    point.style.top = y + '%';
    map.querySelector('strong').textContent = place.endsWith(country) ? place : place + ', ' + country;
  }
  select.hidden = false;
  select.addEventListener('change', showPlace);
  showPlace();
})();
