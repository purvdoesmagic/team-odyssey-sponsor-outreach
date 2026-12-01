# Team Odyssey: Sponsor Outreach automation

Each company gets one row in a Google Sheet. From the sheet's **Outreach** menu you can:

- **Research the company.** It finds what they do, their brand tone, any recent news, and whether they have sponsored student teams, especially K J Somaiya teams.
- **Write a personalised first email.** It never asks for money.
- **Put the email in Gmail Drafts.** A team member reads it and clicks Send.
- **Check daily.** It marks who has replied and drafts follow-ups in the same email thread.

**Nothing is ever sent automatically.** A person always reads the email and clicks Send.

It runs on Google's free Gemini AI with Google Search. Nobody needs Claude or a paid account.

---

## One-time setup (about 10 minutes, done once by one person)

Do steps 2 to 8 signed in as **odyssey.engg@somaiya.edu**, so drafts and follow-ups live in the team inbox.

**Use a Chrome window signed in only to the team account, for example Incognito.** With several Google accounts signed in, "Extensions → Apps Script" shows "Page not found" and the Outreach menu does not appear.

**Status on 2 Dec 2026:** steps 2–4 are already done. The sheet "Team Odyssey Sponsors" and the script project "Team Odyssey Outreach" exist in the team account, with the Gmail service added. Start at step 5.

1. **Get a free Gemini API key.** Go to https://aistudio.google.com/apikey, then click **Create API key** and copy it.
   - If the Somaiya account isn't allowed there, use any personal Gmail account. The key works the same.
2. **Create the sheet.** In Google Sheets, create a blank spreadsheet and name it **Team Odyssey Sponsors**.
3. **Paste the script.** In the sheet, go to **Extensions → Apps Script**. Delete everything in the editor, paste the whole contents of `Code.gs`, then click **Save** (the disk icon).
4. **Add Gmail to the script.** In the Apps Script editor, click **Services +** on the left, choose **Gmail API**, then click **Add**.
   - This is needed for follow-ups in the same thread and for adding the signature.
5. **Reload the sheet tab.** A new menu called **Outreach** appears.
6. **Run the first-time setup.** Go to **Outreach → First-time setup**. Google will ask for permission:
   1. Click **Continue** and choose the team account.
   2. You will see "Google hasn't verified this app". This is normal because it's our own script. Click **Advanced → Go to … (unsafe) → Allow**.
   3. This creates the **Sponsors** and **Settings** tabs.
7. **Save the key.** Go to **Outreach → Set Gemini API key** and paste the key.
8. **Check the Settings tab.**
   - Fill in **Products we already use**. List only brands the team really uses, for example `FlySky, Raspberry Pi`. Emails will never claim we use a company's product unless it is listed here.
   - Check that the other rows are correct.
9. **Turn on the daily check.** Go to **Outreach → Turn on daily follow-up check**.
10. **Share the sheet.** Click **Share** and add team members as **Editors**.

## Everyday use

1. **Add companies.** Fill in a new row: **Company**, **Website**, and if you have them, **Contact name** and **Contact email**.
   - Find a real person, such as the marketing head, founder or owner, on LinkedIn or the website. Generic info@ addresses rarely reply.
2. **Research and write the emails.** Select the rows, then go to **Outreach → 1. Research & write emails**. Each row takes about 20 seconds.
3. **Review every email, which is the important step.**
   - Read the **Subject** and **Email body**, and check the **Sources** column.
   - Fix anything wrong or awkward directly in the cell.
   - Check the **Somaiya link** column. If the company already sponsors a Somaiya team, the email mentions it.
   - When the email is right, set **Status = Approved**. Set **Status = Skip** if you don't want to contact this company.
4. **Create the drafts.** Go to **Outreach → 2. Create Gmail drafts**. The drafts appear in the team Gmail under **Drafts**.
5. **Send.** Open each draft, check it once more, and click **Send**.
6. **Follow-ups happen on their own** through the daily check, which runs around 9 am:
   - It marks **Sent** and **Replied** in the sheet.
   - It drafts follow-up 1 after 5 days and follow-up 2 after 12 days, in the same thread.
   - After 21 days with no reply, it marks the row **No reply**.
   - You send the follow-up drafts the same way as in step 5.
   - Before the check runs, put one new fact in **Settings → Latest update**, for example a test flight or a competition result. Follow-ups with real news get more replies.
7. **When someone replies, answer within a day.**

## Good to know

- **To rewrite one email,** clear its **Email body** cell, then run step 2 again on that row.
- **Duplicates are caught.** If a company is already in an earlier row, the new row is marked **Skip**, so two members never email the same company.
- **Send from the team account.** The script tracks sent emails and replies only for the account that turned on the daily check, so everyone should send from odyssey.engg@somaiya.edu.
- **Free limits.** Gemini's free tier allows about 500 company researches a day, far more than you need. Google may use free-tier requests to improve its products. The script only sends public company names and our team facts, never anything private.
- **If research fails,** the reason appears in the **Notes** column. The most common fix is to wait a minute and run it again.
- **If Google retires the model,** change **Settings → Gemini model** to the current Flash model named on https://ai.google.dev/gemini-api/docs/models.
