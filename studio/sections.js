/* The studio's sections: every app and tool, grouped by what it's for. The hub (/studio/)
   shows them, and every tool's page has its section's bar at the top (nav.js). A tool lives at
   /studio/<id>/. An app is a page of the site itself: img is its icon, or icon an emoji.
   was: a section's old ids, so old links to /studio/#<old id> still open on it. */
export const SECTIONS = [
  {
    id: 'musician-maker', name: 'Musician Maker', tint: '#5E7D4F',
    apps: [{ name: 'Musician Maker', href: '/musician-maker/', img: '/musician-maker/icon.svg' }],
    tools: [
      { id: 'games', name: 'Game workshop', icon: '🎮' },
      { id: 'groove', name: 'Groove Lab', icon: '🥁' },
      { id: 'shop', name: 'Avatar shop', icon: '🛍️' },
    ],
  },
  {
    id: 'teaching', name: 'Teaching', tint: '#B4853A',
    apps: [
      { name: 'Class', href: '/class/', img: '/class/icons/icon-192.png' },
      { name: 'Planner', href: '/class/#/plan', icon: '🗓️' },
    ],
    tools: [
      { id: 'lessons', name: 'Lesson pages', icon: '📒' },
      { id: 'pictures', name: 'Picture library', icon: '🖼️' },
    ],
  },
  {
    id: 'recording', name: 'Recording', tint: '#C46A5A',
    tools: [
      { id: 'record', name: 'Recorder', icon: '🎙️' },
      { id: 'sounds', name: 'Sounds', icon: '🔊' },
    ],
  },
  {
    id: 'songburner', name: 'Song Burner', tint: '#C8582E',
    apps: [{ name: 'Song Burner', href: '/songburner/', img: '/songburner/icons/icon-192.png' }],
    tools: [{ id: 'songburner', name: 'Testers and defaults', icon: '👥' }],
  },
  {
    id: 'homepage', name: 'Homepage', tint: '#4A7896', was: ['website'],
    apps: [{ name: 'mrwashburnmusic.com', href: '/', img: '/assets/logo/option-f-notes-badge-icon.svg' }],
    tools: [
      { id: 'home', name: 'Homepage', icon: '🏠' },
      { id: 'news', name: 'News posts', icon: '📰' },
      { id: 'help', name: 'Help', icon: '❓' },
      { id: 'donate', name: 'Donation Station', icon: '🫙' },
      { id: 'fresh', name: 'New and updated', icon: '✨' },
    ],
  },
  {
    id: 'song-videos', name: 'Song Videos', tint: '#7A5C99',
    apps: [{ name: 'Song Videos', href: '/videos/', icon: '📺' }],
    tools: [
      { id: 'videos', name: 'Video editor', icon: '🎞️' },
      { id: 'cues', name: 'Video cue sheets', icon: '🎬' },
    ],
  },
  {
    id: 'radio', name: 'Radio', tint: '#3F8A82',
    apps: [{ name: 'Radio', href: '/radio/', icon: '📻' }],
    tools: [{ id: 'radio', name: 'Radio stations', icon: '📡' }],
  },
  {
    id: 'library', name: 'Music Library', tint: '#2F6B5A',
    apps: [{ name: 'Music Library', href: '/library/', icon: '🎧' }],
    tools: [{ id: 'library', name: 'Library recordings', icon: '💿' }],
  },
  {
    id: 'notation', name: 'Notation Station', tint: '#35618E',
    apps: [{ name: 'Notation Station', href: '/notation/', icon: '🎼' }],
    tools: [{ id: 'notation', name: 'Mr. Washburn Notation Station', icon: '🎼' }],
  },
  {
    id: 'oldtime', name: 'Old Time Corner', tint: '#8A5A33',
    apps: [{ name: 'Old Time Corner', href: '/oldtime/', icon: '🪕' }],
    tools: [{ id: 'oldtime', name: 'Old time tunes', icon: '🎻' }],
  },
  {
    id: 'courses', name: 'Courses', tint: '#C4552D',
    apps: [{ name: 'Courses', href: '/courses/', icon: '🎸' }],
    tools: [{ id: 'courses', name: 'Course maps', icon: '🗺️' }],
  },
  {
    id: 'museum', name: 'Instrument Museum', tint: '#8A6A4F',
    apps: [{ name: 'Instrument Museum', href: '/museum/', icon: '🏛️' }],
    tools: [{ id: 'museum', name: 'Museum words', icon: '✏️' }],
  },
  {
    id: 'hall-of-fame', name: 'Hall of Fame', tint: '#A8822E',
    apps: [{ name: 'Hall of Fame', href: '/hall-of-fame/', icon: '🏆' }],
    tools: [{ id: 'fame', name: 'Hall of Fame', icon: '🏅' }],
  },
  {
    id: 'site-games', name: 'Games', tint: '#6B4FA8',
    apps: [{ name: 'Games', href: '/games/', icon: '🎮' }],
    tools: [{ id: 'game-options', name: 'Game options', icon: '🎛️' }, { id: 'scores', name: 'Leaderboards', icon: '🏆' }, { id: 'tunes', name: 'Name That Tune', icon: '🎵' }],
  },
  {
    id: 'email', name: 'Email', tint: '#A15C7A',
    tools: [{ id: 'bulletin', name: 'Email bulletin', icon: '✉️' }],
  },
  {
    id: 'feedback', name: 'Feedback', tint: '#6B7F3A',
    tools: [{ id: 'feedback', name: 'Feedback inbox', icon: '💬' }],
  },
  {
    id: 'numbers', name: 'Numbers', tint: '#4A6E8A',
    tools: [{ id: 'stats', name: 'Site numbers', icon: '📈' }],
  },
];

/* Page feedback comes from these parts of the site (feedbackPage in worker/index.js): a
   section's id, or 'other'. */
export const FEEDBACK_PARTS = ['homepage', 'musician-maker', 'song-videos', 'radio', 'museum', 'oldtime', 'courses', 'notation', 'songburner', 'teaching', 'site-games', 'other'];
export const partName = (id) => SECTIONS.find((s) => s.id === id)?.name || 'Other pages';

export const toolHref = (t) => `/studio/${t.id}/`;
export const LOGO = '/assets/logo/option-f-notes-badge-icon.svg';
