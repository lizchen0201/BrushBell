// Original 5x5 expressions transcribed from brush_bear_expression/*.png.
// Original bear faces retained; Arrow and Moon added for navigation and bedtime.
enum Face { Evil, Uh, Cute2, Star, SmallHeart, LargeHeart, Smile, Cute, Check, Pause, Error, Home, Arrow, Moon }
const FACE_ROWS = [
    [17, 10, 0, 17, 14], [0, 27, 0, 14, 0],
    [0, 27, 4, 10, 0], [21, 14, 31, 14, 21],
    [0, 10, 31, 14, 4], [10, 31, 31, 14, 4],
    [0, 10, 0, 17, 14], [0, 27, 27, 4, 10],
    [0, 1, 2, 20, 8], [10, 10, 10, 10, 10],
    [17, 10, 4, 10, 17], [4, 14, 31, 10, 14],
    [4, 14, 21, 4, 4], [6, 12, 24, 12, 6]
]
function drawFace(face: Face, brightness: number): void {
    for (let y = 0; y < 5; y++) {
        for (let x = 0; x < 5; x++) {
            led.plotBrightness(x, y, (FACE_ROWS[face][y] & (1 << (4 - x))) ? brightness : 0)
        }
    }
}

// A single non-blocking sound player owns each board's speaker.
// Stop/reset can cancel every alarm, melody and effect on the next event.
let soundNotes: number[] = []
let soundDurations: number[] = []
let soundIndex = 0
let soundNextAt = 0
let soundLoop = false
let soundName = ""
function silence(): void {
    music.stopAllSounds()
    soundNotes = []
    soundDurations = []
    soundName = ""
    soundIndex = 0
}
function playSound(name: string, notes: number[], durations: number[], volume: number, loop: boolean): void {
    if (soundName == name) return
    silence()
    soundName = name
    soundNotes = notes
    soundDurations = durations
    soundLoop = loop
    soundNextAt = input.runningTime()
    music.setVolume(volume)
}
function updateSound(now: number): void {
    if (soundNotes.length == 0 || now < soundNextAt) return
    if (soundIndex >= soundNotes.length) {
        if (!soundLoop) { silence(); return }
        soundIndex = 0
    }
    if (soundNotes[soundIndex] == 0) music.stopAllSounds()
    else music.ringTone(soundNotes[soundIndex])
    soundNextAt = now + soundDurations[soundIndex]
    soundIndex += 1
}
// Morning keeps the original Brush Bear Adventure theme.
function playTheme(): void {
    if (currentRoutine == RoutineType.Night) playSound("night_theme", NIGHT_THEME_NOTES, NIGHT_THEME_DURATIONS, 180, true)
    else playSound("theme", THEME_NOTES, THEME_DURATIONS, 180, true)
}
// Light Steps: short major-key steps, regular rests, and upward phrase endings.
function playGuide(): void {
    playSound("guide", GUIDE_NOTES, GUIDE_DURATIONS, 150, true)
}
// Evening Invitation: a gentle call with a quiet gap before repeating.
function playNightPrompt(): void {
    playSound("night_prompt", NIGHT_PROMPT_NOTES, NIGHT_PROMPT_DURATIONS, 180, true)
}
function playAlarm(): void {
    playSound("alarm", [988, 0, 784, 0, 988, 0], [100, 100, 100, 100, 100, 800], 150, true)
}
function playReminder(): void {
    if (currentMode == ReminderMode.PersistentAlarm) {
        // Alternating alarm pitches with short gaps; loops until brushing resumes.
        playSound("reminder_alarm", [988, 0, 784, 0], [250, 100, 250, 100], 200, true)
    } else if (currentMode == ReminderMode.StandardRepeat) {
        playSound("reminder", [784, 0, 988, 0], [250, 150, 250, 100], 150, false)
    } else {
        playSound("reminder", [659, 0], [300, 100], 70, false)
    }
}
function playTarget(): void {
    playSound("target", [784, 0, 1047, 0], [160, 70, 300, 80], 150, false)
}
function playPurify(): void {
    playSound("purify", [523, 659, 784, 1047, 1319, 0, 1047, 1319, 1568, 0],
        [160, 160, 160, 300, 320, 200, 250, 250, 450, 250], 150, false)
}
function playReward(): void {
    playSound("reward", [1047, 0, 784, 1047, 1319, 0], [180, 90, 180, 180, 500, 100], 150, false)
}
function playEnding(): void {
    if (currentRoutine == RoutineType.Night) {
        playSound("night_ending", [392, 330, 262, 0], [500, 500, 1000, 300], 75, false)
        return
    }
    playSound("ending", [659, 587, 523, 0], [220, 220, 440, 120], 75, false)
}

// Original Brush Bear Adventure, tempo 132. One unit = quarter beat.
const THEME_NOTES = [523, 659, 784, 880, 784, 659, 587, 659, 784, 523, 587, 659, 784, 659, 587, 0, 392, 0, 659, 784, 1047, 988, 880, 784, 659, 698, 880, 784, 659, 587, 659, 698, 659, 587, 523, 0, 392, 494, 587, 784, 698, 659, 587, 698, 880, 784, 659, 784, 1047, 880, 698, 659, 587, 392, 494]
const THEME_DURATIONS = [227, 227, 341, 114, 227, 227, 114, 114, 227, 227, 114, 114, 227, 227, 341, 114, 227, 227, 227, 227, 341, 114, 227, 114, 114, 227, 227, 227, 227, 114, 114, 227, 227, 227, 455, 227, 114, 114, 227, 227, 114, 114, 227, 227, 227, 227, 114, 114, 227, 227, 227, 227, 227, 227, 227]

// Light Steps (100 bpm pulse): two 4-bar phrases with a restrained rise.
const GUIDE_NOTES = [330, 0, 392, 0, 523, 0, 392, 0, 349, 0, 440, 0, 523, 0, 587, 0, 392, 0, 440, 0, 523, 0, 659, 0, 587, 0, 523, 0]
const GUIDE_DURATIONS = [250, 50, 250, 50, 450, 150, 250, 50, 250, 50, 450, 150, 250, 50, 450, 750, 250, 50, 250, 50, 450, 150, 250, 50, 450, 150, 600, 1200]
// Evening Invitation: C-major, lower register, no alarm-like pitch alternation.
const NIGHT_PROMPT_NOTES = [262, 330, 392, 0, 349, 330, 294, 262, 0]
const NIGHT_PROMPT_DURATIONS = [600, 600, 1000, 500, 600, 600, 600, 1200, 4000]
// Moonlit Brush: original unhurried 6/8-style melody (400ms eighth-note),
// two related phrases and a quiet cadence; intentionally distinct from daytime.
const NIGHT_THEME_NOTES = [262, 330, 392, 440, 392, 330, 0, 294, 349, 440, 392, 330, 294, 0, 330, 392, 523, 494, 440, 392, 0, 349, 330, 294, 330, 262, 0]
const NIGHT_THEME_DURATIONS = [800, 400, 1200, 800, 400, 1200, 400, 800, 400, 1200, 800, 400, 1200, 800, 800, 400, 1200, 800, 400, 1200, 400, 800, 400, 800, 400, 1600, 1600]
