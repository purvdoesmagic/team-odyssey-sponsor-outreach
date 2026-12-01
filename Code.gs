/**
 * Team Odyssey - Sponsor Outreach automation (Google Sheets + Gmail + Gemini).
 * Setup and daily use: see SETUP.md.
 *
 * Flow: add companies -> "Research & write emails" -> team reviews, sets Status = Approved
 *       -> "Create Gmail drafts" -> member sends from Gmail Drafts
 *       -> daily check marks Sent / Replied and drafts follow-ups in the same thread.
 * Nothing is ever sent automatically: every email waits in Gmail Drafts for a person to send it.
 */

const SHEET = 'Sponsors';
const SETTINGS = 'Settings';
const COLS = ['Company', 'Website', 'Contact name', 'Contact email', 'Status', 'Category',
  'Somaiya link', 'What they do', 'Brand tone', 'Sponsors student teams?', 'Subject',
  'Email body', 'Sources', 'Thread ID', 'Sent on', 'Follow-up 1', 'Follow-up 2', 'Notes'];
const C = Object.fromEntries(COLS.map((c, i) => [c, i + 1]));
const STATUSES = ['New', 'Researched - review', 'Approved', 'Draft in Gmail - send it', 'Sent',
  'Follow-up 1 draft ready', 'Follow-up 2 draft ready', 'Replied', 'No reply', 'Skip'];

const DEFAULT_SETTINGS = [
  ['Gemini model', 'gemini-2.5-flash', 'Free tier includes Google Search. Change only if Google retires this model.'],
  ['Team name', 'Team Odyssey', ''],
  ['About the team', 'a new student drone team from K J Somaiya School of Engineering, Mumbai. We design, build and fly our own drones, from the frame and electronics to the flight software.', 'Only facts written here are used in emails.'],
  ['Competitions', 'NiDAR 2027 and ISDC 2027', ''],
  ['Proof points', 'We flew our drone live for the public at Abhiyantriki, our college technical festival, in October 2026.', 'Add results, demos, media coverage as they happen.'],
  ['Current sponsors', 'SOLIDWORKS (design software)', ''],
  ['Products we already use', '', 'List brands the team REALLY uses, comma-separated. Emails never claim we use a product unless it is listed here.'],
  ['What we offer sponsors', 'Logo on our drones and our website; posts featuring the sponsor on our Instagram and LinkedIn; recognition at our competitions, workshops and college events; team members who already know the sponsor\'s products', ''],
  ['Somaiya teams to check', 'any K J Somaiya / KJSCE / KJSSE / Somaiya Vidyavihar University student team', 'Add specific team names to make the check sharper.'],
  ['Sign-off', 'Warm regards,\nTeam Odyssey', ''],
  ['Latest update', '', 'One new fact for follow-ups, e.g. "Since our last email, we completed our first test flights." Leave blank if none.'],
  ['Follow-up 1 after (days)', '5', ''],
  ['Follow-up 2 after (days)', '12', ''],
  ['Give up after (days)', '21', ''],
];

// ---------------- Menu & setup ----------------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Outreach')
    .addItem('1. Research & write emails (selected rows)', 'researchSelected')
    .addItem('2. Create Gmail drafts (Approved rows)', 'createDrafts')
    .addItem('3. Check sent / replies / follow-ups now', 'dailyCheck')
    .addSeparator()
    .addItem('First-time setup', 'setup')
    .addItem('Set Gemini API key', 'setApiKey')
    .addItem('Turn on daily follow-up check', 'turnOnDailyCheck')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
  if (sh.getRange(1, 1).getValue() !== COLS[0]) {
    sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold').setBackground('#0b1020').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, COLS.length, 150);
    sh.setColumnWidth(C['Email body'], 420);
    sh.getRange(2, 1, sh.getMaxRows() - 1, COLS.length).setWrap(true).setVerticalAlignment('top');
    sh.getRange(2, C['Status'], sh.getMaxRows() - 1, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(false).build());
  }
  let st = ss.getSheetByName(SETTINGS);
  if (!st) {
    st = ss.insertSheet(SETTINGS);
    st.getRange(1, 1, 1, 3).setValues([['Setting', 'Value', 'Notes']]).setFontWeight('bold');
    st.getRange(2, 1, DEFAULT_SETTINGS.length, 3).setValues(DEFAULT_SETTINGS);
    st.setColumnWidth(1, 200); st.setColumnWidth(2, 520); st.setColumnWidth(3, 380);
    st.getRange(2, 1, DEFAULT_SETTINGS.length, 3).setWrap(true).setVerticalAlignment('top');
  }
  ss.setActiveSheet(sh);
  SpreadsheetApp.getUi().alert('Setup done. Next: Outreach -> Set Gemini API key.');
}

function setApiKey() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Gemini API key', 'Paste the key from aistudio.google.com/apikey', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const key = r.getResponseText().trim();
  if (!/^[A-Za-z0-9_\-]{20,}$/.test(key)) return ui.alert('That does not look like an API key. Nothing saved.');
  PropertiesService.getScriptProperties().setProperty('GEMINI_API_KEY', key);
  ui.alert('Saved. You can now use Outreach -> Research & write emails.');
}

function turnOnDailyCheck() {
  const exists = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'dailyCheck');
  if (!exists) ScriptApp.newTrigger('dailyCheck').timeBased().everyDays(1).atHour(9).create();
  SpreadsheetApp.getUi().alert(exists ? 'Daily check was already on.' : 'Daily check is on (around 9 am). It runs as you, on your Gmail.');
}

// ---------------- Step 1: research & write ----------------

function researchSelected() {
  const sh = sheet_();
  const rows = selectedRows_(sh);
  if (!rows.length) return toast_('Select one or more company rows first.');
  const start = Date.now();
  let done = 0;
  for (const r of rows) {
    if (Date.now() - start > 300000) { toast_('Stopped at 5 minutes (Google limit). Run again for the rest.'); break; }
    const company = String(get_(sh, r, 'Company')).trim();
    if (!company) continue;
    if (get_(sh, r, 'Email body')) continue; // already written; clear the cell to redo
    const dup = findDuplicate_(sh, r, company);
    if (dup) { set_(sh, r, 'Notes', 'Duplicate of row ' + dup + ' - not researched.'); set_(sh, r, 'Status', 'Skip'); continue; }
    try {
      toast_('Researching ' + company + '...');
      const out = research_(company, String(get_(sh, r, 'Website')).trim(), String(get_(sh, r, 'Contact name')).trim());
      set_(sh, r, 'What they do', out.data.what_they_do + (out.data.recent_news ? '\nRecent: ' + out.data.recent_news : ''));
      set_(sh, r, 'Brand tone', out.data.brand_tone);
      set_(sh, r, 'Sponsors student teams?', out.data.sponsors_student_teams);
      set_(sh, r, 'Somaiya link', out.data.somaiya_link);
      set_(sh, r, 'Category', out.data.category + '\nAsk: ' + out.data.ask);
      set_(sh, r, 'Subject', out.data.subject);
      set_(sh, r, 'Email body', out.data.body);
      set_(sh, r, 'Sources', out.sources.join('\n'));
      set_(sh, r, 'Status', 'Researched - review');
      done++;
    } catch (e) {
      set_(sh, r, 'Notes', 'Research failed: ' + e.message);
    }
    Utilities.sleep(4000); // stay under the free-tier per-minute limit
  }
  toast_(done + ' email(s) written. Read them, edit if needed, then set Status = Approved.');
}

function research_(company, website, contact) {
  const s = settings_();
  const used = s['Products we already use'] ? s['Products we already use'] : 'none listed - do NOT say or imply the team uses this company\'s products';
  const prompt = `You are helping ${s['Team name']}, a student drone team, write a first email to one company asking it to sponsor the team. Use Google Search to research the company. Only state facts about the company that you found in search results. Never invent facts about the team.

COMPANY: ${company}
WEBSITE: ${website || 'unknown'}
CONTACT PERSON: ${contact || 'unknown'}

TEAM FACTS (the only facts you may state about the team):
- Team: ${s['Team name']}, ${s['About the team']}
- Competing this season in: ${s['Competitions']}
- Proof: ${s['Proof points']}
- Current sponsors: ${s['Current sponsors'] || 'none'}
- Products the team already uses: ${used}
- What the team can offer sponsors: ${s['What we offer sponsors']}

RESEARCH
1. What the company does, who its customers are, where it is based, and its brand voice (formal/corporate, technical, friendly/young, etc.).
2. Anything recent and specific: a launch, expansion, award, CSR programme or event.
3. Whether it has sponsored or partnered with student teams, competitions or college fests. Check specifically for: ${s['Somaiya teams to check']}. Give team names and years if found.

CATEGORY - pick the single best fit:
A Team already uses their product (only if listed in team facts)
B Their product fits a drone build (motors, batteries, sensors, flight controllers, radios, cameras, frames, materials)
C Manufacturing service (3D printing, PCB, CNC, laser cutting, composites)
D Electronics store or distributor
E Software or tool company
F Drone/aerospace/defence/robotics company whose products the team would not use directly
G Large company with an education or technology CSR programme
H Local or non-tech business
I Company that already sponsors student teams or events

THE ASK - never ask for money and never mention amounts, budgets, funding, donations or CSR funds. Match the category and be specific: products or components (A, B); manufacturing of specific parts or discounted services (C); store credit, a team discount or parts (D); student licences (E); mentoring by their engineers, a technical review, a facility visit or test-site access (F); a partnership under their education or technology initiatives (G); team T-shirts, refreshments for build days, printing or other in-kind help (H); whatever matches their past sponsorships (I).

THE EMAIL
- Subject: under 8 words, includes the company name, sounds like a real person wrote it. Do not use "sponsorship opportunity", "partnership proposal" or "collaboration".
- Greeting: ${contact ? '"Dear ' + contact + ',"' : '"Dear ' + company + ' team,"'}
- First sentence: one specific, true sentence about the company from your research that shows we actually looked, tied to what they care about. If they sponsored a Somaiya team, mention that team warmly by name.
- Then two sentences about the team using only the team facts.
- Then the specific ask and why this company.
- Then the line "In return, we offer:" followed by 3 lines starting with "• ", chosen from what the team can offer and tailored to what this company values.
- Close with one question asking for a 15-minute call this week or next.
- Match the company's brand voice (more formal for large corporates and PSUs, warmer for startups and local businesses) while staying professional. Indian English.
- 110 to 160 words. Plain text only: no markdown, no links, no attachments, no brochure.
- Do not write a sign-off or signature; it is added automatically.

OUTPUT only one JSON object and nothing else:
{"what_they_do":"","brand_tone":"","recent_news":"","sponsors_student_teams":"yes/no/unknown - details","somaiya_link":"none found, or team names and years","category":"letter and name","ask":"","subject":"","body":""}`;
  const res = gemini_(prompt);
  const data = parseJson_(res.text);
  for (const k of ['subject', 'body']) if (!data[k]) throw new Error('AI reply had no ' + k + '. Try again.');
  return { data, sources: res.sources };
}

// ---------------- Step 2: Gmail drafts ----------------

function createDrafts() {
  const sh = sheet_();
  const s = settings_();
  const sig = signature_();
  let made = 0, skipped = [];
  for (let r = 2; r <= sh.getLastRow(); r++) {
    if (get_(sh, r, 'Status') !== 'Approved' || get_(sh, r, 'Thread ID')) continue;
    const to = String(get_(sh, r, 'Contact email')).trim();
    const company = get_(sh, r, 'Company');
    if (!isEmail_(to)) { skipped.push(company + ' (no valid contact email)'); continue; }
    const body = String(get_(sh, r, 'Email body')).trim() + '\n\n' + s['Sign-off'];
    const draft = GmailApp.createDraft(to, String(get_(sh, r, 'Subject')), body,
      { htmlBody: toHtml_(body) + sig, name: s['Team name'] });
    set_(sh, r, 'Thread ID', draft.getMessage().getThread().getId());
    set_(sh, r, 'Status', 'Draft in Gmail - send it');
    made++;
  }
  SpreadsheetApp.getUi().alert(made + ' draft(s) created in Gmail -> Drafts. Open each one, check it and click Send.' +
    (skipped.length ? '\n\nSkipped: ' + skipped.join(', ') : ''));
}

// ---------------- Step 3: daily check & follow-ups ----------------

function dailyCheck() {
  const sh = sheet_();
  const s = settings_();
  const me = Session.getEffectiveUser().getEmail().toLowerCase();
  const fu1 = Number(s['Follow-up 1 after (days)']) || 5;
  const fu2 = Number(s['Follow-up 2 after (days)']) || 12;
  const giveUp = Number(s['Give up after (days)']) || 21;
  for (let r = 2; r <= sh.getLastRow(); r++) {
    try { checkRow_(sh, r, me, fu1, fu2, giveUp, s); }
    catch (e) { set_(sh, r, 'Notes', 'Daily check failed: ' + e.message); }
  }
}

function checkRow_(sh, r, me, fu1, fu2, giveUp, s) {
  {
    const id = get_(sh, r, 'Thread ID');
    const status = get_(sh, r, 'Status');
    if (!id || ['Replied', 'No reply', 'Skip'].includes(status)) return;
    let thread;
    try { thread = GmailApp.getThreadById(id); } catch (e) { thread = null; }
    if (!thread) { set_(sh, r, 'Notes', 'Gmail thread not found (draft deleted?). Clear Thread ID and set Status = Approved to redo.'); return; }
    const msgs = thread.getMessages().filter(m => !m.isDraft());
    const mine = msgs.filter(m => m.getFrom().toLowerCase().includes(me));
    const theirs = msgs.filter(m => !m.getFrom().toLowerCase().includes(me));
    if (theirs.length) { set_(sh, r, 'Status', 'Replied'); set_(sh, r, 'Notes', 'Replied on ' + fmt_(theirs[0].getDate()) + '. Answer within a day!'); return; }
    if (!mine.length) return; // still an unsent draft
    const sentOn = mine[0].getDate();
    if (!get_(sh, r, 'Sent on')) { set_(sh, r, 'Sent on', fmt_(sentOn)); set_(sh, r, 'Status', 'Sent'); }
    const days = (Date.now() - sentOn.getTime()) / 86400000;
    const hasDraft = thread.getMessages().some(m => m.isDraft());
    if (hasDraft) return; // a follow-up is waiting to be sent
    if (mine.length === 1 && days >= fu1 && !get_(sh, r, 'Follow-up 1')) {
      followUp_(sh, r, thread, mine[0], 1, s); set_(sh, r, 'Follow-up 1', 'Draft made ' + fmt_(new Date()));
      set_(sh, r, 'Status', 'Follow-up 1 draft ready');
    } else if (mine.length === 2 && days >= fu2 && !get_(sh, r, 'Follow-up 2')) {
      followUp_(sh, r, thread, mine[1], 2, s); set_(sh, r, 'Follow-up 2', 'Draft made ' + fmt_(new Date()));
      set_(sh, r, 'Status', 'Follow-up 2 draft ready');
    } else if (mine.length >= 3 && days >= giveUp) {
      set_(sh, r, 'Status', 'No reply'); set_(sh, r, 'Notes', 'No reply after 3 emails. Try again next season.');
    } else if (mine.length >= 2 && String(status).startsWith('Follow-up')) {
      set_(sh, r, 'Status', 'Sent');
    }
  }
}

function followUp_(sh, r, thread, lastMine, n, s) {
  const company = get_(sh, r, 'Company');
  const contact = String(get_(sh, r, 'Contact name')).trim();
  const greet = 'Dear ' + (contact || company + ' team') + ',';
  const update = s['Latest update'] ? s['Latest update'].trim() + ' ' : '';
  const text = n === 1
    ? `${greet}\n\nJust following up on our email from last week. ${update}We would still love to have ${company} with us this season. If the timing isn't right, a short reply is completely fine, and we will reach out again later.\n\n${s['Sign-off']}`
    : `${greet}\n\nOne last note from our side, as we know your inbox is busy. ${update}If supporting a student drone team isn't a fit for ${company} right now, no problem at all, and thank you for reading. If it is, we would be glad to set up a quick call whenever it suits you.\n\n${s['Sign-off']}`;
  const html = toHtml_(text) + signature_();
  const to = String(get_(sh, r, 'Contact email')).trim();
  const msgId = lastMine.getHeader('Message-ID');
  const subj = /^re:/i.test(thread.getFirstMessageSubject()) ? thread.getFirstMessageSubject() : 'Re: ' + thread.getFirstMessageSubject();
  const raw = ['To: ' + to, 'Subject: ' + encodeSubject_(subj), 'In-Reply-To: ' + msgId, 'References: ' + msgId,
    'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
    Utilities.base64Encode(html, Utilities.Charset.UTF_8)].join('\r\n');
  Gmail.Users.Drafts.create({ message: { raw: Utilities.base64EncodeWebSafe(raw, Utilities.Charset.UTF_8), threadId: thread.getId() } }, 'me');
}

// ---------------- Helpers ----------------

function gemini_(prompt) {
  const key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!key) throw new Error('No Gemini API key. Use Outreach -> Set Gemini API key.');
  const model = settings_()['Gemini model'] || 'gemini-2.5-flash';
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
  const payload = { contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0.4 } };
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key },
      payload: JSON.stringify(payload), muteHttpExceptions: true });
    const code = res.getResponseCode();
    if (code === 429 || code >= 500) { Utilities.sleep(15000 * attempt); continue; } // rate limit / busy: wait and retry
    if (code !== 200) throw new Error('Gemini ' + code + ': ' + res.getContentText().slice(0, 300));
    const cand = (JSON.parse(res.getContentText()).candidates || [])[0];
    if (!cand || !cand.content) throw new Error('Gemini returned no answer (blocked or empty).');
    const text = (cand.content.parts || []).map(p => p.text || '').join('');
    const sources = ((cand.groundingMetadata || {}).groundingChunks || [])
      .filter(c => c.web).map(c => (c.web.title || '') + ' - ' + c.web.uri);
    return { text, sources: [...new Set(sources)] };
  }
  throw new Error('Gemini kept saying busy / rate-limited. Try again in a few minutes.');
}

function parseJson_(text) {
  const t = String(text).replace(/```(?:json)?/gi, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('AI reply was not JSON.');
  const raw = t.slice(a, b + 1);
  try { return JSON.parse(raw); } catch (e) { /* AI sometimes puts real line breaks inside strings */ }
  let out = '', inStr = false, esc = false;
  for (const ch of raw) {
    if (inStr && !esc && ch === '\n') { out += '\\n'; continue; }
    if (inStr && !esc && (ch === '\r' || ch === '\t')) { out += ch === '\t' ? '\\t' : ''; continue; }
    if (ch === '"' && !esc) inStr = !inStr;
    esc = inStr && !esc && ch === '\\';
    out += ch;
  }
  return JSON.parse(out);
}

function toHtml_(text) {
  const esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#222">' +
    esc.replace(/\r?\n/g, '<br>') + '</div><br>';
}

function isEmail_(s) { return /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i.test(s); }

function encodeSubject_(s) {
  return /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Utilities.base64Encode(s, Utilities.Charset.UTF_8) + '?=';
}

function signature_() {
  try {
    const list = Gmail.Users.Settings.SendAs.list('me').sendAs || [];
    const def = list.find(x => x.isDefault) || list[0];
    return def && def.signature ? '<div>' + def.signature + '</div>' : '';
  } catch (e) { return ''; } // Gmail service not added: drafts go out without the signature
}

function settings_() {
  const st = SpreadsheetApp.getActive().getSheetByName(SETTINGS);
  if (!st) throw new Error('Run Outreach -> First-time setup first.');
  const out = {};
  st.getRange(2, 1, Math.max(st.getLastRow() - 1, 1), 2).getValues().forEach(([k, v]) => { if (k) out[k] = String(v); });
  return out;
}

function sheet_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET);
  if (!sh) throw new Error('Run Outreach -> First-time setup first.');
  return sh;
}

function selectedRows_(sh) {
  const rl = sh.getActiveRangeList();
  if (!rl || SpreadsheetApp.getActiveSheet().getName() !== SHEET) return [];
  const rows = new Set();
  rl.getRanges().forEach(rg => { for (let r = rg.getRow(); r < rg.getRow() + rg.getNumRows(); r++) if (r > 1) rows.add(r); });
  return [...rows].sort((a, b) => a - b);
}

function findDuplicate_(sh, row, company) {
  const names = sh.getRange(2, C['Company'], Math.max(sh.getLastRow() - 1, 1), 1).getValues();
  const key = company.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (let i = 0; i < names.length; i++) {
    const r = i + 2;
    if (r !== row && r < row && String(names[i][0]).toLowerCase().replace(/[^a-z0-9]/g, '') === key) return r;
  }
  return 0;
}

function get_(sh, r, col) { return sh.getRange(r, C[col]).getValue(); }
function set_(sh, r, col, v) { sh.getRange(r, C[col]).setValue(v); }
function fmt_(d) { return Utilities.formatDate(d, 'Asia/Kolkata', 'dd MMM yyyy'); }
function toast_(msg) { SpreadsheetApp.getActive().toast(msg, 'Outreach', 8); }
