(() => {
  'use strict';
  const TASKS_KEY = 'daymark.tasks.v1';
  const SENT_KEY = 'daymark.sent.v1';
  const THEME_KEY = 'daymark.theme.v1';
  const REMINDERS = [['3 days', 72 * 60 * 60 * 1000], ['1 day', 24 * 60 * 60 * 1000], ['6 hours', 6 * 60 * 60 * 1000]];
  const $ = (selector) => document.querySelector(selector);
  const list = $('#taskList');
  let tasks = loadTasks();
  let filter = 'all';
  let search = '';
  let timers = [];
  let toastTimer;

  function loadTasks() {
    try { const value = JSON.parse(localStorage.getItem(TASKS_KEY) || '[]'); return Array.isArray(value) ? value : []; }
    catch { return []; }
  }
  function sentMap() {
    try { return JSON.parse(localStorage.getItem(SENT_KEY) || '{}'); }
    catch { return {}; }
  }
  function save() {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    render();
    scheduleReminders();
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }
  function formatDate(date) {
    return new Intl.DateTimeFormat(undefined, {weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}).format(date);
  }
  function relativeDay(date) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const days = Math.round((target - today) / 86400000);
    return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : '';
  }
  function render() {
    const now = Date.now();
    const openTasks = tasks.filter((task) => !task.done);
    const visible = tasks.filter((task) => {
      const matchesFilter = filter === 'all' || (filter === 'open' ? !task.done : task.done);
      return matchesFilter && task.title.toLowerCase().includes(search.toLowerCase());
    }).sort((a, b) => a.due - b.due);
    const completed = tasks.length - openTasks.length;
    const percentage = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
    $('#taskCount').textContent = `${openTasks.length} ${openTasks.length === 1 ? 'task' : 'tasks'} to do`;
    $('#remaining').textContent = openTasks.length;
    $('#progressBar').style.width = `${percentage}%`;
    $('#progressText').textContent = tasks.length ? `${percentage}% complete · ${completed} finished` : 'A fresh start.';
    $('#clearDone').hidden = completed === 0;

    if (!visible.length) {
      const heading = search ? 'No tasks match that search.' : filter === 'done' ? 'Nothing completed yet.' : filter === 'open' ? 'You’re all caught up.' : 'A clear calendar feels good.';
      const detail = search ? 'Try another word or clear your search.' : filter === 'done' ? 'Finished tasks will show up here.' : 'Add a task and give yourself a little runway.';
      list.innerHTML = `<div class="empty"><strong>${heading}</strong>${detail}</div>`;
      return;
    }
    list.innerHTML = visible.map((task) => {
      const date = new Date(task.due);
      const remaining = task.due - now;
      const dueClass = remaining < 0 && !task.done ? 'overdue' : remaining < 86400000 && !task.done ? 'soon' : '';
      const dueText = `${relativeDay(date) ? `${relativeDay(date)} · ` : ''}${formatDate(date)}${remaining < 0 && !task.done ? ' · overdue' : ''}`;
      return `<article class="task ${task.done ? 'done' : ''}">
        <button class="check" type="button" aria-label="${task.done ? 'Mark incomplete' : 'Complete task'}" data-toggle="${escapeHtml(task.id)}"></button>
        <div class="task-content" data-edit="${escapeHtml(task.id)}" role="button" tabindex="0" aria-label="Edit ${escapeHtml(task.title)}"><div class="task-title">${escapeHtml(task.title)}</div><div class="task-meta"><span class="due ${dueClass}">◷ ${dueText}</span>${task.done ? '<span class="tag">Done</span>' : ''}</div></div>
        <button class="delete" type="button" aria-label="Delete task" data-delete="${escapeHtml(task.id)}">×</button>
      </article>`;
    }).join('');
  }
  function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  }
  function notify(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, {body, tag: `daymark-${title}`});
    } else showToast(body);
  }
  function scheduleReminders() {
    timers.forEach(clearTimeout);
    timers = [];
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const sent = sentMap();
    const now = Date.now();
    for (const task of tasks) {
      if (task.done) continue;
      const missed = [];
      for (const [label, offset] of REMINDERS) {
        const reminderAt = task.due - offset;
        const key = `${task.id}:${label}`;
        if (reminderAt <= now) {
          if (!sent[key] && task.createdAt && reminderAt >= task.createdAt && task.due > now) missed.push({label, reminderAt, key});
          continue;
        }
        const check = () => {
          const remaining = reminderAt - Date.now();
          if (remaining > 0) {
            timers.push(setTimeout(check, Math.min(remaining, 2147480000)));
            return;
          }
          const latest = loadTasks().find((item) => item.id === task.id);
          if (latest && !latest.done && !sentMap()[key]) {
            notify(`Task due in ${label}`, latest.title);
            const updated = sentMap();
            updated[key] = Date.now();
            localStorage.setItem(SENT_KEY, JSON.stringify(updated));
          }
        };
        timers.push(setTimeout(check, Math.min(reminderAt - now, 2147480000)));
      }
      if (missed.length) {
        missed.sort((a, b) => b.reminderAt - a.reminderAt);
        const latest = missed[0];
        notify(`Reminder while you were away · ${latest.label} left`, `${task.title} is due ${formatDate(new Date(task.due))}.`);
        missed.forEach((item) => { sent[item.key] = Date.now(); });
      }
    }
    localStorage.setItem(SENT_KEY, JSON.stringify(sent));
  }
  function updateNotificationButton() {
    const button = $('#notifyBtn');
    const status = $('#reminderStatus');
    if (!('Notification' in window)) {
      button.textContent = 'Notifications unavailable';
      button.disabled = true;
      status.textContent = 'This browser does not support desktop notifications.';
    } else if (Notification.permission === 'granted') {
      button.textContent = 'Notifications enabled ✓';
      button.disabled = true;
      status.textContent = 'You’ll get a browser notification before each deadline.';
    } else if (Notification.permission === 'denied') {
      button.textContent = 'Notifications blocked';
      button.disabled = true;
      status.textContent = 'Allow notifications for this site in your browser settings.';
    }
  }
  function applyTheme(theme) {
    document.documentElement.classList.toggle('light', theme === 'light');
    $('#themeToggle').textContent = theme === 'light' ? '☾' : '☼';
    $('#themeToggle').setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#f4f6f1' : '#111713';
    localStorage.setItem(THEME_KEY, theme);
  }

  $('#taskForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const title = $('#taskTitle').value.trim();
    const due = new Date($('#taskDue').value).getTime();
    if (!title || !Number.isFinite(due)) return showToast('Add a task and deadline first.');
    if (due <= Date.now()) return showToast('Choose a deadline in the future.');
    tasks.push({id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, title, due, createdAt:Date.now(), done:false});
    event.target.reset();
    setDefaultDeadline();
    save();
    showToast('Task added. You’ve got this.');
    $('#taskTitle').focus();
  });
  list.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-toggle]');
    const remove = event.target.closest('[data-delete]');
    const edit = event.target.closest('[data-edit]');
    if (toggle) {
      const task = tasks.find((item) => item.id === toggle.dataset.toggle);
      if (task) { task.done = !task.done; save(); showToast(task.done ? 'Nicely done!' : 'Task moved back to to do.'); }
    }
    if (remove) {
      tasks = tasks.filter((item) => item.id !== remove.dataset.delete);
      save();
      showToast('Task removed.');
    }
    if (edit) openEditor(edit.dataset.edit);
  });
  list.addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-edit]')) {
      event.preventDefault();
      openEditor(event.target.dataset.edit);
    }
  });
  document.querySelector('.filters').addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    filter = button.dataset.filter;
    document.querySelectorAll('.filter').forEach((item) => item.classList.toggle('active', item === button));
    render();
  });
  $('#searchInput').addEventListener('input', (event) => { search = event.target.value.trim(); render(); });
  $('#searchInput').addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.target.value = ''; search = ''; render(); }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && !['INPUT','TEXTAREA'].includes(document.activeElement.tagName)) { event.preventDefault(); $('#searchInput').focus(); }
  });
  $('#clearDone').addEventListener('click', () => {
    const count = tasks.filter((task) => task.done).length;
    tasks = tasks.filter((task) => !task.done);
    save();
    showToast(`${count} completed ${count === 1 ? 'task' : 'tasks'} cleared.`);
  });
  function toLocalInput(timestamp) {
    const date = new Date(timestamp);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  function openEditor(id) {
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    $('#editId').value = id;
    $('#editTitle').value = task.title;
    $('#editDue').value = toLocalInput(task.due);
    $('#editDue').min = toLocalInput(Date.now());
    $('#editDialog').showModal();
    $('#editTitle').focus();
  }
  $('#editForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const id = $('#editId').value;
    const task = tasks.find((item) => item.id === id);
    const title = $('#editTitle').value.trim();
    const due = new Date($('#editDue').value).getTime();
    if (!task || !title || !Number.isFinite(due)) return showToast('Enter a task name and deadline.');
    if (due <= Date.now()) return showToast('Choose a deadline in the future.');
    const oldDue = task.due;
    task.title = title;
    task.due = due;
    if (oldDue !== due) {
      task.createdAt = Date.now();
      const sent = sentMap();
      for (const [label] of REMINDERS) delete sent[`${id}:${label}`];
      localStorage.setItem(SENT_KEY, JSON.stringify(sent));
    }
    $('#editDialog').close();
    save();
    showToast('Task updated.');
  });
  $('#cancelEdit').addEventListener('click', () => $('#editDialog').close());
  $('.close-dialog').addEventListener('click', () => $('#editDialog').close());
  $('#editDialog').addEventListener('click', (event) => {
    if (event.target === $('#editDialog')) $('#editDialog').close();
  });
  $('#notifyBtn').addEventListener('click', async () => {
    if (!('Notification' in window)) return showToast('This browser does not support notifications.');
    const permission = await Notification.requestPermission();
    if (permission === 'granted') { showToast('Notifications are on.'); scheduleReminders(); }
    else showToast('Notifications are blocked in browser settings.');
    updateNotificationButton();
  });
  $('#themeToggle').addEventListener('click', () => {
    applyTheme(document.documentElement.classList.contains('light') ? 'dark' : 'light');
    showToast(`${document.documentElement.classList.contains('light') ? 'Light' : 'Dark'} theme enabled.`);
  });
  function setDefaultDeadline() {
    const date = new Date(Date.now() + 86400000);
    date.setMinutes(0, 0, 0);
    date.setHours(date.getHours() + 1);
    const localDate = (value) => new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    $('#taskDue').value = localDate(date);
    $('#taskDue').min = localDate(new Date());
  }
  $('#today').textContent = new Intl.DateTimeFormat(undefined, {weekday:'long', month:'long', day:'numeric'}).format(new Date());
  applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
  setDefaultDeadline();
  window.addEventListener('storage', (event) => {
    if (event.key === TASKS_KEY) { tasks = loadTasks(); render(); scheduleReminders(); }
    if (event.key === THEME_KEY) applyTheme(event.newValue || 'dark');
  });
  updateNotificationButton();
  render();
  scheduleReminders();
})();
