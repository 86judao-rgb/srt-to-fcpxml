/**
 * FCPXML 修复验证脚本
 * 用于验证修复后的 FCPXML 文件是否符合标准
 */

class FCPXMLFixValidator {
    /**
     * 验证 Effect UID 是否正确
     */
    static validateEffectUID(xmlString) {
        const correctUID = ".../Titles.localized/Bumper:Opener.localized/Basic Title.localized/Basic Title.moti";
        const wrongUID1 = ".../Titles.localized/Bumper/Basic Title.localized/Basic Title.ext";
        
        if (xmlString.includes(wrongUID1)) {
            return {
                valid: false,
                message: '❌ Effect UID 仍然是错误的格式',
                current: wrongUID1,
                expected: correctUID
            };
        }
        
        if (xmlString.includes(correctUID)) {
            return {
                valid: true,
                message: '✅ Effect UID 格式正确'
            };
        }
        
        return {
            valid: false,
            message: '⚠️ 未找到预期的 Effect UID'
        };
    }

    /**
     * 验证 frameDuration 格式
     */
    static validateFrameDuration(xmlString) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(xmlString, 'text/xml');
        const format = doc.querySelector('format');
        
        if (!format) {
            return {
                valid: false,
                message: '❌ 未找到 <format> 元素'
            };
        }
        
        const frameDuration = format.getAttribute('frameDuration');
        
        // 检查是否使用了精确的 100/scale 格式
        const precisePattern = /^100\/\d+s$/;
        const simplePattern = /^1\/\d+s$/;
        
        if (precisePattern.test(frameDuration)) {
            return {
                valid: true,
                message: `✅ frameDuration 使用精确格式: ${frameDuration}`,
                format: 'precise'
            };
        }
        
        if (simplePattern.test(frameDuration)) {
            return {
                valid: true,
                message: `⚠️ frameDuration 使用简单格式: ${frameDuration} (可以接受，但不够精确)`,
                format: 'simple'
            };
        }
        
        return {
            valid: false,
            message: `❌ frameDuration 格式无效: ${frameDuration}`
        };
    }

    /**
     * 完整验证
     */
    static fullValidation(xmlString) {
        const results = {
            effectUID: this.validateEffectUID(xmlString),
            frameDuration: this.validateFrameDuration(xmlString),
            xmlStructure: FCPXMLValidator.validate(xmlString)
        };
        
        const allValid = results.effectUID.valid && 
                        results.frameDuration.valid && 
                        results.xmlStructure.valid;
        
        return {
            valid: allValid,
            results,
            summary: this._generateSummary(results, allValid)
        };
    }

    /**
     * 生成验证报告
     */
    static _generateSummary(results, allValid) {
        let summary = '\n=== FCPXML 修复验证报告 ===\n\n';
        
        summary += '1. Effect UID 验证\n';
        summary += `   ${results.effectUID.message}\n`;
        if (results.effectUID.current) {
            summary += `   当前: ${results.effectUID.current}\n`;
            summary += `   期望: ${results.effectUID.expected}\n`;
        }
        summary += '\n';
        
        summary += '2. frameDuration 验证\n';
        summary += `   ${results.frameDuration.message}\n`;
        summary += '\n';
        
        summary += '3. XML 结构验证\n';
        if (results.xmlStructure.valid) {
            summary += '   ✅ XML 结构有效\n';
        } else {
            summary += '   ❌ XML 结构无效\n';
            if (results.xmlStructure.errors.length > 0) {
                summary += '   错误:\n';
                results.xmlStructure.errors.forEach(err => {
                    summary += `     - ${err}\n`;
                });
            }
        }
        summary += '\n';
        
        summary += '=== 最终结果 ===\n';
        if (allValid) {
            summary += '✅ 所有检查通过！文件应该可以在 Final Cut Pro 中正常导入。\n';
        } else {
            summary += '❌ 仍有问题需要修复。请检查上述错误。\n';
        }
        
        return summary;
    }

    /**
     * 对比两个 FCPXML 文件
     */
    static compareFiles(oldXML, newXML) {
        const oldResult = this.fullValidation(oldXML);
        const newResult = this.fullValidation(newXML);
        
        let comparison = '\n=== FCPXML 修复对比 ===\n\n';
        
        comparison += '修复前:\n';
        comparison += oldResult.summary;
        
        comparison += '\n修复后:\n';
        comparison += newResult.summary;
        
        comparison += '\n=== 改进情况 ===\n';
        
        if (!oldResult.results.effectUID.valid && newResult.results.effectUID.valid) {
            comparison += '✅ Effect UID 已修复\n';
        }
        
        if (oldResult.results.frameDuration.format === 'simple' && 
            newResult.results.frameDuration.format === 'precise') {
            comparison += '✅ frameDuration 精确度已提升\n';
        }
        
        if (!oldResult.valid && newResult.valid) {
            comparison += '\n🎉 文件已完全修复！\n';
        }
        
        return comparison;
    }
}

// 使用示例
/*
// 验证单个文件
const xmlString = document.querySelector('pre').textContent;
const validation = FCPXMLFixValidator.fullValidation(xmlString);
console.log(validation.summary);

// 对比修复前后
const oldXML = '...修复前的 XML...';
const newXML = '...修复后的 XML...';
const comparison = FCPXMLFixValidator.compareFiles(oldXML, newXML);
console.log(comparison);
*/
