# Test fixtures

Put captures you own in this folder. A unit test may read them. They are not part of the release zip.

[ADR 0007](https://github.com/springfield-ham-radio/ham-radio-docs/blob/main/docs/developer/adr/0007-mit-license-no-chirp-code.md) is the rule for bytes you commit:

- Do not commit CHIRP images, CHIRP `MEM_FORMAT` source, or any other GPL fixture bundle.
- You may read CHIRP to learn a layout. Re-express that layout as JSON in `src/shared/memory-maps/`. Do not paste the CHIRP source.
- Binary images, clone dumps, and serial logs in this folder must come from your own radio, or from another contributor's rights-clear capture.
- The pull request that adds a fixture says where it came from: which radio, who captured it, and which tool (HamBench **Save**, a sniffer log, the manufacturer's software on a radio you are allowed to read).

Name the file after the radio, for example `quansheng-uvk5-read.bin` or `quansheng-uvk5-serial.json`. A serial log is not a CHIRP image. Treat a full memory image the same way.

This module ships no binary dump. Tests under `test/unit` and `test/integration` use a synthetic 8 KB EEPROM built in `test/helpers/synthetic-eeprom.ts`. Replace that scaffold when you commit your own capture and adjust the tests to match.

The restore file in a hardware test report is a HamBench **Save** of a read you just did. It is not a CHIRP `.img`. You do not have to commit that restore file.
