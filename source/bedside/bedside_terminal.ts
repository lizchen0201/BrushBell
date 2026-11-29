// Brush Bear bedside: alarm acknowledgement and night return confirmation.
const DEVICE_ROLE = Role.Bed
let configured = false
let pendingAcknowledgement = false
let pendingReturn = false
let completionSoundPlayed = false
let configReplyAt = -1

radio.onReceivedBuffer(function (packet: Buffer) {
    if (!validPacket(packet) || packet[14] != Role.Bath) return
    let command = packet[1]
    let value = packet.getNumber(NumberFormat.Int32LE, 10)
    if (command == Command.Config) {
        if (configured && matchingSession(packet)) lastSyncAt = input.runningTime()
        let target = Math.idiv(value, 2)
        if (target != 0 && target != DEVICE_ROLE) return
        if (!configured || !matchingSession(packet)) {
            adoptConfig(packet)
            configured = true
            pendingAcknowledgement = false
            pendingReturn = false
            completionSoundPlayed = false
            configReplyAt = -1
        }
        // Reply from a later tick, after the controller has returned to receive.
        if (phase == Phase.Configuring) configReplyAt = input.runningTime() + 100
        return
    }
    if (!configured || !matchingSession(packet)) return
    if (command == Command.Reset) {
        silence()
        configured = false
        phase = Phase.Ready
        pendingAcknowledgement = false
        pendingReturn = false
        drawFace(Face.Evil, 100)
    } else if (command == Command.Sync) {
        let next = value & 15
        let nextPaused = (value & 16) != 0
        if (next != phase || nextPaused != paused) silence()
        phase = next
        paused = nextPaused
        previousComplete = (value & 32) != 0
        errorCode = Math.idiv(value, 64)
        lastSyncAt = input.runningTime()
        if (phase != Phase.MorningAlarm) pendingAcknowledgement = false
        if (phase != Phase.ReturnToBed) pendingReturn = false
        if (phase == Phase.Ready) {
            configured = false
            silence()
            drawFace(initialFace(), 100)
        }
    }
})
input.onButtonPressed(Button.A, function () {
    if (paused || !configured || input.runningTime() - lastSyncAt > LINK_TIMEOUT_MS) return
    if (phase == Phase.MorningAlarm) {
        silence()
        pendingAcknowledgement = true
        drawFace(Face.Arrow, 150)
        sendPacket(Command.BedAcknowledged, 0)
    } else if (phase == Phase.ReturnToBed) {
        pendingReturn = true
        sendPacket(Command.ArrivedBed, 0)
    }
})
input.onButtonPressed(Button.AB, function () {
    if (configured) sendPacket(Command.Reset, 0)
    silence()
    configured = false
    phase = Phase.Ready
    drawFace(Face.Evil, 100)
})
initializeBoard()
loops.everyInterval(250, function () {
    if (!configured || paused) return
    if (pendingAcknowledgement) sendPacket(Command.BedAcknowledged, 0)
    if (pendingReturn) sendPacket(Command.ArrivedBed, 0)
})
loops.everyInterval(50, function () {
    let now = input.runningTime()
    if (!configured) return
    if (phase == Phase.Configuring && configReplyAt >= 0 && now >= configReplyAt) {
        sendPacket(Command.AckBed, 0)
        configReplyAt = now + 1000
    }
    if (now - lastSyncAt > LINK_TIMEOUT_MS || phase == Phase.Error) {
        silence(); drawError(now); return
    }
    if (paused) { silence(); drawFace(Face.Pause, 100); return }
    if (phase == Phase.MorningAlarm && !pendingAcknowledgement) {
        drawFace(initialFace(), 160)
        playAlarm()
    } else if (phase == Phase.Travelling || pendingAcknowledgement) {
        drawFace(Face.Arrow, 150)
    } else if (phase == Phase.ReturnToBed) {
        drawFace(Face.Home, 150)
    } else if (phase == Phase.Complete) {
        drawFace(currentRoutine == RoutineType.Night ? Face.Moon : Face.Smile, currentRoutine == RoutineType.Night ? 45 : 150)
        // The ending sound plays where the final confirmation happens.
        if (!completionSoundPlayed && currentRoutine == RoutineType.Night) {
            completionSoundPlayed = true
            playEnding()
        }
    } else if (phase == Phase.TargetReached || phase == Phase.Celebrating) {
        drawFace(Face.Cute2, 140)
    } else drawFace(initialFace(), 110)
    updateSound(now)
})
