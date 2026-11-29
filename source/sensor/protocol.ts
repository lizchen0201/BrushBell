// Brush Bear Home v3. Install all three matching role projects.
// Normal group 21; the Workshop group 22 remains isolated.
const RADIO_GROUP = 21
const PROTOCOL_VERSION = 2
const PACKET_LENGTH = 15
const TARGET_BRUSH_MS = 120000
const STOP_GRACE_MS = 5000
const MODE_A_FIRST_MS = 3000
const MODE_A_REPEAT_MS = 4000
const MODE_B_FIRST_MS = 2000
const MODE_C_FIRST_MS = 2000
const STABLE_STATE_MS = 500
const LINK_TIMEOUT_MS = 1500
const REQUIRE_RETURN_TO_BED = true

enum Role { Bath = 1, Bed = 2, Sensor = 3 }
enum RoutineType { Morning = 0, Night = 1 }
enum ReminderMode { StandardRepeat = 0, PersistentAlarm = 1, Single = 2 }
enum Phase {
    Ready = 0, Configuring = 1, MorningAlarm = 2, Travelling = 3,
    NightAlarm = 4, Brushing = 5, TargetReached = 6, Celebrating = 7,
    ReturnToBed = 8, Complete = 9, Error = 10
}
enum Command {
    Config = 1, AckBed = 2, AckSensor = 3, Sync = 4,
    BedAcknowledged = 5, Progress = 6, ArrivedBed = 7, Reset = 8,
    LogFull = 9
}
enum Motion { Waiting = 0, Brushing = 1, Stopped = 2, Target = 3 }

let currentSessionId = 0
let currentParticipant = 1
let currentRun = 1
let currentRoutine = RoutineType.Morning
let currentMode = ReminderMode.StandardRepeat
let phase = Phase.Ready
let paused = false
let previousComplete = false
let lastSyncAt = -1
let errorCode = 0

function sendPacket(command: Command, value: number): void {
    let packet = pins.createBuffer(PACKET_LENGTH)
    packet.setNumber(NumberFormat.UInt8LE, 0, PROTOCOL_VERSION)
    packet.setNumber(NumberFormat.UInt8LE, 1, command)
    packet.setNumber(NumberFormat.UInt32LE, 2, currentSessionId)
    packet.setNumber(NumberFormat.UInt8LE, 6, currentParticipant)
    packet.setNumber(NumberFormat.UInt8LE, 7, currentRun)
    packet.setNumber(NumberFormat.UInt8LE, 8, currentRoutine)
    packet.setNumber(NumberFormat.UInt8LE, 9, currentMode)
    packet.setNumber(NumberFormat.Int32LE, 10, value)
    packet.setNumber(NumberFormat.UInt8LE, 14, DEVICE_ROLE)
    radio.sendBuffer(packet)
}
function validPacket(packet: Buffer): boolean {
    return packet.length == PACKET_LENGTH && packet[0] == PROTOCOL_VERSION &&
        packet[6] >= 1 && packet[6] <= 6 && packet[7] >= 1 && packet[7] <= 3 &&
        packet[8] <= 1 && packet[9] <= 2 && packet[14] >= 1 && packet[14] <= 3
}
function matchingSession(packet: Buffer): boolean {
    return packet.getNumber(NumberFormat.UInt32LE, 2) == currentSessionId &&
        packet[6] == currentParticipant && packet[7] == currentRun &&
        packet[8] == currentRoutine && packet[9] == currentMode
}
function adoptConfig(packet: Buffer): void {
    currentSessionId = packet.getNumber(NumberFormat.UInt32LE, 2)
    currentParticipant = packet[6]
    currentRun = packet[7]
    currentRoutine = packet[8]
    currentMode = packet[9]
    previousComplete = (packet.getNumber(NumberFormat.Int32LE, 10) & 1) != 0
    errorCode = 0
    phase = Phase.Configuring
    paused = false
    lastSyncAt = input.runningTime()
    silence()
}
function syncValue(): number {
    return phase + (paused ? 16 : 0) + (previousComplete ? 32 : 0) + errorCode * 64
}
function initialFace(): Face { return previousComplete ? Face.Cute : Face.Evil }
function initializeBoard(): void {
    radio.setGroup(RADIO_GROUP)
    radio.setTransmitPower(7)
    drawFace(Face.Evil, 100)
}
function drawError(now: number): void {
    if (errorCode < 1 || errorCode > 5 || now % 2000 < 1000) {
        drawFace(Face.Error, 150)
        return
    }
    // X alternates with: 1=bed missing, 2=sensor missing, 3=both missing,
    // 4=sensor log full, 5=bath log full. No scrolling or blocking waits.
    let digits = [[4, 12, 4, 4, 14], [14, 2, 14, 8, 14],
        [14, 2, 14, 2, 14], [10, 10, 14, 2, 2], [14, 8, 14, 2, 14]]
    for (let y = 0; y < 5; y++) {
        for (let x = 0; x < 5; x++) {
            led.plotBrightness(x, y, (digits[errorCode - 1][y] & (1 << (4 - x))) ? 150 : 0)
        }
    }
}

function reminderDelayMs(): number {
    return currentMode == ReminderMode.StandardRepeat ? MODE_A_FIRST_MS : (currentMode == ReminderMode.PersistentAlarm ? MODE_B_FIRST_MS : MODE_C_FIRST_MS)
}
