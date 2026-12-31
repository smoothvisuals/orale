# Órale

A free, game-style app for learning **Mexican** Spanish and slang, with Chilaquil the axolotl.

**[Open Órale](https://smoothvisuals.github.io/orale/)** · **[Android app](https://github.com/smoothvisuals/orale/releases/latest/download/Orale.apk)** · **[Computer download](https://github.com/smoothvisuals/orale/releases/latest/download/Orale.html)**

## What's inside

- 8 units and 32 lessons, from greetings to sayings, with a checkpoint at the end of each unit
- A quick level check, so you can skip what you already know
- A short explanation after every answer, right or wrong, and answers read aloud when you tap them
- A phrase of the day with its own short practice
- Flashcards in 28 categories, 14 of them everyday conversations, plus a deck of the phrases you miss most
- 10 everyday conversations, such as the corner store, the taco stand and dinner with the in-laws
- A different piñata to smash after every lesson
- 54 lotería cards to collect, from common to ultimate rare
- Daily challenges, streaks and a phrasebook
- A dark mode with true black pages, to save battery

## Android app

1. On your Android phone, download [Orale.apk](https://github.com/smoothvisuals/orale/releases/latest/download/Orale.apk) and open it.
2. If Android asks, allow your browser to install apps, then tap **Install**.

It needs Android 8 or later and works offline. To update, download the file again and install it over the old one; your progress stays.

## Put the web version on your phone

1. Open <https://smoothvisuals.github.io/orale/> on your phone.
2. **iPhone:** in Safari, tap Share, then **Add to Home Screen**.
   **Android:** in Chrome, open the menu, then tap **Install app** or **Add to Home screen**.

After you've opened it once, it also works offline.

## Use it on a computer

Open the same link, or [download Orale.html](https://github.com/smoothvisuals/orale/releases/latest/download/Orale.html) and double-click it. There is nothing to install.

## Good to know

- There is no account. Your progress is saved in your browser or in the Android app, not on a server of ours. Clearing the browser or app data erases it. If you use Android's own backup, it may include the app's progress.
- Spoken Spanish uses your device's own voices. If you hear nothing, add a Spanish (Mexico) voice in your device's settings.

## For developers

The whole app is `index.html`, with no build step. `android-app/` wraps that same page as an Android app with [Capacitor](https://capacitorjs.com), and GitHub Actions builds, signs and tests it after each change. `sw.js` and `manifest.webmanifest` make it installable and available offline.
