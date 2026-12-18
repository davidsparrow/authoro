# StemSkills

An agent skill for rebuilding or cleaning up a song from its stems, and keeping a record of how it was done. It follows the open [Agent Skills](https://agentskills.io/) format (`SKILL.md` plus references and scripts), so it works with Claude Code and with the other agents that read that format.

- **`SKILL.md`**: the workflow the agent follows.
- **`references/`**: detail the agent reads when a stage needs it: tools, transcription, instruments, comparison, clean-up, vocals, rights, keeping the record.
- **`registry/restoration-tools.json`**: clean-up tools worth trying, with what is and is not known about each.
- **`scripts/`**: four Python scripts for the song folder, MIDI clean-up, comparing a render with its reference, and checking what a clean-up tool removed.

## Install

Copy this folder into your agent's skills folder (for Claude Code, `~/.claude/skills/stemskills/`), then:

```bash
pip install numpy soundfile mido
```

Transcription, instruments, a DAW and clean-up tools are separate and yours to choose; `references/adapters.md` lists what is needed and a free way to start.

## Name

This skill was called StemSmith until 17 December 2026; that name is used by another music tool. A song folder made under the old name keeps its record in `stemsmith.json`. Rename that file to `stemskills.json` before carrying on, and log the rename.

## Related

`skills/authoro` packs a finished song's record into one file the Authoro Works Tracker adds in a single step.

## Status

First version. The bundled scripts have been run on test audio. The facts about outside tools were checked against their makers' pages on 17 December 2026. The outside tools the skill refers to have not been tested with it yet, and the skill has not been run end to end on a real song.
