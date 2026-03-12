/**
 * FCPXML 规范验证器
 * 检查生成的 FCPXML 是否符合 1.10/1.11 规范
 */

class FCPXMLValidator {
    /**
     * 完整验证
     */
    static validate(xmlString) {
        const errors = [];
        const warnings = [];

        try {
            const parser = new DOMParser();
            const doc = parser.parseFromString(xmlString, 'text/xml');

            // 检查解析错误
            if (doc.getElementsByTagName('parsererror').length > 0) {
                errors.push('XML 解析失败');
                return { valid: false, errors, warnings };
            }

            // 检查根元素
            const fcpxml = doc.documentElement;
            if (fcpxml.tagName !== 'fcpxml') {
                errors.push('根元素必须是 <fcpxml>');
            }

            // 检查版本
            const version = fcpxml.getAttribute('version');
            if (!version || (version !== '1.10' && version !== '1.11')) {
                warnings.push(`FCPXML 版本为 ${version}，建议使用 1.10 或 1.11`);
            }

            // 检查 XML 声明
            if (!xmlString.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
                errors.push('缺少正确的 XML 声明');
            }

            // 检查 resources
            const resources = fcpxml.querySelector('resources');
            if (!resources) {
                errors.push('缺少 <resources> 元素');
            } else {
                this._validateResources(resources, errors, warnings);
            }

            // 检查 library 结构
            const library = fcpxml.querySelector('library');
            if (!library) {
                errors.push('缺少 <library> 元素');
            } else {
                this._validateLibrary(library, errors, warnings);
            }

            // 检查时间格式
            this._validateTimeFormats(doc, errors, warnings);

        } catch (error) {
            errors.push(`验证异常: ${error.message}`);
        }

        return {
            valid: errors.length === 0,
            errors,
            warnings
        };
    }

    /**
     * 验证 resources 元素
     */
    static _validateResources(resources, errors, warnings) {
        // 检查 format
        const formats = resources.querySelectorAll('format');
        if (formats.length === 0) {
            errors.push('缺少 <format> 资源定义');
        } else {
            for (const format of formats) {
                const id = format.getAttribute('id');
                const frameDuration = format.getAttribute('frameDuration');

                if (!id) {
                    errors.push('<format> 缺少 id 属性');
                }

                if (!frameDuration) {
                    errors.push('<format> 缺少 frameDuration 属性');
                } else if (!this._isValidTimeFormat(frameDuration)) {
                    errors.push(`frameDuration 格式无效: ${frameDuration}，应为 value/scale s 格式`);
                }
            }
        }

        // 检查 effect
        const effects = resources.querySelectorAll('effect');
        if (effects.length === 0) {
            errors.push('缺少 <effect> 资源定义（字幕效果）');
        } else {
            for (const effect of effects) {
                const id = effect.getAttribute('id');
                const uid = effect.getAttribute('uid');

                if (!id) {
                    errors.push('<effect> 缺少 id 属性');
                }

                if (!uid) {
                    errors.push('<effect> 缺少 uid 属性');
                } else if (!uid.includes('Titles.localized')) {
                    warnings.push(`effect uid 可能不正确: ${uid}`);
                }
            }
        }
    }

    /**
     * 验证 library 结构
     */
    static _validateLibrary(library, errors, warnings) {
        const event = library.querySelector('event');
        if (!event) {
            errors.push('缺少 <event> 元素');
            return;
        }

        const project = event.querySelector('project');
        if (!project) {
            errors.push('缺少 <project> 元素');
            return;
        }

        const sequence = project.querySelector('sequence');
        if (!sequence) {
            errors.push('缺少 <sequence> 元素');
            return;
        }

        // 检查 sequence 属性
        const format = sequence.getAttribute('format');
        if (!format) {
            errors.push('<sequence> 缺少 format 属性');
        }

        const duration = sequence.getAttribute('duration');
        if (!duration) {
            errors.push('<sequence> 缺少 duration 属性');
        } else if (!this._isValidTimeFormat(duration)) {
            errors.push(`sequence duration 格式无效: ${duration}`);
        }

        const spine = sequence.querySelector('spine');
        if (!spine) {
            errors.push('缺少 <spine> 元素');
            return;
        }

        // 检查 spine 内容
        this._validateSpine(spine, errors, warnings);
    }

    /**
     * 验证 spine 内容
     */
    static _validateSpine(spine, errors, warnings) {
        const children = spine.children;
        if (children.length === 0) {
            warnings.push('spine 为空，没有字幕或 gap');
            return;
        }

        let hasTitle = false;
        for (const child of children) {
            if (child.tagName === 'title') {
                hasTitle = true;

                // 检查 title 属性
                const ref = child.getAttribute('ref');
                if (!ref) {
                    errors.push('<title> 缺少 ref 属性（应引用 effect 资源）');
                }

                const duration = child.getAttribute('duration');
                if (!duration) {
                    errors.push('<title> 缺少 duration 属性');
                } else if (!this._isValidTimeFormat(duration)) {
                    errors.push(`title duration 格式无效: ${duration}`);
                }

                // 检查 offset（不应该有）
                if (child.getAttribute('offset')) {
                    errors.push('<title> 不应该有 offset 属性（应该在 spine 中流式排列）');
                }
            } else if (child.tagName === 'gap') {
                const duration = child.getAttribute('duration');
                if (!duration) {
                    errors.push('<gap> 缺少 duration 属性');
                } else if (!this._isValidTimeFormat(duration)) {
                    errors.push(`gap duration 格式无效: ${duration}`);
                }
            }
        }

        if (!hasTitle) {
            warnings.push('spine 中没有 <title> 元素');
        }
    }

    /**
     * 验证时间格式
     */
    static _validateTimeFormats(doc, errors, warnings) {
        // 检查所有时间属性
        const timeAttrs = ['duration', 'offset', 'frameDuration', 'tcStart'];
        const elements = doc.querySelectorAll('[duration], [offset], [frameDuration], [tcStart]');

        for (const elem of elements) {
            for (const attr of timeAttrs) {
                const value = elem.getAttribute(attr);
                if (value && !this._isValidTimeFormat(value)) {
                    errors.push(`${elem.tagName} 的 ${attr} 格式无效: ${value}`);
                }
            }
        }
    }

    /**
     * 检查时间格式是否有效
     * 有效格式: value/scale s 或 value s
     */
    static _isValidTimeFormat(timeStr) {
        if (!timeStr) return false;

        // 格式: value/scale s 或 value s
        const pattern = /^(\d+)(\/\d+)?s$/;
        return pattern.test(timeStr);
    }

    /**
     * 生成验证报告
     */
    static generateReport(xmlString) {
        const result = this.validate(xmlString);
        let report = '';

        report += '=== FCPXML 规范验证报告 ===\n\n';
        report += `验证状态: ${result.valid ? '✅ 通过' : '❌ 失败'}\n\n`;

        if (result.errors.length > 0) {
            report += '❌ 错误:\n';
            result.errors.forEach((err, i) => {
                report += `  ${i + 1}. ${err}\n`;
            });
            report += '\n';
        }

        if (result.warnings.length > 0) {
            report += '⚠️  警告:\n';
            result.warnings.forEach((warn, i) => {
                report += `  ${i + 1}. ${warn}\n`;
            });
            report += '\n';
        }

        if (result.valid && result.warnings.length === 0) {
            report += '✅ 所有检查通过！文件应该可以在 Final Cut Pro 中正常导入。\n';
        }

        return report;
    }
}
