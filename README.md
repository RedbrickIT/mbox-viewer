# MBOX Viewer

A fast, read-only desktop viewer for `.mbox` mail archives (Gmail Takeout, Thunderbird, Apple Mail exports, etc.). Built with Electron, Vite, React, shadcn/ui and Phosphor icons.

- Opens mbox files read-only. The file is streamed and indexed, never modified.
- Shows HTML mail in a sandboxed frame. Remote images load only for the message you have open, and can be blocked per message; plain-text mail renders natively.
- Previews attachments (images, PDFs, calendar invites, text, audio/video), saves them, or opens them in the default app.
- Exports one message, or every message in the current results, as HTML, plain text, or the original `.eml`.
- Searches and filters with a sidebar of facets (senders, domains, labels, attachment types, years). Click a facet to show only those messages; click the eye to hide them.
- Lets you stack rules from the filter button. Each rule can show or hide matches, and rules can be set to match all or any.
- Has light, dark and system themes.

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

To regenerate the app icon after editing `resources/icon.svg`, run `npm run icons`.
