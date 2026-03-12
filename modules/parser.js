/**
 * SRT 文件解析器
 * 将 SRT 格式的字幕文本解析为结构化数据
 */

class SRTParser {
    /**
     * 解析 SRT 文件内容
     * @param {string} content - SRT 文件内容
     * @returns {Array} 解析后的字幕数组
     * @throws {Error} 如果格式无效
     */
    static parse(content) {
        if (!content || typeof content !== 'string') {
            throw new Error('无效的文件内容');
        }

        // 按双换行符分割字幕块
        const blocks = content.trim().split(/\n\s*\n/);
        const subtitles = [];

        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i].trim();
            if (!block) continue;

            try {
                const subtitle = this._parseBlock(block);
                subtitles.push(subtitle);
            } catch (error) {
                throw new Error(`第 ${i + 1} 个字幕块解析失败: ${error.message}`);
            }
        }

        if (subtitles.length === 0) {
            throw new Error('未找到有效的字幕');
        }

        return subtitles;
    }

    /**
     * 解析单个字幕块
     * @private
     */
    static _parseBlock(block) {
        const lines = block.split('\n');
        
        if (lines.length < 2) {
            throw new Error('字幕块格式不完整');
        }

        // 第一行是序号
        const index = parseInt(lines[0].trim());
        if (isNaN(index)) {
            throw new Error('序号不是有效的数字');
        }

        // 第二行是时间码
        const timeLine = lines[1].trim();
        const timeMatch = timeLine.match(/(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})/);
        
        if (!timeMatch) {
            throw new Error('时间码格式无效');
        }

        const startTime = this._parseTime(timeMatch.slice(1, 5));
        const endTime = this._parseTime(timeMatch.slice(5, 9));

        // 剩余行是字幕文本
        const text = lines.slice(2).join('\n').trim();
        
        if (!text) {
            throw new Error('字幕文本为空');
        }

        return {
            index,
            startTime,
            endTime,
            text,
            startTimeStr: timeLine.split(' --> ')[0].trim(),
            endTimeStr: timeLine.split(' --> ')[1].trim()
        };
    }

    /**
     * 将时间字符串转换为毫秒
     * @private
     * @param {Array} parts - [HH, MM, SS, mmm]
     * @returns {number} 毫秒数
     */
    static _parseTime(parts) {
        const [hours, minutes, seconds, milliseconds] = parts.map(Number);
        return hours * 3600000 + minutes * 60000 + seconds * 1000 + milliseconds;
    }

    /**
     * 验证 SRT 格式
     * @param {string} content - SRT 文件内容
     * @returns {Object} 验证结果 { valid: boolean, error: string }
     */
    static validate(content) {
        try {
            this.parse(content);
            return { valid: true, error: null };
        } catch (error) {
            return { valid: false, error: error.message };
        }
    }
}
