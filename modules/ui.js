/**
 * UI 管理模块
 * 处理用户界面交互和事件
 */

class UIManager {
    constructor() {
        this.currentSubtitles = null;
        this.currentFileName = null;
        this.modifiedIndices = new Set();
        this.fillerWordsToDelete = new Set();
        
        // 语气词列表
        this.fillerWords = [
            // 中文语气词
            '嗯', '啊', '呃', '哦', '哎', '呀', '哈', '呵', '嘿', '唉',
            '哼', '嘘', '呢', '吧', '呗', '啦', '哪', '嘛', '么', '额',
            '嗯嗯', '啊啊', '呃呃', '哦哦', '嗯呃', '啊呃', '那个', '就是',
            '你知道', '我觉得', '对吧', '是吧', '好吧', '嗯哼', '呃呃',
            '这个', '那个', '然后', '所以', '因为', '不过', '但是', '而且',
            // 英文语气词
            'um', 'uh', 'er', 'ah', 'oh', 'like', 'you know', 'I mean',
            'basically', 'actually', 'literally', 'honestly', 'right',
            'so', 'well', 'anyway', 'kind of', 'sort of', 'I guess',
            'hmm', 'yeah', 'okay', 'sure', 'definitely', 'probably'
        ];
        
        this.init();
    }

    /**
     * 初始化 UI 事件监听
     */
    init() {
        this.setupUploadArea();
        this.setupFileInput();
        this.setupConvertButton();
        this.setupDownloadSrtButton();
        this.setupFillerWordsButtons();
        this.setupSponsorModal();
    }

    /**
     * 设置上传区域事件
     */
    setupUploadArea() {
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');

        uploadArea.addEventListener('click', () => fileInput.click());

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleFileSelect(files[0]);
            }
        });
    }

    /**
     * 设置文件输入事件
     */
    setupFileInput() {
        const fileInput = document.getElementById('fileInput');
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                this.handleFileSelect(e.target.files[0]);
            }
        });
    }

    /**
     * 处理文件选择
     */
    handleFileSelect(file) {
        // 验证文件类型
        if (!file.name.endsWith('.srt')) {
            this.showError('请选择 .srt 文件');
            return;
        }

        // 验证文件大小 (限制 10MB)
        if (file.size > 10 * 1024 * 1024) {
            this.showError('文件过大，请选择小于 10MB 的文件');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const content = e.target.result;
                const subtitles = SRTParser.parse(content);
                
                this.currentSubtitles = subtitles;
                this.currentFileName = file.name.replace('.srt', '');
                
                // 自动填充项目名称
                const projectNameInput = document.getElementById('projectName');
                if (!projectNameInput.value) {
                    projectNameInput.value = this.currentFileName;
                }
                
                this.showPreview(subtitles);
                this.hideError();
                this.hideSuccess();
            } catch (error) {
                this.showError(`解析失败: ${error.message}`);
                this.currentSubtitles = null;
            }
        };

        reader.onerror = () => {
            this.showError('文件读取失败');
        };

        reader.readAsText(file);
    }

    /**
     * 显示字幕预览
     */
    showPreview(subtitles) {
        const previewSection = document.getElementById('previewSection');
        const previewList = document.getElementById('previewList');
        
        previewList.innerHTML = '';
        
        for (let index = 0; index < subtitles.length; index++) {
            const subtitle = subtitles[index];
            const item = document.createElement('div');
            item.className = 'preview-item';
            item.dataset.index = index;
            
            // 添加修改标记
            if (this.modifiedIndices.has(index)) {
                item.classList.add('modified');
            }
            
            const timeDiv = document.createElement('div');
            timeDiv.className = 'preview-time editable';
            timeDiv.contentEditable = true;
            timeDiv.textContent = `${subtitle.startTimeStr} → ${subtitle.endTimeStr}`;
            timeDiv.addEventListener('blur', () => this.saveTimeEdit(index, timeDiv.textContent));
            
            const textDiv = document.createElement('div');
            textDiv.className = 'preview-text editable';
            textDiv.contentEditable = true;
            textDiv.textContent = subtitle.text;
            textDiv.addEventListener('blur', () => this.saveTextEdit(index, textDiv.textContent));
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'delete-btn';
            deleteBtn.innerHTML = '✕';
            deleteBtn.title = '删除字幕';
            deleteBtn.addEventListener('click', () => this.deleteSubtitle(index));
            
            item.appendChild(timeDiv);
            item.appendChild(textDiv);
            item.appendChild(deleteBtn);
            previewList.appendChild(item);
        }
        
        previewSection.style.display = 'block';
        
        // 显示语气词面板
        const fillerWordsPanel = document.getElementById('fillerWordsPanel');
        if (fillerWordsPanel) {
            fillerWordsPanel.style.display = 'block';
        }
    }

    /**
     * 保存时间编辑
     */
    saveTimeEdit(index, timeText) {
        try {
            const timeMatch = timeText.match(/(\d{2}:\d{2}:\d{2},\d{3})\s*→\s*(\d{2}:\d{2}:\d{2},\d{3})/);
            if (!timeMatch) {
                this.showError('时间格式错误，应为: HH:MM:SS,mmm → HH:MM:SS,mmm');
                this.showPreview(this.currentSubtitles);
                return;
            }

            const subtitle = this.currentSubtitles[index];
            const originalStartTime = subtitle.startTimeStr;
            const originalEndTime = subtitle.endTimeStr;
            
            subtitle.startTimeStr = timeMatch[1];
            subtitle.endTimeStr = timeMatch[2];
            subtitle.startTime = this.timeStrToMs(timeMatch[1]);
            subtitle.endTime = this.timeStrToMs(timeMatch[2]);
            
            // 只有当时间实际改变时才标记为修改
            if (originalStartTime !== timeMatch[1] || originalEndTime !== timeMatch[2]) {
                this.modifiedIndices.add(index);
                this.updateItemModifiedState(index);
            }
        } catch (error) {
            this.showError(`编辑失败: ${error.message}`);
            this.showPreview(this.currentSubtitles);
        }
    }

    /**
     * 保存文本编辑
     */
    saveTextEdit(index, text) {
        try {
            if (!text.trim()) {
                this.showError('字幕文本不能为空');
                this.showPreview(this.currentSubtitles);
                return;
            }

            const originalText = this.currentSubtitles[index].text;
            this.currentSubtitles[index].text = text;
            
            // 只有当文本实际改变时才标记为修改
            if (originalText !== text) {
                this.modifiedIndices.add(index);
                this.updateItemModifiedState(index);
            }
        } catch (error) {
            this.showError(`编辑失败: ${error.message}`);
            this.showPreview(this.currentSubtitles);
        }
    }

    /**
     * 更新项目的修改状态
     */
    updateItemModifiedState(index) {
        const item = document.querySelector(`[data-index="${index}"]`);
        if (item) {
            item.classList.add('modified');
        }
    }

    /**
     * 删除字幕
     */
    deleteSubtitle(index) {
        if (confirm('确定要删除这条字幕吗？')) {
            this.currentSubtitles.splice(index, 1);
            this.modifiedIndices.delete(index);
            this.showPreview(this.currentSubtitles);
        }
    }

    /**
     * 时间字符串转毫秒
     */
    timeStrToMs(timeStr) {
        const parts = timeStr.split(':');
        const hours = parseInt(parts[0]);
        const minutes = parseInt(parts[1]);
        const secondsParts = parts[2].split(',');
        const seconds = parseInt(secondsParts[0]);
        const ms = parseInt(secondsParts[1]) || 0;
        
        return hours * 3600000 + minutes * 60000 + seconds * 1000 + ms;
    }

    /**
     * 设置转换按钮事件
     */
    setupConvertButton() {
        const convertBtn = document.getElementById('convertBtn');
        convertBtn.addEventListener('click', () => {
            this.handleConvert();
        });
    }

    /**
     * 设置下载 SRT 按钮事件
     */
    setupDownloadSrtButton() {
        const downloadSrtBtn = document.getElementById('downloadSrtBtn');
        downloadSrtBtn.addEventListener('click', () => {
            this.handleDownloadSrt();
        });
    }

    /**
     * 处理转换
     */
    handleConvert() {
        if (!this.currentSubtitles) {
            this.showError('请先选择 SRT 文件');
            return;
        }

        try {
            const frameRate = document.getElementById('frameRate').value;
            const projectName = document.getElementById('projectName').value || this.currentFileName;
            const subtitleYPosition = parseFloat(document.getElementById('subtitleYPosition').value) || 0;

            // 验证帧率
            if (!TimeConverter.isValidFrameRate(frameRate)) {
                this.showError('无效的帧率');
                return;
            }

            // 生成 FCPXML
            const fcpxml = FCPXMLGenerator.generate(this.currentSubtitles, {
                projectName,
                frameRate: parseFloat(frameRate),
                subtitlePosition: subtitleYPosition
            });

            // 验证生成的 XML（基础验证）
            if (!FCPXMLGenerator.validate(fcpxml)) {
                this.showError('生成的 FCPXML 格式无效');
                return;
            }

            // 规范验证
            if (typeof FCPXMLValidator !== 'undefined') {
                const validationResult = FCPXMLValidator.validate(fcpxml);
                if (!validationResult.valid) {
                    const errorMsg = validationResult.errors.join('\n');
                    this.showError(`FCPXML 规范验证失败:\n${errorMsg}`);
                    return;
                }
                
                if (validationResult.warnings.length > 0) {
                    console.warn('FCPXML 验证警告:', validationResult.warnings);
                }
            }

            // 下载文件
            this.downloadFile(fcpxml, projectName);
            this.showSuccess('转换成功！文件已下载');
        } catch (error) {
            this.showError(`转换失败: ${error.message}`);
        }
    }

    /**
     * 处理下载 SRT
     */
    handleDownloadSrt() {
        if (!this.currentSubtitles) {
            this.showError('请先选择 SRT 文件');
            return;
        }

        try {
            const projectName = document.getElementById('projectName').value || this.currentFileName;
            const srtContent = this.generateSrtContent(this.currentSubtitles);
            
            // 下载文件
            this.downloadFile(srtContent, projectName, 'srt');
            this.showSuccess('SRT 文件已下载');
        } catch (error) {
            this.showError(`下载失败: ${error.message}`);
        }
    }

    /**
     * 下载文件
     */
    downloadFile(content, fileName, format = 'fcpxml') {
        const mimeType = format === 'srt' ? 'text/plain' : 'application/xml';
        const extension = format === 'srt' ? 'srt' : 'fcpxml';
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${fileName}.${extension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    /**
     * 生成 SRT 内容
     */
    generateSrtContent(subtitles) {
        return subtitles.map((subtitle, index) => {
            return `${index + 1}\n${subtitle.startTimeStr} --> ${subtitle.endTimeStr}\n${subtitle.text}`;
        }).join('\n\n') + '\n';
    }

    /**
     * 显示错误信息
     */
    showError(message) {
        const errorDiv = document.getElementById('errorMessage');
        errorDiv.textContent = message;
        errorDiv.style.display = 'block';
    }

    /**
     * 隐藏错误信息
     */
    hideError() {
        const errorDiv = document.getElementById('errorMessage');
        errorDiv.style.display = 'none';
    }

    /**
     * 显示成功信息
     */
    showSuccess(message) {
        const successDiv = document.getElementById('successMessage');
        successDiv.textContent = message;
        successDiv.style.display = 'block';
        
        // 3 秒后自动隐藏
        setTimeout(() => {
            successDiv.style.display = 'none';
        }, 3000);
    }

    /**
     * 隐藏成功信息
     */
    hideSuccess() {
        const successDiv = document.getElementById('successMessage');
        successDiv.style.display = 'none';
    }

    /**
     * 设置语气词按钮事件
     */
    setupFillerWordsButtons() {
        const scanBtn = document.getElementById('scanFillerWordsBtn');
        const deleteBtn = document.getElementById('deleteFillerWordsBtn');
        
        if (scanBtn) {
            scanBtn.addEventListener('click', () => this.scanFillerWords());
        }
        
        if (deleteBtn) {
            deleteBtn.addEventListener('click', () => this.deleteFillerWords());
        }
    }

    /**
     * 扫描语气词
     */
    scanFillerWords() {
        if (!this.currentSubtitles) {
            this.showError('请先选择 SRT 文件');
            return;
        }

        this.fillerWordsToDelete.clear();
        const results = [];

        for (let index = 0; index < this.currentSubtitles.length; index++) {
            const subtitle = this.currentSubtitles[index];
            const text = subtitle.text.trim();
            
            // 检查是否是单独的语气词（整行只有一个语气词）
            if (this.isFillerWord(text)) {
                this.fillerWordsToDelete.add(index);
                results.push({
                    index,
                    text,
                    time: `${subtitle.startTimeStr} → ${subtitle.endTimeStr}`
                });
            }
        }

        this.displayFillerWordsResults(results);
    }

    /**
     * 检查是否是语气词
     */
    isFillerWord(text) {
        const trimmed = text.trim();
        // 检查是否完全匹配语气词列表中的任何一个
        return this.fillerWords.some(word => trimmed === word);
    }

    /**
     * 显示语气词扫描结果
     */
    displayFillerWordsResults(results) {
        const resultsDiv = document.getElementById('fillerWordsResults');
        const deleteBtn = document.getElementById('deleteFillerWordsBtn');
        
        if (results.length === 0) {
            resultsDiv.innerHTML = '<p class="filler-words-empty">未找到语气词</p>';
            deleteBtn.disabled = true;
            return;
        }

        let html = `<div class="filler-words-list"><p class="filler-words-count">找到 ${results.length} 条语气词字幕</p>`;
        html += '<div class="filler-words-grid">';
        
        results.forEach(result => {
            html += `
                <div class="filler-word-item">
                    <div class="filler-word-content">
                        <span class="filler-word-text">"${result.text}"</span>
                        <span class="filler-word-time">${result.time}</span>
                    </div>
                    <button class="filler-word-delete-btn" data-index="${result.index}" title="删除此语气词">✕</button>
                </div>
            `;
        });
        
        html += '</div></div>';
        resultsDiv.innerHTML = html;
        
        // 为每个删除按钮添加事件监听
        resultsDiv.querySelectorAll('.filler-word-delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.dataset.index);
                this.deleteFillerWordByIndex(index);
            });
        });
        
        deleteBtn.disabled = false;
    }

    /**
     * 删除单个语气词
     */
    deleteFillerWordByIndex(index) {
        if (confirm('确定要删除这条语气词吗？')) {
            this.currentSubtitles.splice(index, 1);
            this.modifiedIndices.delete(index);
            this.fillerWordsToDelete.delete(index);
            
            // 重新扫描并显示结果
            this.scanFillerWords();
            this.showSuccess('已删除 1 条语气词字幕');
        }
    }

    /**
     * 删除语气词
     */
    deleteFillerWords() {
        if (this.fillerWordsToDelete.size === 0) {
            this.showError('没有要删除的语气词');
            return;
        }

        if (!confirm(`确定要删除 ${this.fillerWordsToDelete.size} 条语气词字幕吗？`)) {
            return;
        }

        // 按索引从大到小删除，避免索引变化问题
        const indicesToDelete = Array.from(this.fillerWordsToDelete).sort((a, b) => b - a);
        
        indicesToDelete.forEach(index => {
            this.currentSubtitles.splice(index, 1);
            this.modifiedIndices.delete(index);
        });

        this.fillerWordsToDelete.clear();
        this.showPreview(this.currentSubtitles);
        this.showSuccess(`已删除 ${indicesToDelete.length} 条语气词字幕`);
        
        // 清空结果显示
        const resultsDiv = document.getElementById('fillerWordsResults');
        const deleteBtn = document.getElementById('deleteFillerWordsBtn');
        if (resultsDiv) {
            resultsDiv.innerHTML = '';
        }
        if (deleteBtn) {
            deleteBtn.disabled = true;
        }
    }

    /**
     * 设置赞助模态框事件
     */
    setupSponsorModal() {
        const sponsorBtn = document.getElementById('sponsorBtn');
        const sponsorModal = document.getElementById('sponsorModal');
        const sponsorModalClose = document.getElementById('sponsorModalClose');

        if (!sponsorBtn || !sponsorModal) return;

        // 打开模态框
        sponsorBtn.addEventListener('click', () => {
            sponsorModal.classList.add('active');
            this.loadQRCodes();
        });

        // 关闭模态框
        sponsorModalClose.addEventListener('click', () => {
            sponsorModal.classList.remove('active');
        });

        // 点击背景关闭
        sponsorModal.addEventListener('click', (e) => {
            if (e.target === sponsorModal) {
                sponsorModal.classList.remove('active');
            }
        });

        // ESC 键关闭
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && sponsorModal.classList.contains('active')) {
                sponsorModal.classList.remove('active');
            }
        });
    }

    /**
     * 加载二维码图片
     */
    loadQRCodes() {
        const wechatQR = document.getElementById('wechatQR');
        const alipayQR = document.getElementById('alipayQR');

        if (!wechatQR || !alipayQR) return;

        // 加载微信二维码
        this.loadQRCode(wechatQR, 'qrcodes/wechat.png', '微信支付');
        
        // 加载支付宝二维码
        this.loadQRCode(alipayQR, 'qrcodes/alipay.png', '支付宝');
    }

    /**
     * 加载单个二维码
     */
    loadQRCode(container, imagePath, label) {
        // 清空容器
        container.innerHTML = '';

        // 创建图片元素
        const img = document.createElement('img');
        img.src = imagePath;
        img.alt = label;
        img.onerror = () => {
            // 如果加载失败，显示占位符
            container.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="3" width="18" height="18" rx="2"></rect>
                    <path d="M3 9h18"></path>
                    <path d="M9 3v18"></path>
                </svg>
                <p>二维码加载失败</p>
            `;
        };
        img.onload = () => {
            // 加载成功，替换占位符
            container.innerHTML = '';
            container.appendChild(img);
        };

        container.appendChild(img);
    }
}
