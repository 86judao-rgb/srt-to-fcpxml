/**
 * FCPXML 生成器
 * 将解析后的字幕数据转换为 FCPXML 1.13 格式
 * 严格遵循 FCPXML 规范：分式时间格式、完整资源定义、自动 gap 填充、批量编辑支持
 */

class FCPXMLGenerator {
    /**
     * 生成 FCPXML 内容
     * @param {Array} subtitles - 解析后的字幕数组
     * @param {Object} options - 配置选项
     * @returns {string} FCPXML 内容
     */
    static generate(subtitles, options = {}) {
        const {
            projectName = 'Subtitles',
            frameRate = 30,
            subtitlePosition = 0
        } = options;

        // 计算时间基数和帧时长
        const { timebase, frameDurationValue, frameDurationScale } = this._getTimebaseInfo(frameRate);
        const totalDurationFrames = this._calculateTotalDurationFrames(subtitles, frameRate);

        // 构建 XML 文档
        let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
        xml += `<!DOCTYPE fcpxml>\n`;
        xml += `<fcpxml version="1.13">\n`;
        xml += `  <resources>\n`;
        
        // 定义格式资源 (r1)
        xml += `    <format id="r1" name="FFVideoFormat1080p30" frameDuration="${frameDurationValue}/${frameDurationScale}s" width="1920" height="1080" />\n`;
        
        // 定义字幕效果资源 (r2) - FCP 内置字幕
        xml += `    <effect id="r2" name="Basic Title" uid=".../Titles.localized/Bumper:Opener.localized/Basic Title.localized/Basic Title.moti" />\n`;
        
        xml += `  </resources>\n`;
        xml += `  <library>\n`;
        xml += `    <event name="${this._escapeXML(projectName)}">\n`;
        xml += `      <project name="${this._escapeXML(projectName)}">\n`;
        xml += `        <sequence format="r1" duration="${totalDurationFrames}/${timebase}s" tcStart="0s" tcFormat="NDF">\n`;
        xml += `          <spine>\n`;

        // 添加字幕和 gap 填充
        xml += this._generateSpineContent(subtitles, frameRate, timebase, subtitlePosition);

        xml += `          </spine>\n`;
        xml += `        </sequence>\n`;
        xml += `      </project>\n`;
        xml += `    </event>\n`;
        xml += `  </library>\n`;
        xml += `</fcpxml>\n`;

        return xml;
    }

    /**
     * 生成 spine 内容（包含字幕和 gap 填充）
     * @private
     */
    static _generateSpineContent(subtitles, frameRate, timebase, subtitlePosition = 0) {
        let xml = '';
        let currentOffset = 0;

        for (let i = 0; i < subtitles.length; i++) {
            const subtitle = subtitles[i];
            const startFrames = TimeConverter.msToFrames(subtitle.startTime, frameRate);
            const endFrames = TimeConverter.msToFrames(subtitle.endTime, frameRate);
            const duration = endFrames - startFrames;
            const styleId = `ts${subtitle.index}`;

            // 如果当前位置与字幕开始位置有间隙，插入 gap
            if (currentOffset < startFrames) {
                const gapDuration = startFrames - currentOffset;
                xml += `            <gap duration="${gapDuration}/${timebase}s" />\n`;
                currentOffset = startFrames;
            }

            // 添加字幕 title（每个字幕有唯一的样式定义）
            xml += `            <title ref="r2" name="Subtitle ${subtitle.index}" duration="${duration}/${timebase}s">\n`;
            xml += `              <text>\n`;
            xml += `                <text-style ref="${styleId}">${this._escapeXML(subtitle.text)}</text-style>\n`;
            xml += `              </text>\n`;
            xml += `              <text-style-def id="${styleId}">\n`;
            xml += `                <text-style font="Helvetica" fontSize="63" fontFace="Regular" fontColor="1 1 1 1" alignment="center" baseline="${subtitlePosition}"/>\n`;
            xml += `              </text-style-def>\n`;
            xml += `            </title>\n`;

            currentOffset = endFrames;
        }

        return xml;
    }

    /**
     * 计算总时长（帧数）
     * @private
     */
    static _calculateTotalDurationFrames(subtitles, frameRate) {
        if (subtitles.length === 0) return 1;
        const lastSubtitle = subtitles[subtitles.length - 1];
        const endFrames = TimeConverter.msToFrames(lastSubtitle.endTime, frameRate);
        return Math.max(endFrames, 1);
    }

    /**
     * 获取时间基数信息
     * @private
     * @returns {Object} { timebase, frameDurationValue, frameDurationScale }
     */
    static _getTimebaseInfo(frameRate) {
        const frameRateNum = parseFloat(frameRate);
        
        // NTSC 帧率处理
        if (Math.abs(frameRateNum - 23.976) < 0.01) {
            return {
                timebase: '24000/1001',
                frameDurationValue: 1001,
                frameDurationScale: 24000
            };
        } else if (Math.abs(frameRateNum - 29.97) < 0.01) {
            return {
                timebase: '30000/1001',
                frameDurationValue: 1001,
                frameDurationScale: 30000
            };
        } else if (Math.abs(frameRateNum - 59.94) < 0.01) {
            return {
                timebase: '60000/1001',
                frameDurationValue: 1001,
                frameDurationScale: 60000
            };
        }
        
        // 标准帧率处理：使用 100/scale 格式以提高精确度
        const fps = Math.round(frameRateNum);
        return {
            timebase: fps.toString(),
            frameDurationValue: 100,
            frameDurationScale: fps * 100
        };
    }

    /**
     * 转义 XML 特殊字符
     * @private
     */
    static _escapeXML(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    /**
     * 验证生成的 FCPXML 是否有效
     * @param {string} xml - FCPXML 内容
     * @returns {boolean}
     */
    static validate(xml) {
        try {
            const parser = new DOMParser();
            const doc = parser.parseFromString(xml, 'text/xml');
            return !doc.getElementsByTagName('parsererror').length;
        } catch (error) {
            return false;
        }
    }
}
