# DME: Spanish Municipalities Award

Ham2K HaLo extension for activating Spanish municipalities in URE's DME award.

The previously published version is `0.1.2`. Version `0.1.3` adds an endorsement download fallback: it tries URE first, then the snapshot hosted on GitHub.

## Contents

- `src/`: source code and official municipality and endorsement snapshots.
- `manifest.json`: extension metadata.
- `dme.h2kext`: installable package for the published version.
- `build/`: compiled bundle.
- `scripts/`: scripts for updating snapshots from URE.

## Development

On startup, the extension first tries to download endorsement counts directly from URE using a Chrome User-Agent. If URE rejects the request or HaLo Web cannot read the response because of CORS, it downloads the snapshot published on GitHub. If both downloads fail, it keeps the snapshot embedded in the extension bundle. To refresh that snapshot, run `node scripts/build-endorsements.mjs` and publish the resulting change to GitHub.

The current build runs inside the HaLo repository, which provides the SDK and extension tools. Copy this directory to `extensions/samples/ea3ipx-dme` in a HaLo clone, then run:

```text
node scripts/build-references.mjs
node scripts/build-endorsements.mjs
node build.mjs
npx -p @ham2k/extension-tools h2kext-pack build -o dme.h2kext
```

Municipal boundaries are not included in this version. The extension retains the published features: GPS search, endorsement counts, DME validation, hunting, ADIF export, and DX Cluster spotting.

## DX Cluster spotting

When a DME activity is active, `DME` appears as a source on HaLo's Spot button. The spot includes the reference at the start of the comment, for example `DME 08003 ALLELLA`. HaLo requests permission to post to DX Cluster when the extension is installed or updated.
