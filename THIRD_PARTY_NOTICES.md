# Third-party notices

BrushBell was built with Microsoft MakeCode for BBC micro:bit and uses upstream runtime components and extensions. Third-party material remains subject to its original copyright and license terms; it is not relicensed by the BrushBell project.

## Microsoft MakeCode for micro:bit

The projects depend on the MakeCode micro:bit runtime and packages including `core`, `radio` and `datalogger`.

- Project: <https://github.com/microsoft/pxt-microbit>
- Recorded target version: 9.0.12
- Recorded PXT version: 13.0.9
- Upstream license: MIT

## micro:bit machine-learning extension

The sensor project uses the micro:bit Educational Foundation's MakeCode machine-learning extension.

- Project: <https://github.com/microbit-foundation/pxt-microbit-ml>
- Recorded version: 1.0.16
- Upstream license: MIT

## micro:bit machine-learning runner

The exported sensor project contains the runtime used to execute the generated model.

- Project: <https://github.com/microbit-foundation/pxt-microbit-ml-runner>
- Recorded version: 0.4.8
- Upstream license: MIT

The exported third-party extension sources are preserved in [`source/sensor/_packaged-extensions.json`](source/sensor/_packaged-extensions.json) so the final firmware artifact remains inspectable and reproducible. Copyright notices and SPDX identifiers embedded in those sources remain in effect.

## BrushBell's own licences

Original BrushBell software and hardware are available under the path-based
licences described in [`LICENSE.md`](LICENSE.md). Those grants do not override
the terms of any third-party component listed above. Documentation and media
remain all rights reserved unless a file states otherwise.
