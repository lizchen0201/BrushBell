// Brush Bear v2: authoritative routine, LED animation and theme player.
const DEVICE_ROLE = Role.Bath
let selectedParticipant = 1
let selectedRun = 1
let selectedRoutine = RoutineType.Morning
// Per-participant history for this powered session. See README: not flash storage.
let completedByParticipant = [false, false, false, false, false, false, false]
let brushingSkipped = false
let sessionStarted = false
let bedReady = false
let sensorReady = false
let configAttempts = 0
let configNextAt = 0
let phaseStartedAt = 0
let pauseStartedAt = 0
let lastProgressAt = -1
let effectiveMs = 0
let sensorMotion = Motion.Waiting
let sensorFault = false
let celebrationStep = -1
let activeFace = Face.Cute
let nextFaceAt = 0
let setupUntil = 0
let lastMorningDate = -1
let lastNightDate = -1
let lastRtcPollAt = -1000

function logBath(event: string, value: number): void {
    datalogger.log(
        datalogger.createCV("t_ms", input.runningTime()),
        datalogger.createCV("session", currentSessionId),
        datalogger.createCV("participant", currentParticipant),
        datalogger.createCV("run", currentRun),
        datalogger.createCV("routine", currentRoutine),
        datalogger.createCV("mode", currentMode),
        datalogger.createCV("test_mode", brushingSkipped ? 1 : 0),
        datalogger.createCV("event", event),
        datalogger.createCV("value", value)
    )
}
function modeForParticipant(participant: number, run: number): ReminderMode {
    return (Math.idiv(participant - 1, 2) + run - 1) % 3
}
function setPhase(next: Phase): void {
    silence()
    phase = next
    phaseStartedAt = input.runningTime()
    celebrationStep = -1
    sendPacket(Command.Sync, syncValue())
    logBath("PHASE", phase)
}
function resetBath(): void {
    if (sessionStarted && phase != Phase.Complete) logBath("SESSION_INCOMPLETE", effectiveMs)
    sendPacket(Command.Reset, 0)
    sessionStarted = false
    paused = false
    sensorFault = false
    errorCode = 0
    phase = Phase.Ready
    silence()
    drawFace(completedByParticipant[selectedParticipant] ? Face.Cute : Face.Evil, 100)
}
function beginRoutine(routine: RoutineType): void {
    if (sessionStarted && phase != Phase.Complete) resetBath()
    brushingSkipped = false
    currentParticipant = selectedParticipant
    currentRun = selectedRun
    currentRoutine = routine
    currentMode = modeForParticipant(currentParticipant, currentRun)
    // Store the same integer that UInt32LE transmits (hardware log showed a fractional random value).
    currentSessionId = Math.floor(randint(1, 2000000000))
    previousComplete = completedByParticipant[currentParticipant]
    sessionStarted = false
    paused = false
    sensorFault = false
    errorCode = 0
    bedReady = false
    sensorReady = false
    configAttempts = 0
    configNextAt = input.runningTime()
    effectiveMs = 0
    sensorMotion = Motion.Waiting
    lastProgressAt = -1
    silence()
    phase = Phase.Configuring
    setupUntil = 0
    drawFace(initialFace(), 130)
}
function finishRoutine(): void {
    completedByParticipant[currentParticipant] = true
    setPhase(Phase.Complete)
    logBath(brushingSkipped ? "EXPERIENCE_COMPLETE" : "SESSION_COMPLETE", effectiveMs)
    if (currentRoutine == RoutineType.Morning) playEnding()
    drawFace(currentRoutine == RoutineType.Night ? Face.Moon : Face.Smile, currentRoutine == RoutineType.Night ? 45 : 160)
}
function acknowledgeBathroom(): void {
    lastProgressAt = input.runningTime()
    sensorMotion = Motion.Waiting
    setPhase(Phase.Brushing)
    logBath("BATHROOM_A", 0)
    playTheme()
}
// Experience shortcut: keep the measured time; never fabricate 120 seconds.
function skipBrushingForExperience(): void {
    if (!sessionStarted || paused || phase != Phase.Brushing || sensorFault) return
    if (input.runningTime() - lastProgressAt > LINK_TIMEOUT_MS) return
    brushingSkipped = true
    logBath("TEST_SKIP_BRUSHING", effectiveMs)
    setPhase(Phase.TargetReached)
    playTarget()
}
function togglePause(): void {
    if (!sessionStarted || phase == Phase.Complete || phase == Phase.Error) return
    if (!paused) {
        paused = true
        pauseStartedAt = input.runningTime()
        silence()
        logBath("PAUSE", 0)
    } else {
        paused = false
        phaseStartedAt += input.runningTime() - pauseStartedAt
        lastProgressAt = input.runningTime()
        // Animation resumes at its saved elapsed time; interrupted effect stays cancelled.
        logBath("RESUME", 0)
    }
    sendPacket(Command.Sync, syncValue())
}
radio.onReceivedBuffer(function (packet: Buffer) {
    if (!validPacket(packet) || !matchingSession(packet)) return
    let command = packet[1]
    let sender = packet[14]
    let value = packet.getNumber(NumberFormat.Int32LE, 10)
    if (command == Command.Reset && sender != Role.Bath) { resetBath(); return }
    if (command == Command.AckBed && sender == Role.Bed && phase == Phase.Configuring) bedReady = true
    else if (command == Command.AckSensor && sender == Role.Sensor && phase == Phase.Configuring) sensorReady = true
    else if (command == Command.LogFull && sender == Role.Sensor) {
        if (sensorFault) return
        sensorFault = true
        errorCode = 4
        logBath("SENSOR_LOG_FULL", 0)
        setPhase(Phase.Error)
    } else if (command == Command.BedAcknowledged && sender == Role.Bed && phase == Phase.MorningAlarm && !paused) {
        setPhase(Phase.Travelling)
        logBath("BED_A", 0)
    } else if (command == Command.ArrivedBed && sender == Role.Bed && phase == Phase.ReturnToBed && !paused) {
        finishRoutine()
    } else if (command == Command.Progress && sender == Role.Sensor) {
        if (value < 0 || value > TARGET_BRUSH_MS * 4 + 3) return
        lastProgressAt = input.runningTime()
        if (phase != Phase.Brushing || paused) return
        let total = Math.idiv(value, 4)
        if (total < effectiveMs) return
        effectiveMs = total
        sensorMotion = value % 4
        if (effectiveMs >= TARGET_BRUSH_MS && sensorMotion == Motion.Target) {
            setPhase(Phase.TargetReached)
            logBath("TARGET_REACHED", effectiveMs)
            playTarget()
        }
    }
})

function canConfigure(): boolean { return phase == Phase.Ready || phase == Phase.Complete }
input.onButtonPressed(Button.A, function () {
    if (paused) return
    if (canConfigure()) {
        selectedParticipant = selectedParticipant % 6 + 1
        setupUntil = input.runningTime() + 1200
        basic.showNumber(selectedParticipant)
    } else if (phase == Phase.Travelling || phase == Phase.NightAlarm) acknowledgeBathroom()
    else if (phase == Phase.Brushing) skipBrushingForExperience()
})
input.onButtonPressed(Button.B, function () {
    if (paused) return
    if (canConfigure()) {
        selectedRun = selectedRun % 3 + 1
        setupUntil = input.runningTime() + 1200
        basic.showNumber(selectedRun)
    } else if (phase == Phase.TargetReached) {
        logBath("BATHROOM_B", effectiveMs)
        setPhase(Phase.Celebrating)
    } else if (phase == Phase.Brushing) {
        logBath("EARLY_B", effectiveMs)
        // User requested expressions only: no countdown display and no early reward.
    }
})
input.onLogoEvent(TouchButtonEvent.Pressed, function () {
    if (canConfigure()) {
        selectedRoutine = selectedRoutine == RoutineType.Morning ? RoutineType.Night : RoutineType.Morning
        setupUntil = input.runningTime() + 1200
        basic.showString(selectedRoutine == RoutineType.Morning ? "M" : "N")
    } else togglePause()
})
input.onButtonPressed(Button.AB, function () {
    if (canConfigure()) beginRoutine(selectedRoutine)
    else resetBath()
})
datalogger.setColumnTitles("t_ms", "session", "participant", "run", "routine", "mode", "test_mode", "event", "value")
datalogger.mirrorToSerial(true)
datalogger.onLogFull(function () {
    // Do not log into a full log from its own error callback.
    sensorFault = true
    errorCode = 5
    silence()
    phase = Phase.Error
    sendPacket(Command.Sync, syncValue())
})
initializeBoard()
if (INITIALISE_RTC_ON_BOOT) rtcSetDateTime(INITIAL_RTC_WEEKDAY, INITIAL_RTC_DAY, INITIAL_RTC_MONTH, INITIAL_RTC_YEAR, INITIAL_RTC_HOUR, INITIAL_RTC_MINUTE)

function pollRtc(now: number): void {
    // Home firmware also starts routines from the connected RTC.
    if (now - lastRtcPollAt < 500) return
    lastRtcPollAt = now
    let rtc = rtcReadDateTime()
    if (!rtcDateTimeValid(rtc)) return
    let today = bcdToDecimal(rtc[6]) * 10000 + bcdToDecimal(rtc[5] & 31) * 100 + bcdToDecimal(rtc[4] & 63)
    let hour = bcdToDecimal(rtc[2] & 63)
    let minute = bcdToDecimal(rtc[1] & 127)
    if (hour == MORNING_ALARM_HOUR && minute == MORNING_ALARM_MINUTE && lastMorningDate != today) {
        lastMorningDate = today
        beginRoutine(RoutineType.Morning)
    } else if (hour == NIGHT_ALARM_HOUR && minute == NIGHT_ALARM_MINUTE && lastNightDate != today) {
        lastNightDate = today
        beginRoutine(RoutineType.Night)
    }
}
function updateBath(now: number): void {
    pollRtc(now)
    if (phase == Phase.Configuring) {
        if (bedReady && sensorReady) {
            sessionStarted = true
            completedByParticipant[currentParticipant] = false
            logBath("SESSION_START_V2", previousComplete ? 1 : 0)
            logBath("REMINDER_FIRST_MS", reminderDelayMs())
            logBath("MODE_REPEAT_MS", currentMode == ReminderMode.StandardRepeat ? MODE_A_REPEAT_MS : 0)
            logBath("MODE_CONTINUOUS", currentMode == ReminderMode.PersistentAlarm ? 1 : 0)
            setPhase(currentRoutine == RoutineType.Morning ? Phase.MorningAlarm : Phase.NightAlarm)
        } else if (now >= configNextAt) {
            if (configAttempts >= 12) {
                errorCode = !bedReady && !sensorReady ? 3 : (!bedReady ? 1 : 2)
                setPhase(Phase.Error)
                logBath("CONFIG_ERROR", errorCode)
            }
            else {
                // Poll one board at a time; simultaneous acknowledgements can
                // collide on actual radio hardware. Retry for up to 6 seconds.
                let target = bedReady ? Role.Sensor : (sensorReady ? Role.Bed : (configAttempts % 2 == 0 ? Role.Bed : Role.Sensor))
                sendPacket(Command.Config, target * 2 + (previousComplete ? 1 : 0))
                configAttempts += 1
                configNextAt = now + 500
            }
        }
    }
    if (paused) { silence(); drawFace(Face.Pause, 110); return }
    if (phase == Phase.Error) { silence(); drawError(now); return }
    let showUi = now >= setupUntil
    if (phase == Phase.MorningAlarm || phase == Phase.NightAlarm) {
        if (showUi) drawFace(initialFace(), 150)
        if (phase == Phase.NightAlarm) playNightPrompt()
    } else if (phase == Phase.Travelling) {
        if (showUi) drawFace(Face.Arrow, 150)
    } else if (phase == Phase.Brushing) {
        if (now - lastProgressAt > LINK_TIMEOUT_MS) {
            silence()
            if (showUi) drawFace(Face.Error, 130)
        } else if (sensorMotion == Motion.Stopped) {
            silence()
            if (showUi) drawFace(Face.Evil, 150)
        } else {
            playTheme()
            if (now >= nextFaceAt) {
                activeFace = randint(0, 1) == 0 ? Face.Cute : Face.Cute2
                nextFaceAt = now + randint(3000, 6000)
            }
            if (showUi) drawFace(activeFace, 160)
        }
    } else if (phase == Phase.TargetReached) {
        if (now - phaseStartedAt < 1500) drawFace(Face.Check, 200)
        else { drawFace(Face.Cute2, 160); playTheme() }
    } else if (phase == Phase.Celebrating) {
        let elapsed = now - phaseStartedAt
        if (elapsed < 3000) {
            if (celebrationStep != 0) { celebrationStep = 0; playPurify() }
            if (elapsed < 1200) {
                // Three slow sparkles with dim intervals, then two heart pulses.
                drawFace(Face.Star, elapsed % 400 < 220 ? 230 : 35)
            } else {
                let heartTime = (elapsed - 1200) % 900
                drawFace(heartTime < 300 ? Face.SmallHeart : Face.LargeHeart, heartTime < 650 ? 220 : 110)
            }
        } else if (elapsed < 4500) {
            if (celebrationStep != 1) { celebrationStep = 1; playReward() }
            drawFace(Face.Smile, 180)
        } else if (currentRoutine == RoutineType.Night && REQUIRE_RETURN_TO_BED) {
            setPhase(Phase.ReturnToBed)
            drawFace(Face.Smile, 140)
        } else finishRoutine()
    } else if (phase == Phase.ReturnToBed || phase == Phase.Complete) {
        if (showUi) drawFace(phase == Phase.Complete && currentRoutine == RoutineType.Night ? Face.Moon : Face.Smile, currentRoutine == RoutineType.Night ? 45 : 140)
    } else if (phase == Phase.Ready && showUi) {
        drawFace(completedByParticipant[selectedParticipant] ? Face.Cute : Face.Evil, 100)
    }
    updateSound(now)
}
loops.everyInterval(50, function () { updateBath(input.runningTime()) })
loops.everyInterval(250, function () {
    // READY snapshots also recover a missed RESET packet.
    if (phase != Phase.Configuring) sendPacket(Command.Sync, syncValue())
})
