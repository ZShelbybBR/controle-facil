// Post-build script: injects push notification listeners into the generated SW
const fs = require('fs');
const path = require('path');

const swPath = path.resolve(__dirname, '..', 'dist', 'sw.js');
const origPath = path.resolve(__dirname, '..', 'dist', 'sw-push-original.js');

if (!fs.existsSync(swPath)) {
  console.log('⚠ sw.js not found at', swPath);
  process.exit(0);
}

let sw = fs.readFileSync(swPath, 'utf-8');

// Already injected?
if (sw.includes('// push_injected')) {
  console.log('✓ Push already injected');
  process.exit(0);
}

// Backup original
fs.copyFileSync(swPath, origPath);

const pushCode = [
  '// push_injected',
  "self.addEventListener('push',function(e){var d=e.data?e.data.json():{title:'ControleFácil',body:''};e.waitUntil(self.registration.showNotification(d.title,{body:d.body,icon:d.icon||'/icon-192.png',badge:d.badge||'/icon-192.png',vibrate:[200,100,200],data:{url:d.url||'/scheduled'},requireInteraction:true,actions:[{action:'open',title:'Ver no app'},{action:'close',title:'Fechar'}]}))});",
  "self.addEventListener('notificationclick',function(e){e.notification.close();if(e.action==='close')return;var u=e.notification.data?e.notification.data.url||'/scheduled':'/scheduled';e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(function(c){for(var i=0;i<c.length;i++){if(c[i].url.includes(u)&&'focus'in c[i])return c[i].focus()}return clients.openWindow(u)}))});",
].join('\n');

// Prepend push code
fs.writeFileSync(swPath, pushCode + '\n' + sw, 'utf-8');
const kb = (fs.statSync(swPath).size / 1024).toFixed(1);
console.log('✓ Push listeners injected into sw.js (' + kb + ' KB)');
