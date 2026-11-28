# DME: Spanish Municipalities Award

Ham2K HaLo extension for activating Spanish municipalities in URE's DME award.

Version `0.2.0` registers URE's endorsement counts as a HaLo data file. HaLo/PoLo downloads and refreshes the data through the `services.ham2k.net` proxy, including on web builds.

## Contents

- `src/`: source code and official municipality and initial endorsement snapshots.
- `manifest.json`: extension metadata.
- `dme.h2kext`: installable package for the published version.
- `build/`: compiled bundle.
- `scripts/`: scripts for updating snapshots from URE.

## Development

URE's endorsement response is registered as a `raw` data file. HaLo/PoLo schedules the download, stores a local copy, and refreshes it once a day. The source URL uses the URE route configured on `services.ham2k.net`, which also lets HaLo Web read it through the proxy. The extension processes the cached response when it loads and starts with the bundled snapshot until fresh data is available. There is no runtime download from GitHub and the extension does not set a custom User-Agent.

The current build runs inside the HaLo repository, which provides the SDK and extension tools. Copy this directory to `extensions/samples/ea3ipx-dme` in a HaLo clone, then run:

```text
node scripts/build-references.mjs
node build.mjs
npx -p @ham2k/extension-tools h2kext-pack build -o dme.h2kext
```

`node scripts/build-endorsements.mjs` can optionally refresh the bundled initial snapshot; it is no longer part of the normal build or runtime update path.

Municipal boundaries are not included in this version. The extension retains the published features: GPS search, endorsement counts, DME validation, hunting, ADIF export, and DX Cluster spotting.

## DX Cluster spotting

When a DME activity is active, `DME` appears as a source on HaLo's Spot button. The spot includes the reference at the start of the comment, for example `DME 08003 ALLELLA`. HaLo requests permission to post to DX Cluster when the extension is installed or updated.
