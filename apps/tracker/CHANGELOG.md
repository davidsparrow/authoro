# Song Tracker changelog

Each release is one file, `authoro-song-tracker.html`, published with its SHA-256 checksum on the [releases page](https://github.com/davidsparrow/authoro/releases). The release workflow takes its notes from the section below that matches the version.

## 0.3.0

- **Add a song from a file.** The Songs page has a new **Add from a file** button. It opens a song file (`.authoro-song.zip`): one song with its people, shares, lyrics, declarations, links, materials and paperwork, prepared outside the tracker, for example by the Authoro agent skill. The tracker checks every file against its fingerprint, shows you what the song file says, and adds the song only when you agree. Everything in it is then recorded as supplied by you, and nothing already in your tracker is changed. This is for your own songs; a representative adds a client's song with New song.
- **More audio files are recognised.** M4A, AAC, FLAC, AIFF, Ogg, Opus and MIDI files that arrive without a type are now treated as audio.

## 0.2.0

- **Links: where each song and file came from.** Every song has a new **Links** tab, and every material and outside document has **+ Where it came from**. Say what happened and where, such as "Mastered with LANDR", "Distributed through DistroKid", "Registered with BMI" or "Stored at Dropbox", with a link back, a date and a note. Links are marked Author supplied: the tracker keeps your words and the link, and never opens or checks them.
- **Storage links stay with you.** The export pack you send to collaborators carries your other links, but never a "Stored at" link, because a share link often opens a folder for anyone who has it.
- **Dates show the right day.** In time zones west of Greenwich, such as the Americas, dates on outside documents showed the day before the one you entered. They now show the day you entered.
- **Backups.** Backups use a new version of the tracker's format, to hold links. This version still opens every backup made before. An older copy of the tracker won't open a backup made by this one, rather than quietly losing its links, so if you keep a downloaded copy, download this one too.

## 0.1.2

- **No error in the browser console.** Opening the tracker logged "Refused to evaluate a string as JavaScript". The library that checks records tried once to compile code at runtime, the tracker's security policy blocked it as designed, and nothing broke, but the error looked alarming. The library is now told not to try.

## 0.1.1

- **Clearer advice on backups.** The note on the setup screen and the storage page now says to press **Back up** often, that each backup downloads one .zip of everything to your computer, and that importing that .zip at [authoro.net/app/](https://authoro.net/app/) moves your songs to a steadier home. When the Authoro registry opens, the same .zip will bring them into it.
- **Lists keep their order.** Files added in the same instant, and versions made one after another, now come back in the same order after a backup is restored or the tracker is reopened.

## 0.1.0

The first release of the Authoro Song Tracker: a free, offline record of your songs in one HTML file. Download it, open it in Chrome, Edge, Firefox or Safari, and start. No account, and nothing is sent anywhere.

- **An interview that fits what you do**, for songwriters, producers, performing artists, and the managers, publishers and labels who represent them. Each song shows only the sections its lenses need.
- **Songs and versions**: first versions, demos, remixes, radio edits, live takes and translations, linked together.
- **People and shares**: composition and master shares to two decimal places, checked against 100%, with a printable split sheet and an export pack to send to everyone on the song.
- **Files**: voice memos, demos, artwork, video and lyrics, each fingerprinted with SHA-256 on your machine.
- **Outside documents**: licences, registrations and statements, each labelled with the company it came from.
- **Aspect stamps**: what you declared about how each part of a song was made, always marked Author supplied.
- **History**: every change is logged in a chain, so gaps and edits show.
- **Backups**: one zip with every record and file and a manifest of fingerprints, re-checked on import.

Your records live in this browser's storage. Make a backup regularly, and use a backup to move between the downloaded file, [authoro.net/app](https://authoro.net/app/) and other computers: each keeps its own records.
