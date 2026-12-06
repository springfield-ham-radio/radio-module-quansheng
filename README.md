# Quansheng UV-K5 radio module (read-only beta)

HamBench driver package for the **Quansheng UV-K5** on **stock firmware 2.01.x** (`k5_2.01.*`). This beta is **read-only**: it downloads the full 8 KB EEPROM and decodes up to 200 memory channels (frequency, offset/duplex, name, CTCSS/DCS, power). It was developed against a **V1** board; UV-K5 V2/V3 and other firmware families may warn and decode incorrectly—back up with [CHIRP](https://chirp.danplanet.com/) before you rely on HamBench.

## Install the beta zip locally

HamBench **18.9.x** or newer is required (`minApiVersion` **18.9.0**).

1. Build the zip in this repo: `yarn pack:beta quansheng-uvk5 1` → `dist-release/radio-module-quansheng-uvk5-1.0.0-beta.1.zip`
2. In HamBench: **Preferences → Drivers → Install from file…** and select that zip.
3. Add a radio (Quansheng UV-K5) on the K-plug serial port. Turn the radio **on before** plugging in the programming cable.
4. **Read** once. Stock firmware should show no firmware warning; other firmware shows a warning but still reads.

Catalog listing (beta channel) is a separate step after hardware verification.

## Development

```bash
npm install -g corepack@0.36.0
corepack enable
yarn install
yarn validate
yarn test
PACK_RELEASE_ALL=1 yarn pack:release
yarn pack:beta quansheng-uvk5 1
```

`yarn validate` checks `configs/quansheng-uvk5.json` and `src/shared/memory-maps/uvk5-stock.json` with `@springfield/ham-radio-utils` schemas.

## Layout

```
configs/quansheng-uvk5.json       protocol + firmware gate
src/shared/memory-maps/uvk5-stock.json
src/shared/schemas/               trimmed channel/settings schemas
test/                             golden frames, codec, driver integration
```

Catalog package name: `@springfield/radio-module-quansheng-uvk5`.

## License

MIT. See `LICENSE`.
