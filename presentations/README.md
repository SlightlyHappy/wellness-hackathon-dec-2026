# Carewell presentations

[Carewell Hackathon Pitch, final two-minute deck](Carewell-Hackathon-Pitch-2min-Reports.pptx) includes six slides, a 45-second demo and scannable demo codes on the opening and closing slides. Slide 4 shows how carers can turn selected logs into printable evidence reports for NHS, council and benefits processes.

PPT Master is pinned as a Git submodule. After cloning this repository, run:

```powershell
git submodule update --init -- tools/ppt-master
```

In Codex, ask **“Use $ppt-master to build a Carewell presentation from the repository.”** The installed skill runs on request. The submodule contains the matching upstream workflow and exporter under `tools/ppt-master/skills/ppt-master`.

For a fresh Python environment, the native PowerPoint exporter needs `python-pptx`. Install the full skill requirements only if you need its other conversion or image tools.
