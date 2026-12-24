// Runs the installed app on an emulator: the debug build is driven from inside, the release build is opened and photographed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';

setTimeout(() => { console.log('FAIL  took longer than 8 minutes'); process.exit(1); }, 480000).unref();
const ID = 'io.github.smoothvisuals.orale';
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1e8 });
const sh = (...a) => adb('shell', ...a).toString().trim();
const wait = ms => new Promise(r => setTimeout(r, ms));
mkdirSync('screens', { recursive: true });
let failed = 0, n = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`); if (!ok) failed++; };
const shot = name => writeFileSync(`screens/${String(++n).padStart(2, '0')}-${name}.png`, adb('exec-out', 'screencap', '-p'));
const open = () => sh('am', 'start', '-W', '-n', `${ID}/.MainActivity`);
const front = () => sh('dumpsys activity activities | grep -m1 -i topResumedActivity').includes(ID);
const back = async () => { sh('input', 'keyevent', 'BACK'); await wait(1200); };

async function connect() {
  for (let i = 0; i < 40; i++, await wait(1000)) {
    try {
      const pid = sh('pidof', ID);
      adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
      const page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(p => p.url.startsWith('https://localhost'));
      if (!page) continue;
      const ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
      let id = 0; const waiting = new Map();
      ws.onmessage = m => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); };
      return expression => new Promise((ok, no) => {
        const k = ++id;
        setTimeout(no, 60000, new Error('No answer from the page: ' + expression.slice(0, 80)));
        waiting.set(k, d => (d.result?.exceptionDetails ? no(new Error(JSON.stringify(d.result.exceptionDetails))) : ok(d.result?.result?.value)));
        ws.send(JSON.stringify({ id: k, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } }));
      });
    } catch { /* not up yet */ }
  }
  throw new Error('The app never opened a page');
}

adb('install', '-r', 'app/test.apk');
adb('logcat', '-c');
open();
let js = await connect();
await wait(15000);
shot('first-launch');
console.log('web view', await js(`navigator.userAgent.match(/Chrome\\/(\\d+)/)[1]`));
check('phone features connected', await js(`!!window.ORALE?.back && !!window.Capacitor?.isNativePlatform?.()`));
check('fonts are inside the app', await js(`document.fonts.load('20px Chango').then(f=>f.length>0 && document.fonts.check('20px Chango'))`));
check('scenery draws', await js(`!!document.querySelector('canvas')`));
const voice = await js(`Capacitor.nativePromise('OraleSpeech','voice').then(v=>v.lang)`);
check('Spanish voice answers', typeof voice == 'string', voice || '(emulator has none)');
if (voice) check('speaks', await js(`Capacitor.nativePromise('OraleSpeech','speak',{text:'Hola, ¿qué onda?',rate:.92}).then(()=>true,e=>e.message)`) === true);
if (voice) check('reads English, then Spanish again', await js(`(async()=>{const say=o=>Capacitor.nativePromise('OraleSpeech','speak',o);await say({text:'Good morning',english:true,rate:1});await say({text:'Buenos días',rate:.92});return true})().catch(e=>e.message)`) === true);
console.log('speech input offered', await js(`Capacitor.nativePromise('OraleSpeech','canListen').then(r=>r.ok)`));

check('level check is showing', await js(`!document.querySelector('#play').hidden`));
await js(`document.querySelector('[data-a=lv][data-i="0"]').click()`);
await wait(2000);
check('a first lesson starts', await js(`!!document.querySelector('#play [data-a=check]')`));
{
  shot('lesson');
  await back();
  check('back asks before leaving a lesson', await js(`document.querySelector('#dlg').open`));
  shot('leave');
  await back();
  check('back closes the question', await js(`!document.querySelector('#dlg').open && !document.querySelector('#play').hidden`));
  await js(`document.querySelector('#play [data-a=quit]').click();document.querySelector('#dlg [data-a=home]').click()`);
  await wait(1000);
}
check('main screen', await js(`!document.querySelector('#app').hidden`));
shot('learn');
await js(`document.querySelector('#mode').click()`);
await wait(5000);
shot('learn-dark');
check('dark mode switches on', await js(`document.documentElement.dataset.mode=='dark' && getComputedStyle(document.body).backgroundColor=='rgb(0, 0, 0)'`));
await js(`document.querySelector('#mode').click()`);
for (const tab of ['talk', 'flash', 'daily', 'words', 'cards', 'rewards']) {
  await js(`location.hash='${tab}'`);
  await wait(3000);
  shot(tab);
  check(`${tab} fits the screen`, await js(`document.documentElement.scrollWidth<=innerWidth`));
}
check('voice and saving text suit a phone', await js(`(t=>/Saved in the app/.test(t)&&!/In Windows/.test(t)&&!/home screen/i.test(t))(document.querySelector('#main').innerText)`));
await js(`document.querySelector('#set-slow').click()`);
await back();
check('back returns to Learn', await js(`location.hash=='#learn'`));
check('app is still open', front());

await js(`location.hash='talk'`); await wait(800);
await js(`document.querySelector('[data-a=guided]').click()`); await wait(1500);
await js(`document.querySelector('#ans').focus()`); await wait(2000);
shot('talk-guided');
await js(`document.querySelector('#play [data-a=quit]').click();document.querySelector('#dlg [data-a=home]')?.click();location.hash='learn'`);
await wait(1000);
sh('input', 'keyevent', 'BACK'); await wait(1000);           // closes the keyboard if it is still up
if (front()) await back();
check('back on Learn leaves the app', !front());

sh('am', 'force-stop', ID); open(); js = await connect(); await wait(3000);
check('progress is kept after closing', await js(`JSON.parse(localStorage['orale-v1']).set.slow===true`));
const errors = adb('logcat', '-d').toString().split('\n').filter(l => /FATAL EXCEPTION|Capacitor\/Console.*(Uncaught|Error)/.test(l));
check('no errors', !errors.length, errors.slice(0, 5).join('\n'));

adb('uninstall', ID);
sh('cmd', 'connectivity', 'airplane-mode', 'enable');
adb('logcat', '-c');
adb('install', 'app/Orale.apk');
open(); await wait(12000);
shot('release-offline');
check('release build opens offline', front() && !/FATAL EXCEPTION/.test(adb('logcat', '-d').toString()));
adb('install', '-r', 'app/Orale.apk');
check('installs over itself', true);
sh('input', 'keyevent', 'HOME'); await wait(1500);
sh('input', 'swipe', '540', '1900', '540', '500', '300'); await wait(2500);
shot('app-drawer');
sh('cmd', 'uimode', 'night', 'yes'); open(); await wait(5000);
shot('release-dark');
await wait(15000);
shot('release-dark-later');
// A blank screen compresses to almost nothing
check('release build shows its page in dark mode', statSync(`screens/${n}-release-dark-later.png`).size > 80000, `${statSync(`screens/${n}-release-dark-later.png`).size} bytes`);
if (failed) console.log(adb('logcat', '-d', '-t', '400').toString().split('\n').filter(l => /orale|chromium|Capacitor|WebView/i.test(l)).slice(-60).join('\n'));
process.exit(failed ? 1 : 0);
