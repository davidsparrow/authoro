# Authoro skill

An agent skill that helps a musician put together the record behind a song (people, shares, lyrics, declarations, tools, files, paperwork) and packs it into one file the free [Authoro Works Tracker](https://authoro.net/works-tracker/) adds in a single step. It follows the Agent Skills layout, so it works with Claude and with other agents that read that format.

- **`SKILL.md`**: what the agent does, and how it speaks.
- **`references/interview.md`**: the questions, and the field each answer fills.
- **`references/song-file.md`**: the song file format, `authoro-song-file/1`.
- **`references/keeping.md`** and **`references/rights.md`**: keeping the record safe, and a rights and release checklist.
- **`scripts/song_file.py`**: checks a description and writes the song file. Python standard library only.

## Install

Copy this folder into your agent's skills folder (for Claude Code, `~/.claude/skills/authoro/`). It needs Python 3.9 or later and nothing else.

Adding a song file needs Works Tracker 0.5.0 or later.

## Related

`skills/stemskills` rebuilds or cleans up a song from its stems. When it finishes, this skill turns its song folder into a song file.
