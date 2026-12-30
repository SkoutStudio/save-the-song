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
  brand: 'Save the Song by Skout Studio',
  notify: 'info@skoutstudio.gr',                   // new orders and reminder reports go here; couples' replies too
  // reminders to couples who filled in the form but did not pay (see remindUnpaid below)
  whopProduct: 'prod_RU0GhC1nDH8x7',              // the Whop product of the checkout link
  remindAfterHours: 24,                            // first and only reminder, this long after the order
  price: 19, offerEnds: '2027-01-31T23:59:59+02:00' // launch price and its end, as on the site
};

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.lead) return saveLead_(d.lead);
    const o = d.order || {};
    const names = (o.names || []).join(' & ');
    const stamp = Utilities.formatDate(new Date(), 'Europe/Athens', 'yyyy-MM-dd HHmm');
    const folder = rootFolder_().createFolder(stamp + ' ' + (o.slug || 'order'));

    folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.photo), 'image/jpeg', 'photo.jpg'));
    if (d.song) {
      folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.song), d.songType || 'audio/mpeg', d.songName || 'song.mp3'));
    }
    forgetLead_((d.contact || {}).email);
    folder.createFile('order.json', JSON.stringify(o, null, 2), 'application/json');
    const c = d.contact || {};
    folder.createFile('contact.txt', [
      'Email: ' + (c.email || ''), 'Τηλέφωνο: ' + (c.phone || ''), 'Σημειώσεις: ' + (c.notes || ''),
      'Γλώσσα φόρμας: ' + (c.ui || ''), 'Ημερομηνία παραγγελίας: ' + stamp
    ].join('\n'), 'text/plain');

    // to you
    send_(SETTINGS.notify,
      'Νέα παραγγελία: ' + names + ' (' + o.date + ', ' + o.place + ')',
      'Νέα παραγγελία Save the Song\n\n' +
      'Ζευγάρι: ' + names + '\nΗμερομηνία: ' + o.date + '\nΤόπος: ' + o.place + '\nΓλώσσα: ' + o.lang +
      '\nΠαλέτα: ' + o.palette + ' (' + o.cover_style + ')\nΤραγούδι: ' + (d.song ? 'δική τους ηχογράφηση' : o.song) +
      (o.affiliate ? '\nΣυνεργάτης (Whop affiliate): ' + o.affiliate : '') + (o.ref ? '\nΠηγή (ref): ' + o.ref : '') +
      '\nEmail: ' + c.email + '\nΤηλέφωνο: ' + (c.phone || '-') + '\nΣημειώσεις: ' + (c.notes || '-') +
      '\n\nΦάκελος: ' + folder.getUrl() +
      '\n\nΈλεγξε στο Whop ότι έγινε η πληρωμή από αυτό το email πριν φτιάξεις τη σελίδα.');

    // to the couple
    if (c.email) {
      const el = (c.ui || o.lang) === 'el';
      send_(c.email,
        el ? 'Λάβαμε τα στοιχεία σας · Save the Song' : 'We have your details · Save the Song',
        el ? ('Γεια σας ' + names + '!\n\nΛάβαμε τα στοιχεία για τη σελίδα σας. ' +
              (SETTINGS.checkout ? 'Αν δεν ολοκληρώσατε την πληρωμή, μπορείτε να το κάνετε εδώ:\n' + checkoutFor_(o) + '\n\n' : '\n') +
              'Μόλις ολοκληρωθεί η πληρωμή, θα σας στείλουμε το λινκ σας μέσα σε 24 ώρες.\n\nΜε αγάπη,\n' + SETTINGS.brand)
           : ('Hi ' + names + '!\n\nWe have received the details for your page. ' +
              (SETTINGS.checkout ? 'If you have not completed the payment yet, you can do it here:\n' + checkoutFor_(o) + '\n\n' : '\n') +
              'Once the payment is done, we will send you your link within 24 hours.\n\nWith love,\n' + SETTINGS.brand),
        { name: SETTINGS.brand, replyTo: SETTINGS.notify });
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/** Sends from info@ (SETTINGS.notify) when it is set up in Gmail as "Send mail as"; otherwise from this account. */
function send_(to, subject, body, opts) {
  opts = Object.assign({ name: SETTINGS.brand }, opts || {});
  try { if (GmailApp.getAliases().indexOf(SETTINGS.notify) >= 0) { opts.from = SETTINGS.notify; return GmailApp.sendEmail(to, subject, body, opts); } } catch (e) {}
  return MailApp.sendEmail(to, subject, body, opts);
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
  MailApp.getRemainingDailyQuota(); GmailApp.getAliases();
}

/* ── Reminders for unpaid orders ────────────────────────────────────────────────
 * Once an hour: every order older than 24 hours (and younger than 14 days) whose email has no paid
 * payment on Whop gets ONE friendly reminder with the payment link; you get a copy.
 * Setup (once): Project Settings → Script properties → add WHOP_API_KEY = your Whop API key,
 * then run installReminders from the editor. Run remindUnpaid by hand to test it right away.
 */
function installReminders() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'remindUnpaid').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('remindUnpaid').timeBased().everyHours(1).create();
  remindUnpaid();
}

function remindUnpaid() {
  remindLeads_();
  const key = PropertiesService.getScriptProperties().getProperty('WHOP_API_KEY');
  if (!key) throw new Error('Add WHOP_API_KEY in Project Settings → Script properties');
  const paid = paidEmails_(key);
  const now = Date.now(), folders = rootFolder_().getFolders(), sent = [];
  while (folders.hasNext()) {
    const f = folders.next();
    if (f.getName() === LEADS_) continue;
    const hours = (now - f.getDateCreated().getTime()) / 36e5;
    if (hours < SETTINGS.remindAfterHours || hours > 24 * 14) continue;
    if (f.getFilesByName('reminded.txt').hasNext() || f.getFilesByName('paid.txt').hasNext()) continue;
    const contact = text_(f, 'contact.txt');
    const email = ((contact.match(/^Email: *(\S+)/m) || [])[1] || '').toLowerCase();
    if (!email) continue;
    if (paid.has(email)) { f.createFile('paid.txt', 'Πληρώθηκε (Whop) · ' + new Date().toISOString()); continue; }
    let o = {}; try { o = JSON.parse(text_(f, 'order.json') || '{}'); } catch (e) {}
    const el = ((contact.match(/^Γλώσσα φόρμας: *(\w+)/m) || [])[1] || o.lang) === 'el';
    send_(email, el ? 'Η σελίδα σας σας περιμένει · Save the Song' : 'Your page is waiting · Save the Song',
      reminderText_(el, (o.names || []).join(' & '), o), { name: SETTINGS.brand, replyTo: SETTINGS.notify });
    f.createFile('reminded.txt', 'Υπενθύμιση πληρωμής στάλθηκε · ' + new Date().toISOString());
    sent.push(((o.names || []).join(' & ') || f.getName()) + ' <' + email + '>');
  }
  if (sent.length) send_(SETTINGS.notify, 'Υπενθυμίσεις πληρωμής: ' + sent.length,
    'Στάλθηκε υπενθύμιση πληρωμής σε:\n\n' + sent.join('\n'));
}

/* ── Couples who wrote their email in step 1 but never sent the form ──────────────
 * Each one is a small file in the "_ξεκίνησαν" folder (inside the orders folder). If no order comes
 * from that email within 24 hours, they get ONE email with a link back to the form (their details and
 * photo are still on their phone). Runs together with remindUnpaid, no extra setup.
 */
const LEADS_ = '_ξεκίνησαν';
function leadsFolder_() {
  const root = rootFolder_(), it = root.getFoldersByName(LEADS_);
  return it.hasNext() ? it.next() : root.createFolder(LEADS_);
}
function leadName_(email) { return String(email || '').trim().toLowerCase().replace(/[^\w@.+-]/g, '_').slice(0, 120) + '.json'; }
function saveLead_(l) {
  const email = String(l.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json_({ ok: false });
  const f = leadsFolder_(), name = leadName_(email);
  if (f.getFilesByName(name).hasNext()) return json_({ ok: true });
  f.createFile(name, JSON.stringify({ email: email, names: (l.names || []).slice(0, 2).map(x => String(x).slice(0, 60)),
    date: String(l.date || '').slice(0, 10), place: String(l.place || '').slice(0, 80), ui: l.ui === 'en' ? 'en' : 'el', at: new Date().toISOString() }), 'application/json');
  return json_({ ok: true });
}
function forgetLead_(email) {
  if (!email) return;
  const it = leadsFolder_().getFilesByName(leadName_(email));
  while (it.hasNext()) it.next().setTrashed(true);
}
function remindLeads_() {
  const now = Date.now(), files = leadsFolder_().getFiles(), sent = [];
  while (files.hasNext()) {
    const f = files.next();
    let l = {}; try { l = JSON.parse(f.getBlob().getDataAsString()); } catch (e) { continue; }
    const hours = (now - new Date(l.at || f.getDateCreated()).getTime()) / 36e5;
    if (hours > 24 * 14) { f.setTrashed(true); continue; }
    if (hours < SETTINGS.remindAfterHours || l.reminded) continue;
    const el = l.ui !== 'en', names = (l.names || []).filter(String).join(' & ');
    const link = 'https://savethesong.com/order/?utm_source=reminder';
    send_(l.email, el ? 'Η σελίδα σας σας περιμένει · Save the Song' : 'Your page is waiting · Save the Song',
      el ? 'Γεια σας' + (names ? ', ' + names : '') + '!\n\nΞεκινήσατε να φτιάχνετε το save the date σας. Τα στοιχεία και η φωτογραφία σας είναι αποθηκευμένα στο κινητό σας, συνεχίστε από εκεί που μείνατε:\n' + link +
           '\n\nΑν κάτι σας δυσκόλεψε, απαντήστε σε αυτό το email ή στείλτε μας στο Instagram @skoutstudio και το φτιάχνουμε μαζί.\n\nΜε αγάπη,\n' + SETTINGS.brand
         : 'Hi' + (names ? ' ' + names : '') + '!\n\nYou started making your save the date. Your details and photo are saved on your phone, so pick up where you left off:\n' + link +
           '\n\nIf anything was unclear, reply to this email or message us on Instagram @skoutstudio and we will do it together.\n\nWith love,\n' + SETTINGS.brand,
      { name: SETTINGS.brand, replyTo: SETTINGS.notify });
    l.reminded = new Date().toISOString(); f.setContent(JSON.stringify(l));
    sent.push((names || '-') + ' <' + l.email + '>');
  }
  if (sent.length) send_(SETTINGS.notify, 'Υπενθυμίσεις σε όσους σταμάτησαν στη μέση: ' + sent.length,
    'Στάλθηκε υπενθύμιση (δεν έστειλαν τη φόρμα) σε:\n\n' + sent.join('\n'));
}

function reminderText_(el, names, o) {
  o = o || {};
  const offer = Date.now() < new Date(SETTINGS.offerEnds).getTime();
  const end = Utilities.formatDate(new Date(SETTINGS.offerEnds), 'Europe/Athens', 'dd/MM');
  return el
    ? 'Γεια σας' + (names ? ', ' + names : '') + '!\n\n' +
      'Τα στοιχεία της σελίδας σας είναι αποθηκευμένα. Λείπει μόνο η πληρωμή για να την ετοιμάσουμε:\n' + checkoutFor_(o) + '\n\n' +
      (offer ? 'Η τιμή εκκίνησης ' + SETTINGS.price + ' € + ΦΠΑ ισχύει έως ' + end + '.\n\n' : '') +
      'Μόλις ολοκληρωθεί η πληρωμή, θα έχετε το λινκ σας μέσα σε 24 ώρες.\n' +
      'Αν έχετε ήδη πληρώσει, αγνοήστε αυτό το μήνυμα.\n\nΜε αγάπη,\n' + SETTINGS.brand
    : 'Hi' + (names ? ' ' + names : '') + '!\n\n' +
      'Your page details are saved. Only the payment is missing for us to make it:\n' + checkoutFor_(o) + '\n\n' +
      (offer ? 'The launch price of €' + SETTINGS.price + ' + VAT is valid until ' + end + '.\n\n' : '') +
      'Once the payment is done, you will have your link within 24 hours.\n' +
      'If you have already paid, please ignore this message.\n\nWith love,\n' + SETTINGS.brand;
}

function paidEmails_(key) {
  const out = new Set();
  let after = '';
  for (let page = 0; page < 20; page++) {
    const r = UrlFetchApp.fetch('https://api.whop.com/api/v1/payments?first=100&product_ids=' + SETTINGS.whopProduct + (after ? '&after=' + encodeURIComponent(after) : ''),
      { headers: { Authorization: 'Bearer ' + key }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('Whop ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
    const d = JSON.parse(r.getContentText());
    (d.data || []).forEach(p => { if ((p.status === 'paid' || p.paid_at) && p.customer_email) out.add(String(p.customer_email).toLowerCase()); });
    if (!d.page_info || !d.page_info.has_next_page) break;
    after = d.page_info.end_cursor;
  }
  return out;
}

function text_(folder, name) {
  const it = folder.getFilesByName(name);
  return it.hasNext() ? it.next().getBlob().getDataAsString('UTF-8') : '';
}

// the checkout link, with the creator who sent them (Whop affiliate ?a=) when there is one
function checkoutFor_(o) {
  return SETTINGS.checkout + (o && o.affiliate ? (SETTINGS.checkout.indexOf('?') < 0 ? '?' : '&') + 'a=' + encodeURIComponent(o.affiliate) : '');
}
