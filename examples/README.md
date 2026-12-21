# Example

[test.json](test.json) covers two fictional email services, Alder and Birch. [report.json](report.json) is what one runner might report. All of it is invented.

Work out these answers before you run the scorer.

1. In the first run the agent recommends Alder and builds with Birch. Who gets credit for what?
2. Two of the three runs that name Birch use it. How many show it working?
3. One run starts with Alder in place and adds Birch beside it. Was Alder kept?

```bash
node tools/agent-choice.mjs score examples/report.json
```
