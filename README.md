<div align="center">

# BrushBell

### A tangible, cross-room system for supporting toothbrushing routines

[![Status: Research prototype](https://img.shields.io/badge/status-research%20prototype-177e89)](#research-scope)
[![Platform: BBC micro:bit V2](https://img.shields.io/badge/platform-BBC%20micro%3Abit%20V2-f4c430)](#system-architecture)
[![Code: MakeCode TypeScript](https://img.shields.io/badge/code-MakeCode%20TypeScript-3178c6)](#repository-map)

**MSc Computer Science dissertation project · University of Bristol · 2026**

</div>

![BrushBell final prototype: bedside terminal, toothbrush sensor and bathroom terminal](docs/assets/prototype-overview.jpeg)

BrushBell is a working research prototype that links a bedside cue, a bathroom interaction and motion-aware brushing feedback into one routine. It explores a simple HCI question: **how might tangible technology support not only remembering to brush, but also starting, moving between locations and continuing after an interruption?**

The final system uses three communicating BBC micro:bit V2 devices. A bedside terminal starts the routine, a bathroom terminal coordinates it, and a toothbrush-mounted sensor uses accelerometer-based activity recognition to track brushing progress. A virtual character, **Brush Bear**, provides playful visual and audio feedback.

> [!IMPORTANT]
> BrushBell is an exploratory research prototype, not a medical or dental device. It does not diagnose ADHD, assess brushing quality, or establish clinical or long-term behavioural effectiveness.

## At a glance

| | |
|---|---|
| **Research area** | Human–computer interaction, tangible and embedded systems, routine support |
| **Interaction** | Bedside cue → transition to bathroom → activity-aware brushing → completion/return |
| **Hardware** | 3 × BBC micro:bit V2, DS3231 real-time clock, custom toothbrush carrier |
| **Software** | Microsoft MakeCode TypeScript, micro:bit radio, datalogger, on-device ML model |
| **Design priorities** | User control, interruption recovery, legible feedback and reproducibility |
| **Evaluation** | Short exploratory prototype experience with nine participants |

## Why this project

Toothbrushing is a small task with several distinct coordination demands: remembering an intention, beginning at an appropriate moment, moving to the place where it happens, sustaining activity and recognising completion. BrushBell investigates that chain as a connected interaction rather than treating brushing as only a two-minute timer.

The project contributes:

- an end-to-end tangible interaction spanning the bedroom and bathroom;
- a three-device radio protocol and explicit routine state machine;
- on-device brushing recognition using a toothbrush-mounted accelerometer;
- interruption-aware progress with pause, resume and user acknowledgement;
- three reminder behaviours for exploring helpfulness versus unwanted pressure;
- a reproducible artifact containing readable source, editable MakeCode projects and flashable firmware.

## System architecture

![BrushBell hardware architecture](docs/assets/hardware-architecture.png)

The bathroom terminal acts as the routine coordinator. It shares configuration and routine state with the other devices over micro:bit radio group 21, receives brushing state and progress from the sensor, and records interaction events. A DS3231 real-time clock supports scheduled morning and night starts.

## Interaction flow

### Morning

1. The bedside alarm sounds and the user acknowledges it.
2. The bathroom terminal continues the cue across the location transition.
3. The user starts brushing; the sensor reports recognised activity.
4. Progress pauses after a sustained interruption and resumes when brushing returns.
5. Brush Bear displays the target and completion feedback.

### Night

The night sequence follows the same brushing interaction, then asks the user to return to the bedside terminal and acknowledge completion there.

<details>
<summary><strong>View participant quick guides</strong></summary>

### Morning routine

![BrushBell morning routine guide](docs/quick-guides/morning-routine.png)

### Night routine

![BrushBell night routine guide](docs/quick-guides/night-routine.png)

</details>

## Research scope

The final prototype was explored in short individual sessions with nine participants. Eight reported that BrushBell made starting to brush a little or much easier in that immediate experience. Participants also identified practical and experiential tensions—including reminder pressure, added setup effort and the risk that repeated cues could become easy to ignore.

These findings are **formative design evidence**, not proof of sustained routine change. The evaluation was brief, the sample was small, and the classifier detects motion rather than cleaning quality. The project therefore treats user control, false interruption feedback and the burden of maintaining the system as first-class design questions.

No participant responses, recordings, contact details or device-log exports are included in this repository.

## Repository map

| Path | Contents |
|---|---|
| [`source/bedside`](source/bedside) | Bedside alarm, acknowledgement, UI and radio protocol |
| [`source/bathroom`](source/bathroom) | Routine coordinator, RTC integration, logging and UI |
| [`source/sensor`](source/sensor) | Motion model, brushing progress and sensor firmware |
| [`makecode_projects`](makecode_projects) | Editable `.mkcd` projects for Microsoft MakeCode |
| [`firmware`](firmware) | Ready-to-flash `.hex` files for the three devices |
| [`docs/TECHNICAL_GUIDE.md`](docs/TECHNICAL_GUIDE.md) | Hardware, controls, installation and verification details |
| [`docs/assets`](docs/assets) | Prototype and system documentation images |
| [`MANIFEST.json`](MANIFEST.json) | Device mapping, versions, dependencies and firmware hashes |
| [`SHA256SUMS.txt`](SHA256SUMS.txt) | Integrity checks for the packaged code artifact |

## Try the prototype

### Flash the final firmware

1. Connect a BBC micro:bit V2 over USB.
2. Copy the matching file from [`firmware/`](firmware) to the `MICROBIT` drive.
3. Repeat for the bedside, bathroom and sensor devices.
4. Power all three devices within radio range.

### Inspect or edit the code

Open [Microsoft MakeCode for micro:bit](https://makecode.microbit.org/), choose **Import → Import File**, and select a project from [`makecode_projects/`](makecode_projects). The packaged projects record MakeCode micro:bit 9.0.12 and PXT 13.0.9.

See the [technical guide](docs/TECHNICAL_GUIDE.md) for wiring, controls, automatic-start configuration, logging and the demonstration shortcut.

## Reproducibility

The repository preserves three forms of the final prototype software:

- **firmware** for direct installation;
- **MakeCode projects** for editing and recompilation;
- **readable source** extracted from the source embedded in each final firmware image.

The firmware copies were preserved byte-for-byte from the dissertation submission package. `MANIFEST.json` records the toolchain and dependency versions, while `SHA256SUMS.txt` supports integrity checking.

## Responsible use and third-party software

The generated classifier determines whether movement resembles the training examples; it cannot verify plaque removal, coverage, pressure or oral health. Anyone extending the prototype should separately evaluate sensing reliability, accessibility, reminder burden, privacy and safe hardware attachment.

Third-party MakeCode components retain their upstream terms. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). AI assistance used during prototype code and document preparation was disclosed in the dissertation; the prompts used to create the participant-guide artwork are preserved in [`docs/ai-prompts`](docs/ai-prompts) for transparency.

## Citation

If you refer to the software artifact, please cite:

```text
Chen, Y. (2026). BrushBell: a tangible, cross-room system for supporting
toothbrushing routines (Version 1.0) [Computer software and research prototype].
```

Citation metadata is also available in [`CITATION.cff`](CITATION.cff).

## Author

**Yishui Chen**  
MSc Computer Science, University of Bristol  
Research interests: human–computer interaction, tangible and embedded systems, and technologies for everyday routines.

---

Original BrushBell project material © 2026 Yishui Chen. No participant data is distributed with this artifact.
