/* The "Email them" link for an approved beta tester: Gmail's compose window, in a new tab, with
   the address, subject and words filled in. Kyle's mail is Gmail (it sends as the site's
   address), and a mailto: link did nothing on a PC with no mail app set up. */

export const SUBJECT = 'You\u2019re in the Song Burner beta';
export const BODY = 'You\u2019re in! Open https://mrwashburnmusic.com/songburner/ and press Sign in with this email address.';

export function inviteLink(email) {
  const q = new URLSearchParams({ view: 'cm', fs: '1', to: email, su: SUBJECT, body: BODY });
  return 'https://mail.google.com/mail/?' + q.toString().replace(/\+/g, '%20');
}
