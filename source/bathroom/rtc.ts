const MORNING_ALARM_HOUR = 7
const MORNING_ALARM_MINUTE = 30
const NIGHT_ALARM_HOUR = 22
const NIGHT_ALARM_MINUTE = 30
const DS3231_I2C_ADDRESS = 0x68

// Set this to true for one flash only when the RTC needs initialising.
// Then set it back to false and flash again so future boots preserve RTC time.
const INITIALISE_RTC_ON_BOOT = false
const INITIAL_RTC_WEEKDAY = 3
const INITIAL_RTC_DAY = 26
const INITIAL_RTC_MONTH = 8
const INITIAL_RTC_YEAR = 2026
const INITIAL_RTC_HOUR = 12
const INITIAL_RTC_MINUTE = 0

function bcdToDecimal(value: number): number {
    return (value >> 4) * 10 + (value & 0x0f)
}

function decimalToBcd(value: number): number {
    return Math.idiv(value, 10) * 16 + value % 10
}

// Registers 0-6: second, minute, hour, weekday, day, month, year.
function rtcReadDateTime(): Buffer {
    pins.i2cWriteNumber(
        DS3231_I2C_ADDRESS,
        0,
        NumberFormat.UInt8BE,
        true
    )
    return pins.i2cReadBuffer(DS3231_I2C_ADDRESS, 7, false)
}

function rtcDateTimeValid(rtc: Buffer): boolean {
    if (rtc.length < 7) return false

    let second = bcdToDecimal(rtc[0] & 0x7f)
    let minute = bcdToDecimal(rtc[1] & 0x7f)
    let hour = bcdToDecimal(rtc[2] & 0x3f)
    let day = bcdToDecimal(rtc[4] & 0x3f)
    let month = bcdToDecimal(rtc[5] & 0x1f)

    return second >= 0 && second <= 59 &&
        minute >= 0 && minute <= 59 &&
        hour >= 0 && hour <= 23 &&
        day >= 1 && day <= 31 &&
        month >= 1 && month <= 12
}

function rtcSetDateTime(
    weekday: number,
    day: number,
    month: number,
    year: number,
    hour: number,
    minute: number
): void {
    let packet = pins.createBuffer(8)
    packet[0] = 0
    packet[1] = decimalToBcd(0)
    packet[2] = decimalToBcd(minute)
    packet[3] = decimalToBcd(hour)
    packet[4] = decimalToBcd(weekday)
    packet[5] = decimalToBcd(day)
    packet[6] = decimalToBcd(month)
    packet[7] = decimalToBcd(year % 100)
    pins.i2cWriteBuffer(DS3231_I2C_ADDRESS, packet, false)
}

