# Voxa: free voice dictation for Mac and Windows

**Hold a key. Speak. Let go.** Clean text lands wherever your cursor is.
Use it for essays, code, and talking to your AI. You speak about 3x faster than you type.

## ⬇ Download

Pick the file for your computer — Mac and Windows builds are in the same release:

| Computer | Download |
| --- | --- |
| Mac with Apple Silicon (M1 and newer) | [**Voxa-Mac-arm64.dmg**](https://github.com/Drunkfailure/voxa/releases/download/v1.2.0/Voxa-Mac-arm64.dmg) |
| Intel Mac | [**Voxa-Mac-x64.dmg**](https://github.com/Drunkfailure/voxa/releases/download/v1.2.0/Voxa-Mac-x64.dmg) |
| Windows 10 / 11 | [**Voxa-Windows.zip**](https://github.com/Drunkfailure/voxa/releases/download/v1.2.0/Voxa-Windows.zip) (portable) · [**Voxa Setup 1.2.0.exe**](https://github.com/Drunkfailure/voxa/releases/download/v1.2.0/Voxa%20Setup%201.2.0.exe) (installer) |

All versions are on the [releases page](https://github.com/Drunkfailure/voxa/releases).

One codebase runs on both platforms. Voxa detects which one you're on and uses the native key listener, recorder, paste and floating pill for it.

## Features

Hold to talk · Hands-free (double-tap to lock) · Auto clean-up · Backtrack ("2, actually 3") · Smart lists · Voice commands ("new line", "press enter") · Command Mode ("Hey Voxa, make this formal") · Styles · Dictionary · Snippets · Any language · Mic picker · Usage bar

## Setup on Mac (2 minutes)

1. **Open the .dmg and drag Voxa into Applications.**
   The first time, right-click Voxa and choose **Open**, then **Open** again. If macOS still blocks it, go to **System Settings → Privacy & Security** and click **Open Anyway**. This happens because the app isn't notarized by Apple.
2. **Allow the Microphone**, then **turn Voxa on under Accessibility.** Voxa shows a banner with buttons for both. Accessibility lets it notice your talk key in other apps and paste at your cursor.
3. **Paste a free Groq key** into Settings. Get one at [console.groq.com/keys](https://console.groq.com/keys).
4. **Hold Right ⌥ Option, speak, release.** A small orange pill shows while you talk, and your text pastes at the blinking cursor in any app. You can change the talk key in Settings. Modifier keys (Option, Command, Control) work best on a Mac.

Closing the window keeps Voxa running in the menu bar. Click the menu bar icon to reopen it, or press Cmd+Q to quit. Voxa puts your previous clipboard back after it pastes.

## Setup on Windows (2 minutes)

1. **Unzip** the download and open `Voxa.exe`.
   If Windows shows a blue warning, click **More info**, then **Run anyway**. It shows because the app isn't code-signed.
2. **Paste a free Groq key** into Settings. Get one at [console.groq.com/keys](https://console.groq.com/keys).
3. **Pick your talk key.** Click the Talk key box and press the key you want. That key stops typing while it's bound, so choose one you never use.
4. **Hold the key, speak, release.** Your text pastes at the blinking cursor in any app.

Closing the window keeps Voxa running in the system tray. Right-click the tray icon to quit.

## Privacy

Voxa runs on your computer. Audio is sent to Groq only to be transcribed, using your own key.

## Build it yourself

```
npm install
npm start          # run on the platform you're on
npm run dist       # build for the platform you're on
npm run dist:mac   # Mac: Voxa-Mac-arm64.dmg and Voxa-Mac-x64.dmg (run on a Mac)
npm run dist:win   # Windows installer (run on Windows)
```

When running with `npm start` on a Mac, macOS asks for Accessibility access for the app you launched it from (Terminal, your editor, or Electron). Builds are ad-hoc signed, so after installing a new build you may need to switch Voxa off and on again under Accessibility.
