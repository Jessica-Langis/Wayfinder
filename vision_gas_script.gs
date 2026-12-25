// ═══════════════════════════════════════════════════════════════
//  WAYFINDER — VISION BOARD SCRIPT
//
//  Saves vision board pictures into a Google Drive folder (one
//  subfolder per board) and their captions and notes into a Google
//  Sheet. Wayfinder talks to it from Basecamp → Vision board.
//
//  This file lives in a public GitHub repo, so the real folder ID,
//  sheet ID, client ID and email list are NOT written here. They go in
//  this project's Script Properties instead.
//
//  First-time setup
//    1. Open the Google Sheet → Extensions → Apps Script. Delete what's
//       in Code.gs and paste this whole file in. Save.
//    2. Project Settings (gear icon) → Script Properties → Add:
//         FOLDER_ID       the Drive folder's ID (the part of its link
//                         after /folders/, without any ?… on the end)
//         CLIENT_ID       a Google Sign-In OAuth client ID (an existing one, such as another app's
//                         works). In Google Cloud Console → APIs &
//                         Services → Credentials → that client → add
//                         Wayfinder's site to Authorized JavaScript
//                         origins, e.g. https://<you>.github.io
//         ALLOWED_EMAILS  comma-separated Google accounts allowed in
//         SHEET_ID        optional. Only needed if this script is NOT
//                         opened from the sheet itself (step 1).
//    3. Deploy → New deployment → type: Web app
//         Execute as:      Me
//         Who has access:  Anyone
//       Authorize when asked (it needs your Drive, Sheets, and to reach
//       Google to check sign-ins). Copy the web app URL ending in /exec.
//    4. In Wayfinder: Basecamp → Vision board → paste the URL → Connect
//       → Sign in with Google.
//
//  "Anyone" only means the URL answers without a Google session cookie,
//  which is what lets your phone reach it. Nothing is read or written
//  without signing in: the script checks the Google sign-in with Google,
//  requires it to be issued for CLIENT_ID (so a sign-in made for another
//  site can't be reused here) and the email to be on ALLOWED_EMAILS, then
//  gives that device a session for SESSION_DAYS days. Sessions live in a
//  Sessions tab, stored as a hash rather than the token itself. Delete a
//  row there to sign a device out. Taking an email off ALLOWED_EMAILS
//  locks it out right away, sessions included. Pictures are only served
//  from inside FOLDER_ID.
//
//  After changing this file: Deploy → Manage deployments → edit (pencil)
//  → Version: New version → Deploy. The URL stays the same.
//
//  Tabs (created automatically, with a header row; columns are matched
//  by header text, so you can reorder or add your own columns):
//    Boards   ID, Name, Order, Folder ID, Created
//    Pins     ID, Board, Caption, Note, Link, Status, Order, File ID,
//             Created, Updated
//  Status is one of: idea, planned, done.
//    Sessions Token Hash, Email, Issued, Expires
// ═══════════════════════════════════════════════════════════════

var SESSION_DAYS = 30;

var TABLES = {
  Boards: { id: 'ID', name: 'Name', order: 'Order', folderId: 'Folder ID', created: 'Created' },
  Pins: {
    id: 'ID', board: 'Board', caption: 'Caption', note: 'Note', link: 'Link', status: 'Status',
    order: 'Order', fileId: 'File ID', created: 'Created', updated: 'Updated'
  },
  Sessions: { id: 'Token Hash', email: 'Email', issued: 'Issued', expires: 'Expires' }
};
var NUMERIC = { order: true };
var STATUSES = ['idea', 'planned', 'done'];
var MAX_IMAGE_BYTES = 8 * 1024 * 1024;

// ── entry points ───────────────────────────────────────────────
function doGet() {
  return ContentService.createTextOutput('Wayfinder vision board script is running.');
}

function doPost(e) {
  var out;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var cfg = config_();
    if (req.action === 'config') {
      // Public on purpose: a client ID isn't a secret, and the page needs
      // it to show the Google sign-in button.
      out = { clientId: cfg.CLIENT_ID };
    } else if (req.action === 'signin') {
      out = signIn_(cfg, String(req.idToken || ''));
    } else {
      var email = checkSession_(cfg, String(req.session || ''));
      if (!email) throw new Error('signed out');
      if (req.action === 'signout') out = signOut_(cfg, String(req.session || ''));
      else out = route_(req, cfg);
      out.email = email;
    }
    out.ok = true;
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function route_(req, cfg) {
  switch (req.action) {
    case 'ping':   return { folder: root_(cfg).getName() };
    case 'list':   return list_(cfg);
    case 'images': return images_(cfg, req.fileIds);
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    switch (req.action) {
      case 'saveBoard':   saveBoard_(cfg, req.board); break;
      case 'deleteBoard': deleteBoard_(cfg, String(req.id || '')); break;
      case 'savePin':     savePin_(cfg, req.pin, req.image); break;
      case 'deletePin':   deletePin_(cfg, String(req.id || '')); break;
      case 'reorder':     reorder_(cfg, req.items); break;
      default: throw new Error('unknown action');
    }
  } finally {
    lock.releaseLock();
  }
  return list_(cfg);
}

// ── config ─────────────────────────────────────────────────────
function config_() {
  var p = PropertiesService.getScriptProperties().getProperties();
  var missing = ['FOLDER_ID', 'CLIENT_ID', 'ALLOWED_EMAILS'].filter(function (k) { return !String(p[k] || '').trim(); });
  if (missing.length) throw new Error('script not set up: add ' + missing.join(', ') + ' in Script Properties');
  p.CLIENT_ID = String(p.CLIENT_ID).trim();
  p.allowed = String(p.ALLOWED_EMAILS).split(',')
    .map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
  return p;
}

// ── sign-in ────────────────────────────────────────────────────
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function signIn_(cfg, idToken) {
  if (!idToken) throw new Error('no sign-in');
  // Google checks the token's signature and expiry; we check the rest.
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true });
  var info = {};
  try { info = JSON.parse(res.getContentText()); } catch (e) {}
  if (res.getResponseCode() !== 200 || info.error || info.error_description) throw new Error('sign-in not valid');
  if (info.aud !== cfg.CLIENT_ID) throw new Error('wrong app');
  if (info.iss !== 'accounts.google.com' && info.iss !== 'https://accounts.google.com') throw new Error('sign-in not valid');
  var email = String(info.email || '').toLowerCase();
  if (String(info.email_verified) !== 'true' || cfg.allowed.indexOf(email) < 0) throw new Error('not allowed: ' + email);

  var token = Utilities.getUuid() + Utilities.getUuid();
  var now = new Date(), expires = new Date(now.getTime() + SESSION_DAYS * 864e5);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var t = table_(cfg, 'Sessions');
    // Tidy up expired sessions while we're here.
    rows_(t).filter(function (s) { return !(new Date(s.expires) > now); })
      .map(function (s) { return s._row; }).sort(function (a, b) { return b - a; })
      .forEach(function (r) { t.sh.deleteRow(r); });
    write_(t, { id: hash_(token), email: email, issued: now.toISOString(), expires: expires.toISOString() });
  } finally {
    lock.releaseLock();
  }
  return { session: token, email: email, expires: expires.toISOString(), folder: root_(cfg).getName() };
}

// The email for a live session, or null. Still checks ALLOWED_EMAILS, so
// taking someone off the list locks them out without waiting for expiry.
function checkSession_(cfg, token) {
  if (!token) return null;
  var s = find_(table_(cfg, 'Sessions'), hash_(token));
  if (!s || !(new Date(s.expires) > new Date())) return null;
  return cfg.allowed.indexOf(String(s.email).toLowerCase()) >= 0 ? s.email : null;
}

function signOut_(cfg, token) {
  var t = table_(cfg, 'Sessions');
  var s = find_(t, hash_(token));
  if (s) t.sh.deleteRow(s._row);
  return {};
}

function spreadsheet_(cfg) {
  var ss = cfg.SHEET_ID ? SpreadsheetApp.openById(cfg.SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('no sheet: open this script from the sheet, or add SHEET_ID in Script Properties');
  return ss;
}

function root_(cfg) { return DriveApp.getFolderById(cfg.FOLDER_ID); }

// ── sheet tables ───────────────────────────────────────────────
function table_(cfg, name) {
  var ss = spreadsheet_(cfg);
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  var fields = TABLES[name];
  var lastCol = Math.max(sh.getLastColumn(), 1);
  var header = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
  if (header.length === 1 && header[0] === '') header = [];
  var cols = {};
  for (var key in fields) {
    var idx = -1;
    for (var i = 0; i < header.length; i++) if (header[i].toLowerCase() === fields[key].toLowerCase()) { idx = i; break; }
    if (idx === -1) {
      header.push(fields[key]);
      idx = header.length - 1;
      sh.getRange(1, idx + 1).setValue(fields[key]).setFontWeight('bold');
    }
    cols[key] = idx;
  }
  if (sh.getFrozenRows() < 1) sh.setFrozenRows(1);
  return { sh: sh, cols: cols, width: header.length };
}

function rows_(t) {
  var n = t.sh.getLastRow() - 1;
  if (n < 1) return [];
  var values = t.sh.getRange(2, 1, n, t.width).getValues();
  var out = [];
  for (var r = 0; r < values.length; r++) {
    var o = { _row: r + 2 };
    for (var key in t.cols) {
      var v = values[r][t.cols[key]];
      if (v instanceof Date) v = v.toISOString();
      o[key] = NUMERIC[key] ? (Number(v) || 0) : String(v == null ? '' : v);
    }
    if (o.id) out.push(o);
  }
  return out;
}

function find_(t, id) {
  var all = rows_(t);
  for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
  return null;
}

// A leading apostrophe keeps Sheets from reading text as a formula,
// date or number. It isn't shown in the cell or returned by getValues.
function cell_(key, v) {
  if (v == null) return '';
  if (NUMERIC[key]) return Number(v) || 0;
  v = String(v);
  return v === '' ? '' : "'" + v;
}

function write_(t, obj) {
  var existing = obj.id ? find_(t, obj.id) : null;
  var rowNum = existing ? existing._row : t.sh.getLastRow() + 1;
  var range = t.sh.getRange(rowNum, 1, 1, t.width);
  var row = existing ? range.getValues()[0] : new Array(t.width).fill('');
  for (var key in t.cols) if (key in obj) row[t.cols[key]] = cell_(key, obj[key]);
  range.setValues([row]);
}

function clip_(v, n) { return String(v == null ? '' : v).slice(0, n); }
function newId_(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
function now_() { return new Date().toISOString(); }

function list_(cfg) {
  var strip = function (o) { delete o._row; return o; };
  return {
    boards: rows_(table_(cfg, 'Boards')).map(strip),
    pins: rows_(table_(cfg, 'Pins')).map(strip)
  };
}

// ── Drive ──────────────────────────────────────────────────────
function boardFolder_(cfg, board) {
  if (board.folderId) {
    try {
      var f = DriveApp.getFolderById(board.folderId);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }
  var made = root_(cfg).createFolder(board.name || 'Board');
  board.folderId = made.getId();
  write_(table_(cfg, 'Boards'), { id: board.id, folderId: board.folderId });
  return made;
}

// Only hand back files that live in the vision board folder or one of
// its board subfolders, never anything else in Drive.
function inVisionFolder_(cfg, file) {
  var parents = file.getParents();
  while (parents.hasNext()) {
    var p = parents.next();
    if (p.getId() === cfg.FOLDER_ID) return true;
    var up = p.getParents();
    while (up.hasNext()) if (up.next().getId() === cfg.FOLDER_ID) return true;
  }
  return false;
}

function trashFile_(cfg, fileId) {
  if (!fileId) return;
  try {
    var f = DriveApp.getFileById(fileId);
    if (inVisionFolder_(cfg, f)) f.setTrashed(true);
  } catch (e) {}
}

function images_(cfg, ids) {
  var out = {};
  (ids || []).slice(0, 6).forEach(function (id) {
    try {
      var f = DriveApp.getFileById(String(id));
      if (!inVisionFolder_(cfg, f)) return;
      var b = f.getBlob();
      out[id] = { mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
    } catch (e) {}
  });
  return { images: out };
}

// ── boards ─────────────────────────────────────────────────────
function saveBoard_(cfg, b) {
  if (!b || !String(b.name || '').trim()) throw new Error('board needs a name');
  var t = table_(cfg, 'Boards');
  var existing = b.id ? find_(t, String(b.id)) : null;
  var board = {
    id: existing ? existing.id : (String(b.id || '') || newId_('b')),
    name: clip_(String(b.name).trim(), 40),
    order: b.order != null ? Number(b.order) : (existing ? existing.order : Date.now())
  };
  if (!existing) board.created = now_();
  write_(t, board);
  if (existing && existing.folderId && existing.name !== board.name) {
    try { DriveApp.getFolderById(existing.folderId).setName(board.name); } catch (e) {}
  }
}

function deleteBoard_(cfg, id) {
  var bt = table_(cfg, 'Boards');
  var board = find_(bt, id);
  if (!board) return;
  var pt = table_(cfg, 'Pins');
  var pins = rows_(pt).filter(function (p) { return p.board === id; });
  pins.forEach(function (p) { trashFile_(cfg, p.fileId); });
  pins.map(function (p) { return p._row; }).sort(function (a, b) { return b - a; })
    .forEach(function (r) { pt.sh.deleteRow(r); });
  if (board.folderId) {
    try {
      var f = DriveApp.getFolderById(board.folderId);
      if (!f.getFiles().hasNext() && !f.getFolders().hasNext()) f.setTrashed(true);
    } catch (e) {}
  }
  bt.sh.deleteRow(find_(bt, id)._row);
}

// ── pins ───────────────────────────────────────────────────────
function savePin_(cfg, p, image) {
  if (!p) throw new Error('missing pin');
  var bt = table_(cfg, 'Boards');
  var board = find_(bt, String(p.board || ''));
  if (!board) throw new Error('that board is gone');
  var pt = table_(cfg, 'Pins');
  var existing = p.id ? find_(pt, String(p.id)) : null;
  var link = clip_(p.link, 500).trim();
  if (link && !/^https?:\/\//i.test(link)) link = '';
  var pin = {
    id: existing ? existing.id : (String(p.id || '') || newId_('p')),
    board: board.id,
    caption: clip_(p.caption, 120),
    note: clip_(p.note, 2000),
    link: link,
    status: STATUSES.indexOf(p.status) >= 0 ? p.status : 'idea',
    order: p.order != null ? Number(p.order) : (existing ? existing.order : -Date.now()),
    updated: now_()
  };
  if (!existing) pin.created = now_();
  var folder = boardFolder_(cfg, board);

  if (image && image.data) {
    var bytes = Utilities.base64Decode(image.data);
    if (bytes.length > MAX_IMAGE_BYTES) throw new Error('picture is too large');
    var mime = /^image\/(jpeg|png|webp|gif)$/.test(image.mime) ? image.mime : 'image/jpeg';
    var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    var base = (pin.caption || 'picture').replace(/[\\\/:*?"<>|]+/g, ' ').slice(0, 60).trim() || 'picture';
    var file = folder.createFile(Utilities.newBlob(bytes, mime, stamp + ' ' + base + '.' + mime.split('/')[1].replace('jpeg', 'jpg')));
    if (existing && existing.fileId) trashFile_(cfg, existing.fileId);
    pin.fileId = file.getId();
  } else if (existing && existing.fileId && existing.board !== board.id) {
    // Moved to another board: move its picture to that board's folder too.
    try {
      var f = DriveApp.getFileById(existing.fileId);
      if (inVisionFolder_(cfg, f)) f.moveTo(folder);
    } catch (e) {}
  }
  write_(pt, pin);
}

function deletePin_(cfg, id) {
  var pt = table_(cfg, 'Pins');
  var pin = find_(pt, id);
  if (!pin) return;
  trashFile_(cfg, pin.fileId);
  pt.sh.deleteRow(pin._row);
}

function reorder_(cfg, items) {
  var pt = table_(cfg, 'Pins');
  var all = rows_(pt);
  var byId = {};
  all.forEach(function (p) { byId[p.id] = p; });
  (items || []).slice(0, 500).forEach(function (it) {
    var p = byId[String(it.id)];
    if (p) pt.sh.getRange(p._row, pt.cols.order + 1).setValue(Number(it.order) || 0);
  });
}
