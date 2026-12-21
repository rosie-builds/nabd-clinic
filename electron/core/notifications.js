'use strict';
/* In-app notification centre (the bell). */
const { ulid } = require('./ids');

function createNotifications(db) {
  return {
    add({ level = 'info', title, body = '' }) {
      const id = ulid();
      db.prepare('INSERT INTO notifications (id, level, title, body) VALUES (?, ?, ?, ?)').run(id, level, String(title), String(body));
      return id;
    },
    list(limit = 50) {
      return db.prepare('SELECT * FROM notifications ORDER BY created_at DESC, id DESC LIMIT ?').all(Math.min(200, Number(limit) || 50));
    },
    unreadCount() {
      return Number(db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE read_at IS NULL').get().c);
    },
    markAllRead() {
      db.prepare("UPDATE notifications SET read_at = datetime('now') WHERE read_at IS NULL").run();
    },
    clear() {
      db.prepare('DELETE FROM notifications').run();
    },
  };
}

module.exports = { createNotifications };
