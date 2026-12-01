/* Lesson pages (students, pieces, practice library) sync through /studio/api/lessons/
   (see ../sync.js). */
import { createSync } from '../sync.js';

const sync = createSync('/studio/api/lessons/', 'lessons.sync', ['students', 'pieces', 'library']);
export const getStatus = sync.getStatus;
export const onStatus = sync.onStatus;
export const onPulled = sync.onPulled;
export const soon = sync.soon;
export const syncNow = sync.syncNow;
export const start = sync.start;
