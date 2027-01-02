# MSA E-learning Makeover

A userscript that gives the MSA e-learning site (Moodle) a cleaner look, adds a dark mode, and shows deadline and announcement alerts so you don't miss anything.

> Unofficial. This project is not affiliated with or endorsed by MSA University.

## Features

**Makeover**
- Beige and brown look, in light and dark (dark is on by default; switch with the button in the bottom-right corner, remembered between visits)
- A redesigned home page: campus photo, greeting with your next deadline, course search, your courses, MSA services and contact details
- A small tab under the top bar hides it for a full page, and brings it back
- Course cards on Dashboard and My courses with a photo or pattern for each subject in matching brown, and category filters
- Cards and buttons lift when you point at them, with a shadow in light mode and a white glow in dark mode, and the course photo fades from brown to its own colours

**Course pages**
- Banner with the course photo, name, number of weeks, items, and deadlines ahead
- The current week stands out, and activities have emoji icons
- Time left next to due dates (gold when it’s less than a day)
- Submission status on assignments (Submitted, Draft, Not submitted)
- Zoom control, remembered between visits

**Assignment pages**
- A clear banner showing whether you have submitted, with file count and submission time

**Deadline panel**
- A clock button next to the notification bell lists every pending assignment across all your courses, grouped by day
- A two-week calendar strip shows which days are busy; click a day to jump to its work
- Opens by itself on My courses when something is overdue or due within three days
- Use the refresh button to check again

**Auto login**
- Asks after you log in whether to save your login. If you say yes, it logs you back in when your session expires (see [Privacy](#privacy))
- Pauses when you log out yourself, until you log in again

**Pop-up alerts on any website**
- New course announcements and bell notifications appear as pop-ups on whatever site you have open, plus a system notification
- Pop-ups stay for 5 minutes, or as long as you choose in the menu, and follow you from page to page until then
- Messages containing words like *assignment*, *deadline*, *quiz*, or *exam* are highlighted as important
- Checks every 5 minutes, using only one open tab at a time

**Phone alerts (optional)**
- Sends new announcements, bell alerts and deadline reminders to your phone through the free [ntfy](https://ntfy.sh) app
- To set it up: install ntfy, choose **Phone alerts: turn on / show channel name** in your userscript manager's menu, then add that channel name in the app
- Deadline reminders (3 days, 1 day and 3 hours before) are queued on ntfy up to 3 days ahead, so they arrive even when your computer is off. Open your browser at least once every 3 days to keep the queue filled
- When you submit work, its queued reminders are cancelled the next time the script checks. If you submit from your phone while the computer is off, a reminder can still arrive
- Announcements and bell alerts reach your phone only while your browser is open on a computer

## Install

1. Install a userscript manager such as [Tampermonkey](https://www.tampermonkey.net/) or Violentmonkey.
2. Install the script from Greasy Fork: **https://greasyfork.org/en/scripts/603137-msa-e-learning-makeover**
3. Log in to [e-learning.msa.edu.eg](https://e-learning.msa.edu.eg) and open **My courses** once, so the script can learn your course list.

## Privacy

- By default, the script talks only to `e-learning.msa.edu.eg`. There is no tracking.
- **Phone alerts are off unless you turn them on.** When they are on, the title, course, due time and link of each alert are sent through [ntfy.sh](https://ntfy.sh), a free notification service that is not part of MSA. Deadline reminders are sent there up to 3 days early and wait on ntfy.sh until they are due. Your login and the message text are never sent. Anyone who has your channel name can read your alerts, so keep it private.
- It runs on all websites only so it can show pop-up alerts wherever you are. On sites other than e-learning, it adds the pop-up box and nothing else.
- **Your password is saved only if you say yes.** After you log in, the script asks whether to save your login. If you choose **Save login**, your username and password are stored **unencrypted** in your userscript manager's storage on your own device, and are sent only to `e-learning.msa.edu.eg`. What you typed is kept there for up to 10 minutes while the question waits for an answer, then removed the next time you open e-learning. Say no on a shared computer.
- To delete the saved login, use **Forget saved login** or **Reset** in the userscript manager's menu.
- The course photos are downloaded from this GitHub repository by your userscript manager when the script is installed or updated.
- Your course list, seen announcements, and settings are saved locally in your browser and userscript manager.
- To check whether you submitted an assignment, it opens the assignment pages in the background (the same request your browser makes when you click them).

## Menu commands

Open your userscript manager's menu on any page to find:
- **Check now**: run the notification check immediately
- **Send test notification**: preview how a pop-up looks
- **Pop-ups: how long they stay**: set the minutes, or 0 to keep them until you close them (deadline reminders stay for an hour at most)
- **Set / change saved e-learning login**: save or update the login used by auto login (only on the e-learning site, with the password hidden as you type)
- **Forget saved login**: delete the saved username and password
- **Phone alerts: turn on / show channel name**, **send a test**, **turn off**: manage alerts on your phone
- **Reset (forget everything)**: clear remembered courses, seen notifications, and the saved login, and turn off phone alerts

## Troubleshooting

- **Deadline panel says to open My courses**: visit My courses once so the course list is saved.
- **No alerts**: make sure you are logged in to e-learning. If you are logged out, the script shows a reminder at most once every 6 hours.
- **Layout looks off after a Moodle update**: Moodle's page structure can change. Please open an issue.

## License

Copyright 2026 Empowzi. All rights reserved.

You may install and use this script for personal use. Copying, modifying, or republishing it without permission is not allowed.

## Contact

Found a bug or have a suggestion? Open an issue on this repository.
