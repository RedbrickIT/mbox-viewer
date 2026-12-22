# MBOX Viewer

A fast, read-only desktop viewer for `.mbox` mail archives (Gmail Takeout, Thunderbird, Apple Mail exports, etc.). Built with Electron, Vite, React, shadcn/ui and Phosphor icons.

- Opens mbox files read-only. The file is streamed and indexed, never modified.
- Shows HTML mail in a sandboxed frame. Remote images load only for the message you have open, and can be blocked per message; plain-text mail renders natively.
- Previews attachments (images, PDFs, calendar invites, text, audio/video), saves them, or opens them in the default app.
- Exports one message, or every message in the current results, as HTML, plain text, or the original `.eml`.
- Searches and filters with a sidebar of facets (senders, domains, labels, attachment types, years). Click a facet to show only those messages; click the eye to hide them.
- Lets you stack rules from the filter button. Each rule can show or hide matches, and rules can be set to match all or any.
- Has light, dark and system themes.
- Checks GitHub for a new release once per launch, and can install it without leaving the app.

## Search syntax

Plain words search everywhere (subject, people, body, attachment names). Prefix any term with `-` to exclude it.

| Syntax | Meaning |
| --- | --- |
| `from:` `to:` `subject:` `body:` | Field contains text |
| `domain:google.com` | Sender domain (includes subdomains) |
| `label:inbox` | Gmail label / folder |
| `list:` | Mailing list id |
| `has:attachment` `has:pdf` `type:image` | Attachments |
| `filename:invoice` | Attachment name |
| `is:unread` `is:starred` `is:reply` `is:forward` `is:newsletter` `is:calendar` | Message kind |
| `after:2024-01-01` `before:2024-06-30` `on:2024-03-05` `newer:30` | Dates (newer = last N days) |
| `larger:5mb` `smaller:100kb` | Message size |

Example: `invoice has:pdf after:2024-01-01 -from:calendar-notification@google.com`

## Development

```bash
npm install
npm run dev
```

## Building

macOS (Apple Silicon, `.dmg`):

```bash
npm run dist:mac
```

Windows (x64, NSIS installer). This can be built from macOS:

```bash
npm run dist:win
```

Output goes to `release/<version>/`. Builds are unsigned (the macOS build is ad-hoc signed), so on first launch macOS needs right-click → Open, and Windows SmartScreen needs "More info → Run anyway".

The website in `web/` is plain HTML and CSS, and is published to GitHub Pages when a change to it lands on `main`. Its screenshots come from the real app running on a made-up mailbox. To retake them, run `npm run screenshots`. To explore that mailbox yourself, add `-- --keep-open`.

To regenerate the app icon after editing `resources/icon.svg`, run `npm run icons`.

## Releasing

Installed copies offer an update when the latest GitHub release has a higher version than their own.

1. Bump the version: `npm version <x.y.z> --no-git-tag-version`, then commit it.
2. Run `npm run dist:mac` and `npm run dist:win`.
3. Create a GitHub release tagged `v<x.y.z>`, matching the version in `package.json`.
4. Attach the `.dmg` and `.exe` before publishing. The names must still end in `arm64.dmg` and `x64.exe`. A platform without an installer isn't offered the update.

Drafts and pre-releases are ignored, as are tags that aren't plain `x.y.z` versions.

Downloads are checked against the SHA-256 digest GitHub publishes for each asset. Builds aren't signed with a developer certificate, so anyone who can publish a release in this repo can ship an update to every user.
