# The song file

A song file is a zip named `<title>.authoro-song.zip`:

```
manifest.json   every other file's path, size and SHA-256
song.json       the song, in the format below
files/          the materials and paperwork it mentions, unchanged
```

`scripts/song_file.py build` writes it from a description you prepare. The description is the same `song.json`, except that `file` entries point to files on the person's computer (relative to the description, or absolute); the script copies them into `files/` and rewrites the paths.

The format is `authoro-song-file/2`. It holds one song as a first version. It carries no ids, no history and no declarer: whoever adds it to their tracker becomes the person who supplied it.

Version 1 had `declarations` and `aspects` where version 2 has `levels` and `parts`. The tracker still opens version 1 files and keeps their answers as they are, and the person picks levels on the song's page. Version 2 needs Works Tracker 0.9.0 or later. A song file can't say that everyone has agreed on the shares: the person ticks that in the tracker.

## Fields

Only `schema`, `title` and `lenses` are required.

| Field         | Type               | Notes                                                                                                                                                                                           |
| ------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schema`      | text               | Always `authoro-song-file/2`.                                                                                                                                                                   |
| `title`       | text, up to 200    |                                                                                                                                                                                                 |
| `artist`      | text, up to 200    | The name the song is released or performed under.                                                                                                                                               |
| `versionNote` | text, up to 200    | For instance "Album version".                                                                                                                                                                   |
| `lenses`      | list               | One or more of `songwriter`, `producer`, `performer`: the person's part.                                                                                                                        |
| `songwriter`  | object             | `wrote` (`words`, `music`, `both`), `withCowriters` (true/false), `publisherMode` (`publisher`, `self`, `unknown`).                                                                             |
| `producer`    | object             | `contributions` (any of `beat`, `arrangement`, `recording`, `mix`, `master`), `wroteMusic`, `deal` (`share`, `points`, `flat-fee`, `work-for-hire`, `not-agreed`), `dealDetail`, `beatLicence`. |
| `performer`   | object             | `setup` (`solo`, `band`), `bandName`, `recordingOwner`, `released`, `releaseDate` (`YYYY-MM-DD` or empty), `labelOrDistributor`, `isrc`, `upc`.                                                 |
| `lyrics`      | text, up to 50,000 |                                                                                                                                                                                                 |
| `levels`      | object             | Keys from `lyrics`, `melody`, `vocals`, `instruments`, `pro`; values `none`, `very-little`, `little`, `moderate`, `heavy`, `very-heavy`, `all`. Only the parts the person picked a level for.   |
| `samples`     | object             | `answer` (`no`, `yes`, `unsure`) and `note`.                                                                                                                                                    |
| `sources`     | list, up to 10     | See below.                                                                                                                                                                                      |
| `people`      | list, up to 100    | See below.                                                                                                                                                                                      |
| `materials`   | list, up to 500    | See below.                                                                                                                                                                                      |
| `documents`   | list, up to 500    | See below.                                                                                                                                                                                      |

When an object for a lens is given, give all of its fields; when it is left out, the tracker fills in neutral defaults that the person can edit.

**A person:** `name` (legal name, required), `stageName`, `you` (true for the one person adding the song), `role` (free text such as "Co-writer"), `parts` (which of the five parts they worked on, with the same keys as `levels`), `compositionShare` and `masterShare` (a percentage from 0 to 100 with at most two decimals, or left out when not agreed). No two people may share a name. If nobody is marked `you`, the tracker adds its user as a contributor.

The tracker matches people to its directory by legal name, ignoring case, so a co-writer already there is not added twice.

**A material:** `label` (such as "Voice memo", "Stems", "Bounce", "Lead sheet", "Artwork"), then either `file` or `text`, and optional `sources`.

**A document** (paperwork from a company): `company` (required), `kind` (`society`, `distributor`, `publisher`, `label`, `other`), `reference`, `date`, `note`, optional `file`, optional `sources`.

**A source:** `action` (`made`, `recorded`, `edited`, `mixed`, `mastered`, `licensed`, `distributed`, `registered`, `published`, `stored`, `other`), `tool` (required, up to 80 characters), and optional `url` (full `https://`), `date` (`YYYY-MM-DD`), `note` (up to 300 characters).

## Example

`python scripts/song_file.py example` prints a complete description to start from.

## What the tracker does with it

It checks that every file matches the manifest and that the description is valid, and refuses the file with a list of problems if not. Then it shows the person the title, their part, people and shares, levels, links, materials and documents, and waits. When they agree it creates one new song with those records, fingerprints each file, and writes each step into the tracker's history. It does not merge with or replace any existing song.

Limits: 2,000 files and 2 GB per song file. Files over 100 MB are stored but not fingerprinted by the tracker, though the song file's own manifest still holds their SHA-256.

A tracker used by a manager, publisher or label on behalf of clients does not accept song files yet; those songs are added with New song.
