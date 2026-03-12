/**
 * 时间码转换器
 * 将毫秒时间码转换为帧数，支持多种帧率
 */

class TimeConverter {
    /**
     * 将毫秒转换为帧数
     * @param {number} milliseconds - 毫秒数
     * @param {number} frameRate - 帧率 (fps)
     * @returns {number} 帧数
     */
    static msToFrames(milliseconds, frameRate) {
        const seconds = milliseconds / 1000;
        const frames = Math.round(seconds * frameRate);
        return frames;
    }

    /**
     * 将帧数转换为毫秒
     * @param {number} frames - 帧数
     * @param {number} frameRate - 帧率 (fps)
     * @returns {number} 毫秒数
     */
    static framesToMs(frames, frameRate) {
        return Math.round((frames / frameRate) * 1000);
    }

    /**
     * 将帧数转换为时间码字符串 (HH:MM:SS:FF)
     * @param {number} frames - 帧数
     * @param {number} frameRate - 帧率 (fps)
     * @returns {string} 时间码字符串
     */
    static framesToTimecode(frames, frameRate) {
        const totalSeconds = Math.floor(frames / frameRate);
        const remainingFrames = frames % frameRate;
        
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}:${String(remainingFrames).padStart(2, '0')}`;
    }

    /**
     * 获取帧率的时间基数 (用于 FCPXML)
     * @param {number} frameRate - 帧率 (fps)
     * @returns {Object} { timebase: number, ntsc: boolean }
     */
    static getTimebase(frameRate) {
        const frameRateNum = parseFloat(frameRate);
        
        // NTSC 帧率 (29.97, 23.976, 59.94)
        const ntscRates = [23.976, 29.97, 59.94];
        const isNtsc = ntscRates.some(rate => Math.abs(frameRateNum - rate) < 0.01);
        
        if (isNtsc) {
            // NTSC 使用 timebase 30000/1001
            return {
                timebase: 30000,
                ntsc: true,
                displayFrameRate: frameRateNum
            };
        } else {
            // 非 NTSC 使用标准 timebase
            return {
                timebase: Math.round(frameRateNum),
                ntsc: false,
                displayFrameRate: frameRateNum
            };
        }
    }

    /**
     * 验证帧率是否有效
     * @param {number} frameRate - 帧率
     * @returns {boolean}
     */
    static isValidFrameRate(frameRate) {
        const validRates = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60];
        const frameRateNum = parseFloat(frameRate);
        return validRates.some(rate => Math.abs(frameRateNum - rate) < 0.01);
    }

    /**
     * 获取所有支持的帧率列表
     * @returns {Array}
     */
    static getSupportedFrameRates() {
        return [
            { value: 23.976, label: '23.976 (NTSC 电影)' },
            { value: 24, label: '24 (电影)' },
            { value: 25, label: '25 (PAL)' },
            { value: 29.97, label: '29.97 (NTSC)' },
            { value: 30, label: '30' },
            { value: 50, label: '50 (PAL 高帧率)' },
            { value: 59.94, label: '59.94 (NTSC 高帧率)' },
            { value: 60, label: '60' }
        ];
    }
}
