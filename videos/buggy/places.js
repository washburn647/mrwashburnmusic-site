/* Riding in a Buggy: where the buggy goes. One prearranged spot per place, in menu order.
   id       the view is views/<id>.jpg (equirectangular, 2:1), its card views/<id>-card.jpg,
            and Kyle saying its name names/<id>.m4a (the studio's voice recorder)
   lat, lon where the globe zooms in to
   yaw      which way the view faces first (degrees; 0 = the middle of the picture)
   credit   who took the picture and its licence, shown small on the view (CREDITS.txt has
            the links). A place with no view yet (no credit) is left out of the menu.
   Every view is checked for student safety before it's added (README.md). */
window.BUGGY_AREAS = [
  { id: 'na', name: 'North America', color: '#DC3B30' },
  { id: 'sa', name: 'South America', color: '#EC7F1A' },
  { id: 'eu', name: 'Europe', color: '#3F7FD0' },
  { id: 'af', name: 'Africa', color: '#E0A800' },
  { id: 'as', name: 'Asia', color: '#D2468C' },
  { id: 'oc', name: 'Oceania', color: '#0E9384' },
  { id: 'ice', name: 'The Poles', color: '#5B8FA8' },
  { id: 'space', name: 'Space', color: '#6B4FA8' },
  { id: 'home', name: 'Home', color: '#5E9E2E' },
];

window.BUGGY_PLACES = [
  { id: 'comtu', area: 'home', name: 'Comtu Falls', lat: 43.2984, lon: -72.4823 },
  { id: 'stellafane', area: 'home', name: 'Stellafane', lat: 43.2779, lon: -72.5186 },
  { id: 'liberty', area: 'na', name: 'Statue of Liberty', lat: 40.6892, lon: -74.0445 },
  { id: 'grandcanyon', area: 'na', name: 'Grand Canyon', lat: 36.0544, lon: -112.1401 },
  { id: 'niagara', area: 'na', name: 'Niagara Falls', lat: 43.0799, lon: -79.0747 },
  { id: 'oldfaithful', area: 'na', name: 'Old Faithful', lat: 44.4605, lon: -110.8281 },
  { id: 'hawaii', area: 'na', name: 'Hawaiʻi Volcano', lat: 19.4069, lon: -155.2834 },
  { id: 'teotihuacan', area: 'na', name: 'Pyramids of Mexico', lat: 19.6925, lon: -98.8438 },
  { id: 'machupicchu', area: 'sa', name: 'Machu Picchu', lat: -13.1631, lon: -72.545 },
  { id: 'amazon', area: 'sa', name: 'Amazon Rainforest', lat: -3.4653, lon: -62.2159 },
  { id: 'cristo', area: 'sa', name: 'Christ the Redeemer', lat: -22.9519, lon: -43.2105 },
  { id: 'galapagos', area: 'sa', name: 'Galápagos Islands', lat: -0.9538, lon: -90.9656 },
  { id: 'eiffel', area: 'eu', name: 'Eiffel Tower', lat: 48.8556, lon: 2.2876, yaw: -96, credit: 'Alexandre Duret-Lutz · Wikimedia Commons (CC BY-SA 2.0)' },
  { id: 'bigben', area: 'eu', name: 'Big Ben', lat: 51.5008, lon: -0.1217, yaw: 85, credit: 'Domob · Wikimedia Commons (CC BY-SA 4.0, changed)' },
  { id: 'colosseum', area: 'eu', name: 'Colosseum', lat: 41.8904, lon: 12.4936, yaw: 108, credit: 'Greg Zaal, Rico Cilliers · Poly Haven (CC0)' },
  { id: 'venice', area: 'eu', name: 'Venice', lat: 45.4334, lon: 12.3401, yaw: 80, credit: 'Greg Zaal, Rico Cilliers · Poly Haven (CC0)' },
  { id: 'skogafoss', area: 'eu', name: 'Iceland Waterfall', lat: 63.5321, lon: -19.5114 },
  { id: 'alps', area: 'eu', name: 'Swiss Alps', lat: 46.6092, lon: 9.4297, yaw: 90, credit: 'Andreas Mischok · Poly Haven (CC0)' },
  { id: 'giza', area: 'af', name: 'Pyramids of Giza', lat: 29.9792, lon: 31.1342 },
  { id: 'savanna', area: 'af', name: 'African Savanna', lat: -25.8844, lon: 27.52, yaw: 90, credit: 'Dimitrios Savva, Jarod Guest · Poly Haven (CC0)' },
  { id: 'desert', area: 'af', name: 'Desert', lat: -29.6708, lon: 17.9974, yaw: -40, credit: 'Greg Zaal · Poly Haven (CC0)' },
  { id: 'sahara', area: 'af', name: 'Sahara Desert', lat: 31.1, lon: -4.0 },
  { id: 'waterfall', area: 'af', name: 'Mountain Waterfall', lat: -29.0465, lon: 29.4044, yaw: 110, credit: 'Greg Zaal · Poly Haven (CC0)' },
  { id: 'victoria', area: 'af', name: 'Victoria Falls', lat: -17.9243, lon: 25.8572 },
  { id: 'kilimanjaro', area: 'af', name: 'Mount Kilimanjaro', lat: -3.0674, lon: 37.3556 },
  { id: 'rainforest', area: 'af', name: 'Rainforest', lat: -24.8747, lon: 30.8908, yaw: -60, credit: 'Dimitrios Savva, Jarod Guest · Poly Haven (CC0)' },
  { id: 'greatwall', area: 'as', name: 'Great Wall of China', lat: 40.4329, lon: 116.57, yaw: 148, credit: 'Greg Zaal · Poly Haven (CC0)' },
  { id: 'tajmahal', area: 'as', name: 'Taj Mahal', lat: 27.1751, lon: 78.0421 },
  { id: 'japangarden', area: 'as', name: 'Japanese Garden', lat: 35.1849, lon: 136.902, yaw: 0, credit: 'Greg Zaal · Poly Haven (CC0)' },
  { id: 'fuji', area: 'as', name: 'Mount Fuji', lat: 35.5, lon: 138.76 },
  { id: 'everest', area: 'as', name: 'Mount Everest', lat: 28.0026, lon: 86.8528 },
  { id: 'kyoto', area: 'as', name: 'Bamboo Forest', lat: 35.0170, lon: 135.6713 },
  { id: 'angkor', area: 'as', name: 'Angkor Wat', lat: 13.4125, lon: 103.867 },
  { id: 'sydney', area: 'oc', name: 'Sydney Opera House', lat: -33.8568, lon: 151.2153 },
  { id: 'uluru', area: 'oc', name: 'Uluru', lat: -25.3444, lon: 131.0369 },
  { id: 'reef', area: 'oc', name: 'Great Barrier Reef', lat: -23.4425, lon: 151.9128, yaw: 0, credit: 'Underwater Earth / XL Catlin Seaview Survey / Christophe Bailhache · Wikimedia Commons (CC BY-SA 3.0)' },
  { id: 'nz', area: 'oc', name: 'New Zealand Mountains', lat: -44.0, lon: 170.1 },
  { id: 'antarctica', area: 'ice', name: 'Antarctica', lat: -64.8, lon: -62.8 },
  { id: 'southpole', area: 'ice', name: 'South Pole', lat: -89.99, lon: 0 },
  { id: 'arctic', area: 'ice', name: 'Arctic Sea Ice', lat: 82.0, lon: -30.0 },
  { id: 'moon', area: 'space', name: 'The Moon', space: true },
  { id: 'mars', area: 'space', name: 'Mars', space: true, yaw: 58, credit: 'NASA/JPL-Caltech/MSSS, Kevin M. Gill · Wikimedia Commons (CC BY 2.0)' },
];
