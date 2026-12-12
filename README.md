# Daymark — To‑Do List

A simple, dark-themed to-do list website for keeping track of tasks and deadlines. Tasks are stored in the browser on your device.

## Features

- Add tasks with a deadline.
- Click a task’s name or deadline to rename it or reschedule it.
- Mark tasks complete, remove tasks, or clear completed tasks.
- Search tasks and filter by all, to do, or completed.
- Toggle between dark and light themes.
- Request browser notifications for reminders 3 days, 1 day, and 6 hours before a deadline.
- Save tasks in browser local storage so they remain when you reopen the site in the same browser.

## Run locally

1. Open this folder in Visual Studio Code.
2. Install the **Live Server** extension if you do not already have it.
3. Right-click `index.html` and choose **Open with Live Server**.
4. In the browser, select **Enable notifications** and allow notifications when prompted.

Keep the website open for reminders to arrive at their scheduled times. If the site was closed, it can show a catch-up notification for a missed reminder when you reopen it, as long as the deadline is still ahead. Browser notification support and permission settings may vary.

## Project files

```text
index.html   Page structure
styles.css   Layout, dark theme, and light theme
app.js       Task management, storage, and reminder scheduling
```

## Storage

Tasks are saved in the browser's local storage for this site. They are not uploaded to GitHub or synced between browsers and devices. Clearing the browser's site data can remove them.

## Publish with GitHub Pages

To host the site, enable **GitHub Pages** in the repository settings and select the `main` branch and `/ (root)` folder. The files in this project folder need to be at the repository root for that setting to work as written. The published site uses HTTPS, which supports browser notification permissions, but scheduled reminders still depend on the site being open.
