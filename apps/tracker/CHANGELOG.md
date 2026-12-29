# Works Tracker changelog

The Works Tracker was the Song Tracker until 0.5.0. Each release is one file, `authoro-works-tracker.html` (`authoro-song-tracker.html` before 0.5.0), published with its SHA-256 checksum on the [releases page](https://github.com/davidsparrow/authoro/releases). The release workflow takes its notes from the section below that matches the version.

## 0.9.0

- **SplitMark replaces the stamps.** Each song now has one small mark instead of five stamps. Five strips show how much AI you say was used for the lyrics, the melody, the vocals, the instruments, and the production, mix and master. Two more show how the song and the recording are shared. You'll see it on the song's page, in your song list, on the split sheet and in the Authoro Kit, where `splitmark.svg` replaces `stamps.svg`.
- **You pick a level.** For each part, choose none, very little, little, moderate, heavy, very heavy or all. Nothing measures or checks it, no percentage is ever shown, and the parts are never added up. A part you leave alone is a dotted outline.
- **Your old answers are kept.** The tracker used to ask only whether AI was used, not how much, so it can't turn those answers into levels for you. The strips start dotted, and each old answer is shown beside its strip, word for word, until you pick. "Instruments and production" was one part and is now split between two strips, so that answer is shown beside both. What people worked on keeps its old wording until you change it.
- **Tick when everyone has agreed.** Once a strip's shares total exactly 100.00, you can tick it to say everyone who needs to agree has agreed. If the shares or the people change, the tick clears, and the history says why.
- **Save it as a picture.** PNG or SVG, light or dark, with a solid background or a clear one. The shares stay hidden unless you turn them on for that song. Keep it off the cover you send to stores: Apple's rules on cover art could get a release turned down.
- **Shares for the whole song.** People and shares can now hold both kinds of share whatever your part was. Press **Add master shares** or **Add composition shares** to fill in the other strip.
- **Backups and song files.** Backups from every earlier version still import, and so do earlier song files. Backups and song files made from now on need 0.9.0 or later. If you use a downloaded copy, don't go back to an older one with the same records: it doesn't know about levels and would drop them from any song it saves.
- **Also new since 0.8.0:** a shorter welcome, and a steaming cup at the end of the coffee strip. They were written up as 0.8.1, which wasn't released on its own.

## 0.8.1

Not released on its own. These changes came out with 0.9.0.

- **A shorter welcome.** The first screen now says what matters in a short list: no login, nothing uploaded, what deletes your records, and what's coming. The details for your browser are still under **Your data**. In a Safari tab, the first screen also keeps the note about Safari's 7-day rule.
- **A cup at the end.** The last drawing in the coffee strip is now a steaming cup of coffee.

## 0.8.0

- **One header, on the website and in the tracker.** The tracker's header now matches the rest of authoro.net: the green Authoro seal and name, which lead to the website, then the tracker's name and version. **Songs**, **People** and **Your data** moved to the right, and there's a menu with the website's pages. In a narrow window, where Songs, People and Your data used to disappear, they're in the menu too.
- **A badge that says whether you're backed up.** The button is now **Backup Now**. An orange warning triangle on its corner means something isn't in a backup yet; once everything is, it becomes a green calendar page with the day of your last backup. Hover over it for the full date, for example "Last Backup: Fri September 25, 2026 9:21pm". It turns orange again as soon as you change something, rather than after 7 days. Restoring a backup counts as having one.
- **The website's type and buttons.** Text is now set in Lato, as on the website, and every button has the website's rounded shape. Carrying Lato inside the file makes the download about 850 KB, up from 435 KB.

## 0.7.0

- **Required fields say so.** Every field and question you must answer now has an amber outline and an amber **Required** tag until you fill it in: your name and role when you set up, a song's title and the questions the tracker can't go on without, and the company on an outside document. Once there's an answer the amber goes, and the field's focus ring turns grey instead of green. Optional fields look as before.
- **A cup of coffee for progress.** The thin bars above each question of a new song are now eight small drawings of a cup of coffee being made: plant, harvest, dry, ship, roast, grind, pour and sip. They start dark and light up to a warm white as you answer; the one you're on is half lit, and the last question is always the sip. The set-up screen shows the strip too, still dark. With reduced motion turned on, they change without fading.

## 0.6.0

- **A recording's own date.** Many recordings carry the date they were made inside the file: an M4A or MOV from a phone in its movie header, a broadcast WAV in its `bext` chunk. When a material has one, the tracker now says so under the file, for example "This file's own details give 18 July 2023 as its recording date", and offers to note it. **Note this date** opens a "Recorded with" entry with that date and the note "Date from the file's own details"; you name the device or app and press Add. Nothing is added for you, and like everything else it's marked Author supplied. The date is read from the copy in your browser, a few bytes at a time, so it works for files you added before this release too. Some devices write local time rather than UTC, so the date can be a day out: check it against the device.
- **Notes that say what matters.** A "Registered with" entry now asks what the registration covers, the song, the recording or both, and its number. A "Published on" entry asks what listeners could do there: stream, download or remix. Both can matter later, for example in deciding whether a version counts as published.
- **Two short guides.** Materials has **What to keep for each song**, and Outside documents has **Before you sign**: ten questions to ask a distributor, a sync agency, a publisher or an administrator. Both stay folded away until you open them.

## 0.5.0

- **The Song Tracker is now the Works Tracker.** Authoro is for every kind of creative work, and the tracker's name now says so. Songs are still the first kind of work it keeps; other kinds follow. Your records stay where they are: the tracker uses the same storage in your browser as before.
- **A new file name.** The download is now `authoro-works-tracker.html`. The web version at [authoro.net/app](https://authoro.net/app/) carries on as before. If you use a downloaded copy, press **Back up** in it before you switch, then open the new file; if your songs aren't there, import the backup.
- **Add a song from a file.** The Songs page has a new **Add from a file** button. It opens a song file (`.authoro-song.zip`): one song with its people, shares, lyrics, declarations, links, materials and paperwork, prepared outside the tracker, for example by the Authoro agent skill. The tracker checks every file against its fingerprint, shows you what the song file says, and adds the song only when you agree. Everything in it is then recorded as supplied by you, and nothing already in your tracker is changed. This is for your own songs; a representative adds a client's song with New song.
- **More audio files are recognised.** M4A, AAC, FLAC, AIFF, Ogg, Opus and MIDI files that arrive without a type are now treated as audio.

## 0.4.0

- **Keep your records apart from Safari.** In a Safari tab, the web version at [authoro.net/app](https://authoro.net/app/) now says how to add it as an app: **Add to Home Screen** on an iPhone or iPad, or File > **Add to Dock** on a Mac with macOS Sonoma or later. An app added from Safari keeps its own records, apart from Safari's, and Apple exempts Home Screen apps from the rule that deletes a website's data after 7 days of using Safari without opening it. The app starts empty, so the note says to back up in Safari and import the backup in the app. A short note above your songs says the same until you hide it.
- **A name and an icon.** The web version now has a web app manifest and icons, so it lands on a Home Screen or Dock with its name and the Authoro seal. On an iPhone or iPad before iOS 26 it also opens as an app rather than in Safari. The page's security policy allows only those files, from the same address, and it still can't send anything anywhere.
- **The app knows it's an app.** Opened from a Home Screen or Dock, the tracker says what deletes its records there, instead of naming a browser setting that doesn't apply. On an iPhone it used to name Chrome's setting, because a Home Screen app leaves Safari's name out of what it tells websites.
- None of the three changes above touch the downloaded file.
- **Save a backup where you choose.** In Chrome and Edge, **Back up** opens a Save dialog, so you pick the folder and the name; it opens where you saved the last one. On an iPhone or iPad, once the backup is ready, **Save it…** opens the share sheet, where **Save to Files** picks a folder, such as one in iCloud Drive. Safari on a Mac and Firefox still put it in your Downloads folder, and "Your data" says how to make them ask where each time. This works in the downloaded file too.
- **A backup counts once it's saved.** Closing the Save dialog or the share sheet leaves the last backup date as it was, and adds nothing to the history.

## 0.3.0

- **The Authoro Kit replaces the export pack.** **Download the Authoro Kit** on a song gives one zip with everything about the song and every version of it, to send to a lawyer, a manager or a collaborator. `index.html` is a summary you can read or print to PDF: what you said about each version, the people and shares, where it was made, kept or sent, the paperwork, the files, and the song's history. Each version has its own folder with its split sheet, stamp sheet, draft, lyrics and files. `fingerprints.txt` lists the SHA-256 of every file, so anyone can check a copy with `shasum -a 256 -c fingerprints.txt`, and the summary says whether each file still matches the fingerprint the tracker recorded when you added it. A README says plainly that everything is Author supplied, that dates come from your computer's clock, and that the kit isn't a legal document. Your notes and "Stored at" links stay out unless you tick them in.
- **Plain warnings about what deletes your records.** The note on the welcome screen and the storage page now names the setting that deletes the tracker's records in your browser: "Cookies and other site data" in Chrome and Edge, "Cookies and site data" in Firefox, and **Clear History** in Safari. It says that clearing only your history or cached files doesn't touch them (except in Safari), that a private window keeps nothing once it's closed, and that Safari deletes the web version's data once you've used Safari for 7 days without opening it. The storage page adds that clearing data yourself deletes it even when the browser promised to keep it.
- **No "steadier home" claim.** The note no longer calls the web version a steadier home than the downloaded file: in Safari it's the other way round. It says the two keep separate records, and a backup moves you between them.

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
