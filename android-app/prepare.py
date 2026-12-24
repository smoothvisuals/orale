"""Turns the shared index.html and Capacitor's blank Android project into the Órale app.

  python prepare.py web       writes www/ (run before `npx cap add android`)
  python prepare.py android   adds the icon, colors, voice code and version to android/
"""
import os, re, shutil, sys, urllib.request
from pathlib import Path

HERE = Path(__file__).parent
ID = 'io.github.smoothvisuals.orale'


def swap(text, old, new):
    assert text.count(old) == 1, f'expected once, found {text.count(old)}: {old[:70]}'
    return text.replace(old, new)


def get(url):
    # Google Fonts sends compact woff2 files only to browsers it recognises
    agent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': agent}), timeout=60) as r:
        return r.read()


def web():
    www = HERE / 'www'
    shutil.rmtree(www, ignore_errors=True)
    www.mkdir()
    page = (HERE.parent / 'index.html').read_text(encoding='utf-8')
    link = re.search(r'<link rel="stylesheet" href="(https://fonts\.googleapis\.com/[^"]+)">', page)
    css = get(link[1]).decode()
    # Fonts travel inside the app, so it looks right with no connection from the very first launch
    for i, url in enumerate(dict.fromkeys(re.findall(r'https://fonts\.gstatic\.com/[^)]+', css))):
        (www / f'font{i}.woff2').write_bytes(get(url))
        css = css.replace(url, f'font{i}.woff2')
    assert 'http' not in css and 'woff2' in css
    (www / 'fonts.css').write_text(css, encoding='utf-8')
    page = swap(page, link[0], '<link rel="stylesheet" href="fonts.css">\n<script src="native.js"></script>')
    page = swap(page, '<link rel="manifest" href="manifest.webmanifest">\n', '')
    page = swap(page, '<link rel="apple-touch-icon" href="icon-180.png">\n', '')
    (www / 'index.html').write_text(page, encoding='utf-8')
    for f in ('native.js', 'update.html'):
        shutil.copy(HERE / f, www)
    shutil.copy(HERE.parent / 'icon-192.png', www)


def android():
    from PIL import Image
    app = HERE / 'android/app'
    main, res = app / 'src/main', app / 'src/main/res'

    code = main / 'java' / ID.replace('.', '/')
    for f in ('MainActivity.java', 'SpeechPlugin.java'):
        shutil.copy(HERE / 'src' / f, code)

    # Icon: Android crops the middle of a larger square, so the picture's edges are stretched outward to fill it
    art = Image.open(HERE.parent / 'icon-512.png').convert('RGB').crop((0, 25, 512, 512))
    big = Image.new('RGB', (600, 600))
    x, y = 44, 44
    w, h = art.size
    big.paste(art.crop((0, 0, w, 1)).resize((w, y)), (x, 0))
    big.paste(art, (x, y))
    big.paste(art.crop((0, h - 1, w, h)).resize((w, 600 - y - h)), (x, y + h))
    big.paste(big.crop((x, 0, x + 1, 600)).resize((x, 600)), (0, 0))
    big.paste(big.crop((x + w - 1, 0, x + w, 600)).resize((600 - x - w, 600)), (x + w, 0))
    for old in [*res.glob('mipmap-*dpi/*.png'), *res.glob('drawable*/splash.png'), *res.glob('drawable*/ic_launcher_*.xml')]:
        old.unlink()
    (res / 'mipmap-xxxhdpi').mkdir(exist_ok=True)
    big.resize((432, 432), Image.LANCZOS).save(res / 'mipmap-xxxhdpi/ic_launcher_foreground.png')
    edge = '#%02X%02X%02X' % big.getpixel((300, 90))
    (res / 'values/ic_launcher_background.xml').write_text(
        f'<resources>\n    <color name="ic_launcher_background">{edge}</color>\n    <color name="page">#FFFFFF</color>\n</resources>\n')
    (res / 'values-night').mkdir(exist_ok=True)
    (res / 'values-night/colors.xml').write_text('<resources>\n    <color name="page">#1D0B26</color>\n</resources>\n')

    # The status bar area takes the page's own color, and the opening screen shows Chilaquil
    p = res / 'values/styles.xml'
    t = p.read_text()
    t = swap(t, '<item name="android:background">@null</item>',
             '<item name="android:background">@null</item>\n        <item name="android:windowBackground">@color/page</item>')
    t = swap(t, '<item name="android:background">@drawable/splash</item>',
             '<item name="windowSplashScreenBackground">@color/ic_launcher_background</item>\n'
             '        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>\n'
             '        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>')
    p.write_text(t)

    # Android 11 and later hide other apps unless they are named here
    p = main / 'AndroidManifest.xml'
    p.write_text(swap(p.read_text(), '</manifest>', '''
    <queries>
        <intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>
        <intent><action android:name="android.speech.action.RECOGNIZE_SPEECH" /></intent>
    </queries>
</manifest>'''))

    p = app / 'build.gradle'
    t = swap(p.read_text(), 'versionCode 1\n', f'versionCode {int(os.environ["BUILD_NUMBER"])}\n')
    version = (HERE / 'version.txt').read_text().strip()
    p.write_text(swap(t, 'versionName "1.0"', f'versionName "{version}"'))


{'web': web, 'android': android}[sys.argv[1]]()
