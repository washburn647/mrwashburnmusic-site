/* Where things live on the site. The offline copy (tools/build_offline_lessons.py)
   swaps this file for one with paths next to the HTML files. */

export const OSMD_SRC = '/lesson/vendor/opensheetmusicdisplay.min.js';
export const QR_SRC = '/lesson/vendor/qrcode.js';
export const LOGO = '/assets/logo/option-f-notes-badge-icon.svg';
/* Copy link points here; Open page opens LOCAL_PAGE. */
export const LESSON_PAGE = `${location.origin}/lesson/`;
export const LOCAL_PAGE = '/lesson/';
/* Mr. Washburn's faces beside the note cards (coach.js). */
export const FACES = '/lesson/faces/';
export const VEXFLOW_SRC = '/assets/vendor/vexflow/vexflow-bravura.js';
/* Where locked student pages live (worker/index.js); null when there is no site. */
export const API = '';
