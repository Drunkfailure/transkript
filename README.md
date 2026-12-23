# Transkript: free voice dictation & meeting notetaker for Mac and Windows

**Hold a key. Speak. Let go.** Clean text lands wherever your cursor is — plus an AI meeting notetaker with speaker labels, summaries, slide capture, and one-click drafts.

## ⬇ Download

Pick the file for your computer — Mac and Windows builds are in the same release:

| Computer | Download |
| --- | --- |
| Mac with Apple Silicon (M1 and newer) | [**Transkript-Mac-arm64.dmg**](https://github.com/Drunkfailure/transkript/releases/download/v1.3.1/Transkript-Mac-arm64.dmg) |
| Intel Mac | [**Transkript-Mac-x64.dmg**](https://github.com/Drunkfailure/transkript/releases/download/v1.3.1/Transkript-Mac-x64.dmg) |
| Windows 10 / 11 | [**Transkript-Windows.zip**](https://github.com/Drunkfailure/transkript/releases/download/v1.3.1/Transkript-Windows.zip) (portable) · [**Transkript.Setup.1.3.1.exe**](https://github.com/Drunkfailure/transkript/releases/download/v1.3.1/Transkript.Setup.1.3.1.exe) (installer) |

All versions are on the [releases page](https://github.com/Drunkfailure/transkript/releases).

One codebase runs on both platforms. Transkript detects which one you're on and uses the native key listener, recorder, paste and floating pill for it.

## Features

- **Dictation:** Hold to talk · Hands-free (double-tap to lock) · Auto clean-up · Backtrack ("2, actually 3") · Smart lists · Voice commands ("new line", "press enter") · Command Mode ("Hey Transkript, make this formal")
- **Context-aware:** Per-app auto-style (Slack → Chat, Mail → Email, Cursor/VS Code → Code / IDE) · Developer / Vibe Coding mode (`camelCase`, `snake_case`, file paths) · Surrounding-selection context for names & spelling
- **Notes & Meeting Notetaker:** In-app voice notes · Auto-detect meetings (Zoom, Google Meet, Teams, FaceTime) · Mic + system audio recording · Voice-based speaker diarization (`You:`, `Speaker 1`, `Speaker 2`, or names once identified) · Summaries, decisions & action items · Automatic slide capture during screen shares · One-click drafts (Follow-up email, Slack update, Project brief)
- **Polish:** Light / Dark / System theme · Start & stop sound cues · Retry last recording · Launch at login · Dictionary · Snippets · Any language · Mic picker · Usage bar

## Setup on Mac (2 minutes)

1. **Open the .dmg and drag Transkript into Applications.**
   The first time, right-click Transkript and choose **Open**, then **Open** again. If macOS still blocks it, go to **System Settings → Privacy & Security** and click **Open Anyway** (unsigned build).
2. **Allow Microphone and Accessibility** (plus **Screen Recording** to capture other speakers and slides in meetings).
3. **Paste a free Groq key** into Settings. Get one at [console.groq.com/keys](https://console.groq.com/keys).
4. **Hold Right ⌥ Option, speak, release.** A small orange pill shows while you talk, and your text pastes at the blinking cursor in any app.

## Setup on Windows (2 minutes)

1. **Run `Transkript.Setup.1.3.1.exe`** (or unzip `Transkript-Windows.zip` and open `Transkript.exe`).
   If Windows shows a blue warning, click **More info → Run anyway** (unsigned build).
2. **Paste a free Groq key** into Settings. Get one at [console.groq.com/keys](https://console.groq.com/keys).
3. **Pick your talk key** in Settings, then hold it to talk and release to paste.

## Privacy

Transkript runs on your computer. Audio is sent to Groq only to be transcribed, using your own key. Data is stored locally in `~/.transkript` (automatically migrated from `~/.voxa` if upgrading).

## Build it yourself

```
npm install
npm start          # run on the platform you're on
npm run dist:mac   # Mac: Transkript-Mac-arm64.dmg and Transkript-Mac-x64.dmg
npm run dist:win   # Windows installer
```
