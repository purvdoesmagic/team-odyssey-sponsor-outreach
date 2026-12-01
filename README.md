# Team Odyssey: Sponsor Outreach

Team Odyssey's sponsor emails are researched and written from one Google Sheet.

**To start, open the team sheet:** [Team Odyssey Sponsors](https://docs.google.com/spreadsheets/d/1TvQhlhHQiAuYWkU8KUC8BQKahSabU7k9pNbiejKWrJU/edit)

Open it in a Chrome window signed in **only** to `odyssey.engg@somaiya.edu`, for example an Incognito window. With several Google accounts signed in, the **Outreach** menu does not appear.

## What it does

1. **Add a company row:** name, website, and the contact's name and email.
2. **Research & write:** **Outreach → 1. Research & write emails**. Gemini AI, with Google Search built in, finds:
   - what the company does and its brand tone;
   - whether it sponsors student teams, especially Somaiya teams;
   - what to ask them for, never money.

   Then it writes a personalised email.
3. **Review:** a member reads the email, edits it if needed, and sets **Status = Approved**.
4. **Draft:** **Outreach → 2. Create Gmail drafts** puts it in the team Gmail's Drafts, with the signature.
5. **Send:** a member opens the draft and clicks **Send**. Nothing is ever sent automatically.
6. **Follow-ups:** a daily check marks Sent and Replied, and drafts follow-ups on day 5 and day 12 in the same thread.

The team guide (session plan, everyday steps, rules, troubleshooting) is in [SETUP.md](SETUP.md).

## Files

| File | What it is |
| --- | --- |
| `Code.gs` | The Apps Script attached to the sheet. It is the master copy: paste it into Extensions → Apps Script after any change. |
| `appsscript.json` | The script's manifest, which turns on the Gmail service. |
| `SETUP.md` | One-time setup and everyday use. |

## Secrets

The repo never holds the Gemini API key. The key lives only in the script's Script Properties, set through **Outreach → Set Gemini API key**. Never commit a key here.
