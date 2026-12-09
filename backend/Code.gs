/**
 * Save the Song – receives orders from the order form (order/index.html).
 * Each order becomes a folder in your Google Drive with order.json, photo.jpg,
 * the song (if they uploaded their own) and contact.txt, and you get an email.
 * The couple gets a short "we received it" email with the payment link.
 *
 * Setup: see backend/README.md (5 minutes, once).
 */
const SETTINGS = {
  folderName: 'Save the Song – παραγγελίες',
  checkout: 'https://whop.com/checkout/plan_81P2uuHvLbzzo',   // Whop checkout link for Basic (same as in order/index.html)
  brand: 'Save the Song by Skout Studio'
};

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const o = d.order || {};
    const names = (o.names || []).join(' & ');
    const stamp = Utilities.formatDate(new Date(), 'Europe/Athens', 'yyyy-MM-dd HHmm');
    const folder = rootFolder_().createFolder(stamp + ' ' + (o.slug || 'order'));

    folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.photo), 'image/jpeg', 'photo.jpg'));
    if (d.song) {
      folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.song), d.songType || 'audio/mpeg', d.songName || 'song.mp3'));
    }
    folder.createFile('order.json', JSON.stringify(o, null, 2), 'application/json');
    const c = d.contact || {};
    folder.createFile('contact.txt', [
      'Email: ' + (c.email || ''), 'Τηλέφωνο: ' + (c.phone || ''), 'Σημειώσεις: ' + (c.notes || ''),
      'Γλώσσα φόρμας: ' + (c.ui || ''), 'Ημερομηνία παραγγελίας: ' + stamp
    ].join('\n'), 'text/plain');

    // to you
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
      'Νέα παραγγελία: ' + names + ' (' + o.date + ', ' + o.place + ')',
      'Νέα παραγγελία Save the Song\n\n' +
      'Ζευγάρι: ' + names + '\nΗμερομηνία: ' + o.date + '\nΤόπος: ' + o.place + '\nΓλώσσα: ' + o.lang +
      '\nΠαλέτα: ' + o.palette + ' (' + o.cover_style + ')\nΤραγούδι: ' + (d.song ? 'δική τους ηχογράφηση' : o.song) +
      '\nEmail: ' + c.email + '\nΤηλέφωνο: ' + (c.phone || '-') + '\nΣημειώσεις: ' + (c.notes || '-') +
      '\n\nΦάκελος: ' + folder.getUrl() +
      '\n\nΈλεγξε στο Whop ότι έγινε η πληρωμή από αυτό το email πριν φτιάξεις τη σελίδα.');

    // to the couple
    if (c.email) {
      const el = (c.ui || o.lang) === 'el';
      MailApp.sendEmail(c.email,
        el ? 'Λάβαμε τα στοιχεία σας · Save the Song' : 'We have your details · Save the Song',
        el ? ('Γεια σας ' + names + '!\n\nΛάβαμε τα στοιχεία για τη σελίδα σας. ' +
              (SETTINGS.checkout ? 'Αν δεν ολοκληρώσατε την πληρωμή, μπορείτε να το κάνετε εδώ:\n' + SETTINGS.checkout + '\n\n' : '\n') +
              'Μόλις ολοκληρωθεί η πληρωμή, θα σας στείλουμε το λινκ σας μέσα σε 48 ώρες.\n\nΜε αγάπη,\n' + SETTINGS.brand)
           : ('Hi ' + names + '!\n\nWe have received the details for your page. ' +
              (SETTINGS.checkout ? 'If you have not completed the payment yet, you can do it here:\n' + SETTINGS.checkout + '\n\n' : '\n') +
              'Once the payment is done, we will send you your link within 48 hours.\n\nWith love,\n' + SETTINGS.brand),
        { name: SETTINGS.brand });
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function rootFolder_() {
  const it = DriveApp.getFoldersByName(SETTINGS.folderName);
  return it.hasNext() ? it.next() : DriveApp.createFolder(SETTINGS.folderName);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Run this once from the editor to grant Drive + Gmail permissions. */
function authorize() {
  rootFolder_();
  MailApp.getRemainingDailyQuota();
}
