// The Godot game has its own empty service worker: its big files are never copied into an offline cache.
// (2026-12-20: the Godot game became the main game; the old HTML game is at classic.html)
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
