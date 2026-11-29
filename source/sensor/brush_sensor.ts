// Brush Bear sensor, final unchanged Brush_bell_4.3 model.
const DEVICE_ROLE = Role.Sensor
enum DetectedState { Unknown = 0, NotBrushing = 1, RealBrushing = 2 }
let configured = false
let detectedState = DetectedState.Unknown
let certainty = 0
let candidateSince = -1
let stableBrushing = false
let effectiveMs = 0
let stopSince = -1
let lastReminderAt = -1
let reminderCount = 0
let motion = Motion.Waiting
let lastTickAt = 0
let previousRawBrushing = false
let graceEligible = false
let wasEnabled = false
let targetLatched = false
let sensorLogFull = false
let configReplyAt = -1

function logSensor(event: string, value: number): void {
    datalogger.log(
        datalogger.createCV("t_ms", input.runningTime()),
        datalogger.createCV("session", currentSessionId),
        datalogger.createCV("participant", currentParticipant),
        datalogger.createCV("run", currentRun),
        datalogger.createCV("routine", currentRoutine),
        datalogger.createCV("mode", currentMode),
        datalogger.createCV("test_mode", 0),
        datalogger.createCV("event", event),
        datalogger.createCV("effective_ms", effectiveMs),
        datalogger.createCV("value", value)
    )
}
function clearSensor(): void {
    configReplyAt = -1
    effectiveMs = 0
    candidateSince = -1
    stableBrushing = false
    stopSince = -1
    lastReminderAt = -1
    reminderCount = 0
    motion = Motion.Waiting
    targetLatched = false
    wasEnabled = false
    previousRawBrushing = false
    graceEligible = false
    lastTickAt = input.runningTime()
    silence()
}
function updatePrediction(state: DetectedState, confidence: number): void {
    detectedState = state
    certainty = confidence
    if (configured && phase == Phase.Brushing) logSensor("PREDICTED", certainty)
}
function sendProgress(): void {
    sendPacket(Command.Progress, effectiveMs * 4 + motion)
}

radio.onReceivedBuffer(function (packet: Buffer) {
    if (!validPacket(packet) || packet[14] != Role.Bath) return
    let command = packet[1]
    let value = packet.getNumber(NumberFormat.Int32LE, 10)
    if (command == Command.Config) {
        if (configured && matchingSession(packet)) lastSyncAt = input.runningTime()
        let target = Math.idiv(value, 2)
        if (target != 0 && target != DEVICE_ROLE) return
        // A retried CONFIG acknowledges the same session without erasing progress.
        if (!configured || !matchingSession(packet)) {
            adoptConfig(packet)
            clearSensor()
            configured = true
            logSensor("CONFIG_V2_MODEL43", 43)
            logSensor("STOP_GRACE_MS", STOP_GRACE_MS)
        }
        // Never transmit the configuration reply from inside the RX callback.
        if (phase == Phase.Configuring) configReplyAt = input.runningTime() + 200
        return
    }
    if (!configured || !matchingSession(packet)) return
    if (command == Command.Reset) {
        logSensor("RESET", effectiveMs)
        clearSensor()
        configured = false
        phase = Phase.Ready
        drawFace(Face.Evil, 100)
    } else if (command == Command.Sync) {
        let next = value & 15
        let nextPaused = (value & 16) != 0
        if (next != phase || nextPaused != paused) {
            silence()
            logSensor(nextPaused ? "PAUSE" : "PHASE", next)
        }
        phase = next
        paused = nextPaused
        previousComplete = (value & 32) != 0
        errorCode = Math.idiv(value, 64)
        lastSyncAt = input.runningTime()
        if (phase == Phase.Ready) {
            clearSensor()
            configured = false
            drawFace(initialFace(), 100)
        }
    }
})

ml.onStart(ml.event.Unknown, function () { updatePrediction(DetectedState.Unknown, 0) })
ml.onStart(ml.event.NotBrushing, function () {
    updatePrediction(DetectedState.NotBrushing, ml.getCertainty(ml.event.NotBrushing))
})
ml.onStart(ml.event.RealBrushing, function () {
    updatePrediction(DetectedState.RealBrushing, ml.getCertainty(ml.event.RealBrushing))
})
input.onButtonPressed(Button.AB, function () {
    if (configured) sendPacket(Command.Reset, 0)
    clearSensor()
    configured = false
    phase = Phase.Ready
    drawFace(Face.Evil, 100)
})
datalogger.setColumnTitles("t_ms", "session", "participant", "run", "routine", "mode", "test_mode", "event", "effective_ms", "value")
datalogger.mirrorToSerial(true)
datalogger.onLogFull(function () {
    sensorLogFull = true
    silence()
    sendPacket(Command.LogFull, 0)
})
initializeBoard()

function updateSensor(now: number): void {
    if (configured && phase == Phase.Configuring && configReplyAt >= 0 && now >= configReplyAt) {
        sendPacket(sensorLogFull ? Command.LogFull : Command.AckSensor, 0)
        configReplyAt = now + 1000
    }
    let delta = now - lastTickAt
    lastTickAt = now
    let healthy = configured && now - lastSyncAt <= LINK_TIMEOUT_MS && !sensorLogFull
    let enabled = healthy && !paused && phase == Phase.Brushing && !targetLatched
    if (!enabled) {
        if (wasEnabled) {
            logSensor("COUNT_SUSPEND", 0)
            candidateSince = -1
            stableBrushing = false
            stopSince = -1
            lastReminderAt = -1
            reminderCount = 0
            previousRawBrushing = false
            graceEligible = false
        }
        wasEnabled = false
        if (!healthy || paused || phase == Phase.Error) {
            silence()
            if (configured) {
                if (paused) drawFace(Face.Pause, 100)
                else drawError(now)
            }
        } else if (phase == Phase.Travelling) {
            playGuide()
            drawFace(Face.Arrow, 150)
        } else {
            silence()
            if (phase == Phase.TargetReached || targetLatched) drawFace(Face.Cute2, 160)
            else if (phase == Phase.Complete || phase == Phase.ReturnToBed) drawFace(Face.Smile, 130)
            else drawFace(initialFace(), 100)
        }
        updateSound(now)
        return
    }
    if (!wasEnabled) {
        silence()
        delta = 0
        stopSince = now
        wasEnabled = true
    }
    // Credit at most the first five seconds of each interruption. Recovery
    // stabilization shares that same window; it never adds a second allowance.
    // Initial waiting, explicit pause and radio suspension earn no grace time.
    let graceCredit = 0
    let brushingCredit = 0
    if (graceEligible && stopSince >= 0 && delta <= 100) {
        graceCredit = Math.max(0, Math.min(now, stopSince + STOP_GRACE_MS) - Math.max(now - delta, stopSince))
    }
    let rawBrushing = detectedState == DetectedState.RealBrushing
    if (rawBrushing) {
        // Quiet the prompt immediately on detected brushing; only stable
        // recovery can rearm the single chime or renew counting grace.
        if (soundName == "reminder" || soundName == "reminder_alarm") silence()
        if (candidateSince < 0) candidateSince = now
        if (!stableBrushing && now - candidateSince >= STABLE_STATE_MS) {
            stableBrushing = true
            graceEligible = true
            logSensor("BRUSH_START_OR_RESUME", stopSince >= 0 ? now - stopSince : 0)
            stopSince = -1
            lastReminderAt = -1
            reminderCount = 0
            silence()
        }
        // Real brushing and stop grace may cover the same recovery interval.
        // Take their maximum below so each interval is credited only once.
        if (stableBrushing && previousRawBrushing && delta <= 100) {
            brushingCredit = delta
        }
        motion = stableBrushing ? Motion.Brushing : Motion.Waiting
    } else {
        candidateSince = -1
        if (stableBrushing) {
            stableBrushing = false
            stopSince = now
            lastReminderAt = -1
            reminderCount = 0
            logSensor("BRUSH_STOP", 0)
        }
        if (stopSince < 0) stopSince = now
        motion = Motion.Stopped
    }
    previousRawBrushing = rawBrushing
    effectiveMs = Math.min(TARGET_BRUSH_MS, effectiveMs + Math.max(brushingCredit, graceCredit))
    if (effectiveMs >= TARGET_BRUSH_MS) {
        targetLatched = true
        motion = Motion.Target
        silence()
        logSensor("TARGET_REACHED", effectiveMs)
        sendProgress()
        drawFace(Face.Cute2, 160)
        return
    }
    // Wait for stable recovery before rearming; brief motion cannot reset C.
    if (!rawBrushing && stopSince >= 0 && now - stopSince >= reminderDelayMs()) {
        if (lastReminderAt < 0 || (currentMode == ReminderMode.StandardRepeat && now - lastReminderAt >= MODE_A_REPEAT_MS)) {
            lastReminderAt = now
            reminderCount += 1
            logSensor("REMINDER", reminderCount)
            playReminder()
        } else if (currentMode == ReminderMode.PersistentAlarm) {
            // Keep the alarm looping throughout this stop episode. A brief
            // model recovery silences it, but cannot grant a fresh delay.
            playReminder()
        }
    }
    drawFace(stableBrushing ? Face.Cute2 : Face.Evil, 150)
    updateSound(now)
}
loops.everyInterval(50, function () { updateSensor(input.runningTime()) })
loops.everyInterval(250, function () {
    if (!configured || phase == Phase.Configuring) return
    if (sensorLogFull) sendPacket(Command.LogFull, 0)
    else sendProgress()
})
