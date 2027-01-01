# 🎧 ISO pod — Feedback & Suggestions Log

> Automated log of bug reports, feature ideas, UI suggestions, and live audio diagnostics submitted directly from **ISO pod** (`Feedback & Suggestions`).

### 📌 Legend & Guide

- **Status:** `🟡 Open` (Pending review / fix) • `✅ Fixed` (Resolved / implemented)
- **Priority:** `🟢 Low` (Minor polish) • `🟠 Medium` (Annoying) • `🔴 High / Urgent` (Breaks flow)
- **Report Types:** `🐛 Bug Report` • `💡 Feature Idea` • `🎨 UI / Design` • `❤️ General`

---

## 📊 Summary Table

| # | Status | Submitted (UTC) | Type & Category | Priority | OS | Summary | Device ID | Route | Audio Device |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | 🟡 Open | `2026-12-02 19:27` | 🐛 Audio / Playback | 🟠 `Medium` | `Windows` | bohat bakchodi hai boss | `—` | `/home` | Headphones (Audio hs 2.0 headset) (31b2:1132) |
| 2 | 🟡 Open | `2026-12-02 19:53` | 🐛 Bug Report • Audio / Playback | 🟠 `Medium` | `Windows` | demo 2 | `83c5eacf-1eea-4310-b1e0-9ce5f57df5d2` | `/home` | Headphones (Audio hs 2.0 headset) (31b2:1132) |
| 3 | 🟡 Open | `2026-12-12 15:34` | 💡 Feature Request • Suggestion / Feature | 🟠 `Medium` | `Windows` | last.fm integration | `8b152c08-8f13-46ac-bcf6-b61d1fa8ef37` | `/` | System Default |
| 4 | 🟡 Open | `2027-01-01 15:48` | 💡 Feature Request • Suggestion / Feature | 🟠 `Medium` | `Linux` | discord rpc | `a72bde42-ce6d-4cf1-aed4-aac9c399d948` | `/settings` | Audio Output 1 |
| 5 | 🟡 Open | `2027-01-01 15:50` | 💡 Feature Request • Suggestion / Feature | 🟠 `Medium` | `Linux` | Discord RPC | `a72bde42-ce6d-4cf1-aed4-aac9c399d948` | `/settings` | Audio Output 1 |

---

## 📝 Detailed Entries

### - [ ] `2026-12-02 19:27 UTC` • 🐛 **Audio / Playback** — bohat bakchodi hai boss

- **Status:** 🟡 `Open`
- **Priority & OS:** 🟠 `Medium` • `Windows`
- **Device ID:** `—`
- **Description:**
  - _No additional description provided._

| Field | Value |
| :--- | :--- |
| **Timestamp** | `2026-12-02T19:27:08.204Z` |
| **Route & Viewport** | `/home` (`1536x695`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `typewriter` |
| **Audio Device** | Headphones (Audio hs 2.0 headset) (31b2:1132) (`DAC Direct: ON`, `Unity Lock: ON`) |
| **Playback** | `paused` — Gehra Hua (From "Dhurandhar") (`WEB` • `AAC` `128kbps` `44100Hz`) |

<details>
<summary>🔍 Raw Diagnostics &amp; Logs</summary>

```json
{
  "timestamp": "2026-12-02T19:26:57.601Z",
  "route": "/home",
  "viewport": "1536x695",
  "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
  "ui": {
    "uiMode": "primary",
    "visualizerMode": "bars",
    "lyricRevealEffect": "typewriter"
  },
  "playback": {
    "status": "paused",
    "track": {
      "videoId": "i1o1p_DD6TU",
      "title": "Gehra Hua (From \"Dhurandhar\")",
      "artist": "Shashwat Sachdev, Arijit Singh, Armaan Khan, Irshad Kamil",
      "client": "WEB",
      "codec": "AAC",
      "mode": "direct",
      "bitrateKbps": 128,
      "sampleRateHz": 44100
    }
  },
  "audioDevice": {
    "label": "Headphones (Audio hs 2.0 headset) (31b2:1132)",
    "dacDirectMode": true,
    "lockUnityVolume": true
  },
  "recentLogs": [
    "[info] InnerTube ready in 121ms (WEB 2.20260623.01.00, player skipped)"
  ]
}
```

</details>

---

### - [ ] `2026-12-02 19:53 UTC` • 🐛 **Bug Report • Audio / Playback** — demo 2

- **Status:** 🟡 `Open`
- **Priority & OS:** 🟠 `Medium` • `Windows`
- **Selected Tags:** `—`
- **Device ID:** `83c5eacf-1eea-4310-b1e0-9ce5f57df5d2`
- **Description:**
  - this is just to test the feedback system

| Field | Value |
| :--- | :--- |
| **Timestamp** | `2026-12-02T19:53:16.145Z` |
| **Route & Viewport** | `/home` (`1536x695`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `typewriter` |
| **Audio Device** | Headphones (Audio hs 2.0 headset) (31b2:1132) (`sinkId: default`, `DAC Direct: ON`, `Unity Lock: ON`) |
| **Playback** | `paused` — Gehra Hua Eclipsa Audio (`WEB` • `AAC` `128kbps` `44100Hz`) |

<details>
<summary>🔍 Raw Diagnostics &amp; Logs</summary>

```json
{
  "timestamp": "2026-12-02T19:52:17.688Z",
  "deviceId": "83c5eacf-1eea-4310-b1e0-9ce5f57df5d2",
  "reportType": "Bug Report",
  "priority": "Medium",
  "platform": "Windows",
  "tags": [],
  "route": "/home",
  "viewport": "1536x695",
  "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
  "ui": {
    "uiMode": "primary",
    "visualizerMode": "bars",
    "lyricRevealEffect": "typewriter"
  },
  "playback": {
    "status": "paused",
    "track": {
      "videoId": "NWXrucWPE_E",
      "title": "Gehra Hua Eclipsa Audio",
      "artist": "Shashwat Sachdev, Arijit Singh, Armaan Khan",
      "client": "WEB",
      "codec": "AAC",
      "mode": "direct",
      "bitrateKbps": 128,
      "sampleRateHz": 44100
    }
  },
  "audioDevice": {
    "deviceId": "default",
    "label": "Headphones (Audio hs 2.0 headset) (31b2:1132)",
    "dacDirectMode": true,
    "lockUnityVolume": true
  },
  "recentLogs": [
    "[info] InnerTube ready in 115ms (WEB 2.20260623.01.00, player skipped)"
  ]
}
```

</details>

---

### - [ ] `2026-12-12 15:34 UTC` • 💡 **Feature Request • Suggestion / Feature** — last.fm integration

- **Status:** 🟡 `Open`
- **Priority & OS:** 🟠 `Medium` • `Windows`
- **Selected Tags:** —
- **Device ID:** `8b152c08-8f13-46ac-bcf6-b61d1fa8ef37`
- **Description:**
  - pls bring last.fm feature

| Field | Value |
| :--- | :--- |
| **Timestamp** | `2026-12-12T15:34:04.606Z` |
| **Route & Viewport** | `/` (`unknown`) |
| **UI & Effects** | `default` • Visualizer: `bars` • Lyrics FX: `none` |
| **Audio Device** | System Default (`sinkId: default`, `DAC Direct: OFF`, `Unity Lock: OFF`) |
| **Playback** | idle |

<details>
<summary>🔍 Raw Diagnostics &amp; Logs</summary>

```json
{
  "deviceId": "8b152c08-8f13-46ac-bcf6-b61d1fa8ef37",
  "reportType": "Feature Request",
  "priority": "Medium",
  "platform": "Windows"
}
```

</details>

---

### - [ ] `2027-01-01 15:48 UTC` • 💡 **Feature Request • Suggestion / Feature** — discord rpc

- **Status:** 🟡 `Open`
- **Priority & OS:** 🟠 `Medium` • `Linux`
- **Selected Tags:** —
- **Device ID:** `a72bde42-ce6d-4cf1-aed4-aac9c399d948`
- **Description:**
  - website pr bhi discord rpc leke aao

| Field | Value |
| :--- | :--- |
| **Timestamp** | `2027-01-01T15:48:44.240Z` |
| **Route & Viewport** | `/settings` (`1366x647`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `fluid` |
| **Audio Device** | Audio Output 1 (`sinkId: default`, `DAC Direct: OFF`, `Unity Lock: OFF`) |
| **Playback** | paused — Asa Nina Labna (WEB • AAC 128kbps 44100Hz) |

<details>
<summary>🔍 Raw Diagnostics &amp; Logs</summary>

```json
{
  "timestamp": "2027-01-01T15:48:16.341Z",
  "deviceId": "a72bde42-ce6d-4cf1-aed4-aac9c399d948",
  "reportType": "Feature Request",
  "priority": "Medium",
  "platform": "Linux",
  "route": "/settings",
  "viewport": "1366x647",
  "userAgent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
  "ui": {
    "uiMode": "primary",
    "visualizerMode": "bars",
    "lyricRevealEffect": "fluid"
  },
  "playback": {
    "status": "paused",
    "track": {
      "videoId": "vlRC9Z9gQJI",
      "title": "Asa Nina Labna",
      "artist": "Mohd Shakoor, AJ",
      "client": "WEB",
      "codec": "AAC",
      "mode": "direct",
      "bitrateKbps": 128,
      "sampleRateHz": 44100
    }
  },
  "audioDevice": {
    "deviceId": "default",
    "label": "Audio Output 1",
    "dacDirectMode": false,
    "lockUnityVolume": false
  },
  "recentLogs": [
    "[info] InnerTube ready in 10049ms (WEB 2.20260623.01.00, player skipped)"
  ]
}
```

</details>

---

### - [ ] `2027-01-01 15:50 UTC` • 💡 **Feature Request • Suggestion / Feature** — Discord RPC

- **Status:** 🟡 `Open`
- **Priority & OS:** 🟠 `Medium` • `Linux`
- **Selected Tags:** —
- **Device ID:** `a72bde42-ce6d-4cf1-aed4-aac9c399d948`
- **Description:**
  - Add Discord RPC on webs player

| Field | Value |
| :--- | :--- |
| **Timestamp** | `2027-01-01T15:50:05.725Z` |
| **Route & Viewport** | `/settings` (`1366x647`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `fluid` |
| **Audio Device** | Audio Output 1 (`sinkId: default`, `DAC Direct: OFF`, `Unity Lock: OFF`) |
| **Playback** | paused — Asa Nina Labna (WEB • AAC 128kbps 44100Hz) |

<details>
<summary>🔍 Raw Diagnostics &amp; Logs</summary>

```json
{
  "timestamp": "2027-01-01T15:48:16.341Z",
  "deviceId": "a72bde42-ce6d-4cf1-aed4-aac9c399d948",
  "reportType": "Feature Request",
  "priority": "Medium",
  "platform": "Linux",
  "route": "/settings",
  "viewport": "1366x647",
  "userAgent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
  "ui": {
    "uiMode": "primary",
    "visualizerMode": "bars",
    "lyricRevealEffect": "fluid"
  },
  "playback": {
    "status": "paused",
    "track": {
      "videoId": "vlRC9Z9gQJI",
      "title": "Asa Nina Labna",
      "artist": "Mohd Shakoor, AJ",
      "client": "WEB",
      "codec": "AAC",
      "mode": "direct",
      "bitrateKbps": 128,
      "sampleRateHz": 44100
    }
  },
  "audioDevice": {
    "deviceId": "default",
    "label": "Audio Output 1",
    "dacDirectMode": false,
    "lockUnityVolume": false
  },
  "recentLogs": [
    "[info] InnerTube ready in 10049ms (WEB 2.20260623.01.00, player skipped)"
  ]
}
```

</details>

---
