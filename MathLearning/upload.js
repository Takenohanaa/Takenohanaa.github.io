"use strict";

(function() {
    function $(id) {
        return document.getElementById(id);
    }

    function escapeHtml(str) {
        return String(str == null ? "" : str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function renderMath(root) {
        if (root && typeof window.renderMathInElement === "function") {
            window.renderMathInElement(root, {
                delimiters: [
                    { left: "$$", right: "$$", display: true },
                    { left: "$", right: "$", display: false },
                    { left: "\\(", right: "\\)", display: false },
                    { left: "\\[", right: "\\]", display: true }
                ],
                throwOnError: false
            });
        }
    }

    var PDF_GLYPH_MAP = {
        "\uf02b": "+", "\uf02d": "−", "\uf03c": "<", "\uf03d": "=", "\uf03e": ">",
        "\uf06a": "φ", "\uf078": "ξ", "\uf0a2": "′", "\uf0a3": "≤", "\uf0a5": "∞",
        "\uf0ae": "→", "\uf0b3": "≥", "\uf0b9": "≠", "\uf0ce": "∈",
        "\uf0e6": "(", "\uf0e7": ")", "\uf0e8": ")",
        "\uf0ec": "{", "\uf0ed": "}", "\uf0ee": "{", "\uf0ef": "}",
        "\uf0f2": "∫", "\uf0f6": "(", "\uf0f7": ")", "\uf0f8": ")"
    };

    var lastPdfGlyphCount = 0;

    function mapPdfGlyphs(text) {
        return String(text || "").replace(/[\uE000-\uF8FF]/g, function(ch) {
            return PDF_GLYPH_MAP[ch] || ch;
        });
    }

    function normalizeText(text) {
        return String(text || "")
            .replace(/\r/g, "")
            .replace(/\u00a0/g, " ")
            .replace(/[ \t]+/g, " ")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
    }

    function extractOptions(text) {
        var re = /(^|[\n\s])(?:\(\s*([A-D])\s*\)|([A-D])\s*[.、．)）])\s*/g;
        var matches = [];
        var m;
        while ((m = re.exec(text))) {
            matches.push({
                letter: m[2] || m[3],
                start: m.index + (m[1] ? m[1].length : 0),
                contentStart: re.lastIndex
            });
        }
        if (matches.length < 2) {
            return null;
        }
        var seq = [];
        var expected = 0;
        for (var i = 0; i < matches.length; i++) {
            var idx = "ABCD".indexOf(matches[i].letter);
            if (idx === expected) {
                seq.push(matches[i]);
                expected++;
            }
            if (expected === 4) {
                break;
            }
        }
        if (seq.length < 2) {
            return null;
        }
        var options = [];
        for (var j = 0; j < seq.length; j++) {
            var nextStart = j + 1 < seq.length ? seq[j + 1].start : text.length;
            var content = text.slice(seq[j].contentStart, nextStart).replace(/\s+/g, " ").trim();
            options.push(content);
        }
        return { options: options, start: seq[0].start };
    }

    function headingInfo(line, state) {
        var roman = line.match(/^([IVX]+)\.\s*(.*)$/);
        if (roman) {
            var text = roman[2];
            var type = null;
            if (/Option/i.test(text)) type = "choice";
            else if (/Fill\s+in/i.test(text)) type = "fill";
            else if (/Application/i.test(text)) type = "app";
            else if (/Calculation|Full/i.test(text)) type = "big";
            return { key: roman[1], type: type };
        }
        if (/^[一二三四五六七八九十]+[、.．]\s*/.test(line)) {
            state.cn++;
            var ctype = null;
            if (/选择/.test(line)) ctype = "choice";
            else if (/填空/.test(line)) ctype = "fill";
            else if (/应用/.test(line)) ctype = "app";
            else if (/计算|解答|证明/.test(line)) ctype = "big";
            return { key: "cn" + state.cn, type: ctype };
        }
        if (/^(?:Option|Fill\s+in|Calculation|Full[-\s]?solution|Application)/i.test(line)) {
            state.cn++;
            var atype = null;
            if (/Option/i.test(line)) atype = "choice";
            else if (/Fill\s+in/i.test(line)) atype = "fill";
            else if (/Application/i.test(line)) atype = "app";
            else if (/Calculation|Full/i.test(line)) atype = "big";
            return { key: "auto" + state.cn, type: atype };
        }
        return null;
    }

    function parseAnswerSection(lines) {
        var sections = [];
        var current = null;
        var state = { cn: 0 };
        lines.forEach(function(line) {
            var h = headingInfo(line, state);
            if (h) {
                current = { key: h.key, type: h.type, lines: [] };
                sections.push(current);
                return;
            }
            if (current) {
                current.lines.push(line);
            }
        });

        var map = {};
        sections.forEach(function(sec) {
            if (!sec.key || !sec.lines.length) {
                return;
            }
            var secKey = sec.key;
            if (sec.type === "choice" || sec.type === "fill") {
                var joined = sec.lines.join("\n");
                var segments = joined.split(/[；;]/);
                var lastKey = null;
                segments.forEach(function(segment) {
                    var s = segment.trim();
                    if (!s) {
                        return;
                    }
                    var mm = s.match(/^(\d{1,3})\s*[.、．)）]\s*(.*)$/);
                    if (mm) {
                        var key = secKey + "-" + Number(mm[1]);
                        var text = mm[2].trim().replace(/[.。]\s*$/, "");
                        map[key] = { text: text, analysis: "" };
                        lastKey = key;
                    } else if (lastKey) {
                        map[lastKey].text += " " + s;
                    }
                });
                return;
            }

            var blocks = [];
            var block = null;
            sec.lines.forEach(function(line) {
                var mm = line.match(/^(\d{1,3})\s*[.、．)）]\s*(.*)$/);
                if (mm) {
                    if (block) {
                        blocks.push(block);
                    }
                    block = { number: Number(mm[1]), lines: mm[2] ? [mm[2]] : [] };
                    return;
                }
                if (block) {
                    block.lines.push(line);
                }
            });
            if (block) {
                blocks.push(block);
            }
            blocks.forEach(function(b) {
                var solIdx = -1;
                for (var i = 0; i < b.lines.length; i++) {
                    if (/^(?:Solution\.?|解\s*[:：]?|解析\s*[:：]?|证明\s*[:：]?)/i.test(b.lines[i])) {
                        solIdx = i;
                        break;
                    }
                }
                var solLines = solIdx >= 0 ? b.lines.slice(solIdx) : b.lines;
                var text = solLines.join("\n").trim();
                text = text.replace(/^(?:Solution\.?|解\s*[:：]?|解析\s*[:：]?|证明\s*[:：]?)\s*/i, "").trim();
                if (text) {
                    map[secKey + "-" + b.number] = { text: text, analysis: "" };
                }
            });
        });
        return map;
    }

    function parseQuestions(text, sourceName) {
        var cleaned = normalizeText(text);
        if (!cleaned) {
            return [];
        }
        var rawLines = cleaned.split("\n").map(function(line) {
            return line.trim();
        }).filter(function(line) {
            return line.length > 0;
        });

        var answerHeadingRe = /^(答案|参考答案|答案与解析|参考答案与解析|Answer(s)?|Solutions?)\s*[:：]?\s*$/i;
        var splitIdx = -1;
        for (var ai = 0; ai < rawLines.length; ai++) {
            if (answerHeadingRe.test(rawLines[ai])) {
                splitIdx = ai;
                break;
            }
        }
        var questionLines = splitIdx >= 0 ? rawLines.slice(0, splitIdx) : rawLines;
        var answerLines = splitIdx >= 0 ? rawLines.slice(splitIdx + 1) : [];

        var blocks = [];
        var current = null;
        var section = { type: null, key: null, cn: 0 };
        var startRe = /^(?:第\s*)?(\d{1,3})\s*[.、．)）](?!\d)\s*(.*)$/;
        var startRe2 = /^第\s*(\d{1,3})\s*题\s*[：:.]?\s*(.*)$/;

        questionLines.forEach(function(line) {
            var h = headingInfo(line, section);
            if (h) {
                section.type = h.type;
                section.key = h.key;
                return;
            }
            var m = line.match(startRe) || line.match(startRe2);
            if (m) {
                if (current) {
                    blocks.push(current);
                }
                current = {
                    number: Number(m[1]),
                    lines: m[2] ? [m[2]] : [],
                    sectionType: section.type,
                    sectionKey: section.key
                };
                return;
            }
            if (current) {
                current.lines.push(line);
            }
        });
        if (current) {
            blocks.push(current);
        }

        var questions = [];
        blocks.forEach(function(block, blockIndex) {
            if (!block.lines.length) {
                return;
            }
            var stemLines = [];
            var answerLinesLocal = [];
            var analysisLines = [];
            var mode = "stem";

            block.lines.forEach(function(line) {
                var answerMatch = line.match(/^(?:参考)?答案\s*[：:]\s*(.*)$/);
                if (answerMatch) {
                    mode = "answer";
                    if (answerMatch[1].trim()) {
                        answerLinesLocal.push(answerMatch[1].trim());
                    }
                    return;
                }
                var analysisMatch = line.match(/^(?:解析|分析|详解|解答)\s*[：:]\s*(.*)$/);
                if (analysisMatch) {
                    mode = "analysis";
                    if (analysisMatch[1].trim()) {
                        analysisLines.push(analysisMatch[1].trim());
                    }
                    return;
                }
                if (mode === "answer") {
                    answerLinesLocal.push(line);
                } else if (mode === "analysis") {
                    analysisLines.push(line);
                } else {
                    stemLines.push(line);
                }
            });

            var stemAndOptions = stemLines.join("\n").trim();
            var optInfo = extractOptions(stemAndOptions);
            var stemText = optInfo ? stemAndOptions.slice(0, optInfo.start).trim() : stemAndOptions;
            if (!stemText && optInfo) {
                stemText = stemAndOptions;
            }
            var answerText = answerLinesLocal.join("\n").trim();
            var analysisText = analysisLines.join("\n").trim();

            var isChoice = !!(optInfo && optInfo.options.length >= 2);
            var type;
            if (isChoice) {
                type = "choice";
            } else if (/填空|____|______/.test(stemAndOptions) || block.sectionType === "fill") {
                type = "fill";
            } else if (/应用/.test(stemAndOptions) || block.sectionType === "app") {
                type = "app";
            } else {
                type = "big";
            }

            var answer = "";
            var answerDisplay = "";
            if (isChoice) {
                var letterMatch = answerText.match(/[A-D]/);
                answer = letterMatch ? letterMatch[0] : "";
                answerDisplay = answer;
                if (answerText && !letterMatch) {
                    analysisText = (analysisText ? analysisText + "\n" : "") + answerText;
                }
            } else {
                answer = answerText;
                answerDisplay = answerText;
            }

            questions.push({
                id: "upload-" + (blockIndex + 1),
                source: sourceName || "",
                number: block.number,
                sectionKey: block.sectionKey,
                sectionType: block.sectionType,
                type: type,
                stem: stemText || stemAndOptions,
                options: isChoice ? optInfo.options : [],
                answer: answer,
                answerDisplay: answerDisplay,
                analysis: analysisText
            });
        });

        // 没有识别到题号时，把整篇作为一个大题
        if (!questions.length && cleaned.length > 10) {
            questions.push({
                id: "upload-1",
                source: sourceName || "",
                number: 1,
                sectionKey: null,
                sectionType: null,
                type: /填空|____|______/.test(cleaned) ? "fill" : "big",
                stem: cleaned,
                options: [],
                answer: "",
                answerDisplay: "",
                analysis: ""
            });
        }

        // 把答案区按 sectionKey + 题号 对应到题目上
        if (answerLines.length) {
            var answerMap = parseAnswerSection(answerLines);
            questions.forEach(function(q) {
                if (!q.sectionKey) {
                    return;
                }
                var key = q.sectionKey + "-" + q.number;
                var a = answerMap[key];
                if (!a) {
                    return;
                }
                if (q.type === "choice") {
                    var lm = (a.text || "").match(/[A-D]/);
                    if (!q.answer && lm) {
                        q.answer = lm[0];
                        q.answerDisplay = lm[0];
                    }
                } else if (q.type === "fill") {
                    if (!q.answer) {
                        q.answer = a.text || "";
                        q.answerDisplay = a.text || "";
                    }
                } else if (!q.answer) {
                    q.answer = a.text || "";
                    q.answerDisplay = a.text || "";
                    if (!q.analysis) {
                        q.analysis = a.analysis || "";
                    }
                }
            });
        }

        return questions;
    }

    async function extractDocxText(file) {
        var arrayBuffer = await file.arrayBuffer();
        var result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
        return result.value || "";
    }

    async function extractPdfText(file) {
        var data = new Uint8Array(await file.arrayBuffer());
        var loadingTask = pdfjsLib.getDocument({
            data: data,
            cMapUrl: new URL("vendor/pdfjs/cmaps/", window.location.href).href,
            cMapPacked: true,
            standardFontDataUrl: new URL("vendor/pdfjs/standard_fonts/", window.location.href).href
        });
        var pdf = await loadingTask.promise;
        var lines = [];
        for (var i = 1; i <= pdf.numPages; i++) {
            var page = await pdf.getPage(i);
            var content = await page.getTextContent();
            var items = content.items.filter(function(item) {
                return typeof item.str === "string" && item.str.trim() !== "";
            });
            var pageLines = [];
            items.forEach(function(item) {
                var x = item.transform[4];
                var y = item.transform[5];
                var line = null;
                for (var k = 0; k < pageLines.length; k++) {
                    if (Math.abs(pageLines[k].y - y) <= 3) {
                        line = pageLines[k];
                        break;
                    }
                }
                if (!line) {
                    line = { y: y, parts: [] };
                    pageLines.push(line);
                }
                line.parts.push({ x: x, str: item.str });
            });
            pageLines.sort(function(a, b) {
                return b.y - a.y;
            });
            pageLines.forEach(function(line) {
                line.parts.sort(function(a, b) {
                    return a.x - b.x;
                });
                lines.push(line.parts.map(function(part) {
                    return part.str;
                }).join(" ").replace(/\s+/g, " ").trim());
            });
            lines.push("");
        }
        var raw = lines.join("\n");
        lastPdfGlyphCount = (raw.match(/[\uE000-\uF8FF]/g) || []).length;
        return mapPdfGlyphs(raw);
    }

    function init() {
        var fileInput = $("fileInput");
        var dropZone = $("dropZone");
        var statusEl = $("uploadStatus");
        var parseResult = $("parseResult");
        var uploadActions = $("uploadActions");
        var uploadView = $("uploadView");
        var practiceView = $("practiceView");
        var startBtn = $("startCustomPractice");
        var clearBtn = $("clearUpload");

        var parsedQuestions = [];
        var practiceState = null;

        if (window.pdfjsLib) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("vendor/pdfjs/pdf.worker.min.js", window.location.href).href;
        }

        function setStatus(text, type) {
            statusEl.textContent = text;
            statusEl.className = "upload-status" + (type ? " " + type : "");
        }

        function renderParsePreview() {
            var html = "";
            var counts = { choice: 0, fill: 0, big: 0, app: 0 };
            parsedQuestions.forEach(function(q) {
                counts[q.type] = (counts[q.type] || 0) + 1;
            });
            html += '<div class="upload-summary">识别到 <strong>' + parsedQuestions.length +
                '</strong> 道题：选择题 ' + counts.choice + ' · 填空题 ' + counts.fill +
                ' · 大题 ' + counts.big + ' · 应用题 ' + counts.app + '</div>';
            parsedQuestions.forEach(function(q, index) {
                html += '<article class="q-card upload-preview-card">';
                html += '<div class="q-meta"><span class="q-badge type">第 ' + (index + 1) + ' 题</span>';
                html += '<span class="q-badge">' + escapeHtml(typeName(q.type)) + '</span>';
                if (q.source) {
                    html += '<span class="q-badge">' + escapeHtml(q.source) + '</span>';
                }
                html += '</div>';
                html += '<div class="q-stem">' + escapeHtml(q.stem) + '</div>';
                if (q.options && q.options.length) {
                    html += '<div class="options">';
                    q.options.forEach(function(opt, i) {
                        html += '<div class="option"><span class="option-label">' + "ABCD".charAt(i) +
                            '</span><span class="option-text">' + escapeHtml(opt) + '</span></div>';
                    });
                    html += '</div>';
                }
                if (q.answer) {
                    html += '<div class="analysis"><h4>参考答案</h4><p>' +
                        escapeHtml(q.answerDisplay || q.answer) + '</p></div>';
                } else {
                    html += '<div class="upload-no-answer">文档中未识别到这道题的标准答案，可以查看解析或手动核对。</div>';
                }
                if (q.analysis) {
                    html += '<div class="analysis"><h4>解析</h4><p>' + escapeHtml(q.analysis) + '</p></div>';
                }
                html += '</article>';
            });
            parseResult.innerHTML = html;
            renderMath(parseResult);
            uploadActions.hidden = !parsedQuestions.length;
        }

        function typeName(type) {
            return { choice: "选择题", fill: "填空题", big: "大题", app: "应用题" }[type] || type;
        }

        async function handleFile(file) {
            if (!file) {
                return;
            }
            var name = file.name || "";
            var lower = name.toLowerCase();
            if (!/\.(docx|pdf)$/.test(lower)) {
                setStatus("只支持 .docx（新版 Word）和 .pdf 文件；旧版 .doc 请先另存为 .docx。", "bad");
                parsedQuestions = [];
                parseResult.innerHTML = "";
                uploadActions.hidden = true;
                return;
            }
            setStatus("正在解析 " + name + " ...", "");
            parseResult.innerHTML = "";
            uploadActions.hidden = true;
            parsedQuestions = [];
            try {
                lastPdfGlyphCount = 0;
                var text = lower.endsWith(".docx")
                    ? await extractDocxText(file)
                    : await extractPdfText(file);
                if (!text || !text.trim()) {
                    setStatus("没有从文件中提取到文字。扫描版 PDF 需要 OCR，目前暂不支持；请换用文字型 PDF 或 .docx。", "bad");
                    return;
                }
                if (lower.endsWith(".pdf") && /[\uE000-\uF8FF\uFFFD]/.test(text)) {
                    setStatus("这个 PDF 的文字层含有无法识别的字体编码，提取出来会是乱码，无法可靠识别题目。请换用 Word(.docx) 版或文字型 PDF。", "bad");
                    return;
                }
                parsedQuestions = parseQuestions(text, name);
                if (!parsedQuestions.length) {
                    setStatus("没有识别到题目，请确认文档里有编号的题目（如 1. 2. 或 1、）。", "bad");
                    return;
                }
                var suffix = lower.endsWith(".pdf") && lastPdfGlyphCount > 0
                    ? "（已还原部分 PDF 特殊公式符号，排版可能不完整）" : "";
                setStatus("解析完成：识别到 " + parsedQuestions.length + " 道题" + suffix, "ok");
                renderParsePreview();
            } catch (err) {
                console.error(err);
                setStatus("解析失败：" + (err && err.message ? err.message : "未知错误"), "bad");
            }
        }

        function bindFileInput() {
            fileInput.addEventListener("change", function() {
                if (fileInput.files && fileInput.files[0]) {
                    handleFile(fileInput.files[0]);
                }
            });
        }

        if (dropZone) {
            dropZone.addEventListener("dragover", function(e) {
                e.preventDefault();
                dropZone.classList.add("dragover");
            });
            dropZone.addEventListener("dragleave", function() {
                dropZone.classList.remove("dragover");
            });
            dropZone.addEventListener("drop", function(e) {
                e.preventDefault();
                dropZone.classList.remove("dragover");
                if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
                    handleFile(e.dataTransfer.files[0]);
                }
            });
        }
        bindFileInput();

        startBtn.addEventListener("click", function() {
            if (!parsedQuestions.length) {
                return;
            }
            uploadView.hidden = true;
            practiceView.hidden = false;
            practiceState = {
                questions: parsedQuestions.slice(),
                index: 0,
                answers: {},
                submitted: {},
                revealed: {}
            };
            renderCustomPractice();
            window.scrollTo(0, 0);
        });

        clearBtn.addEventListener("click", function() {
            fileInput.value = "";
            parsedQuestions = [];
            parseResult.innerHTML = "";
            uploadActions.hidden = true;
            setStatus("", "");
        });

        function renderCustomPractice() {
            var st = practiceState;
            var q = st.questions[st.index];
            if (!q) {
                renderCustomSummary();
                return;
            }
            $("customTitle").textContent = "上传题目练习";
            $("customSub").textContent = "共 " + st.questions.length + " 题 · 第 " + (st.index + 1) + " / " + st.questions.length + " 题";
            $("customProgressBar").style.width = ((st.index + 1) / st.questions.length * 100) + "%";
            $("customProgressText").textContent = "第 " + (st.index + 1) + " / " + st.questions.length + " 题";

            var html = "";
            html += '<div class="q-card">';
            html += '<div class="q-meta"><span class="q-badge type">' + escapeHtml(typeName(q.type)) +
                '</span><span class="q-badge">第 ' + (st.index + 1) + ' 题</span></div>';
            html += '<div class="q-stem">' + escapeHtml(q.stem) + '</div>';

            var submitted = !!st.submitted[q.id];
            if (q.type === "choice") {
                html += '<div class="options">';
                q.options.forEach(function(opt, i) {
                    var cls = "option";
                    if (submitted) {
                        if (q.answer) {
                            if ("ABCD".charAt(i) === q.answer) {
                                cls += " is-correct";
                            } else if (st.answers[q.id] === "ABCD".charAt(i)) {
                                cls += " is-wrong";
                            }
                        } else if (st.answers[q.id] === "ABCD".charAt(i)) {
                            cls += " is-selected";
                        }
                    } else if (st.answers[q.id] === "ABCD".charAt(i)) {
                        cls += " is-selected";
                    }
                    html += '<button type="button" class="' + cls + '" data-option="' + i + '">' +
                        '<span class="option-label">' + "ABCD".charAt(i) + '</span>' +
                        '<span class="option-text">' + escapeHtml(opt) + '</span></button>';
                });
                html += '</div>';
            } else if (q.type === "fill") {
                html += '<div class="fill-row"><input id="customFillInput" type="text" placeholder="输入答案" value="' +
                    escapeHtml(st.answers[q.id] || "") + '"' + (submitted ? " disabled" : "") + '></div>';
            } else {
                html += '<textarea class="answer-area" id="customAnswerArea" placeholder="在这里写出你的解题过程（选填）..."' +
                    (submitted ? " disabled" : "") + '>' + escapeHtml(st.answers[q.id] || "") + '</textarea>';
            }

            if (submitted) {
                if (q.type === "choice" || q.type === "fill") {
                    if (q.answer) {
                        var correct = st.answers[q.id] === q.answer ||
                            (q.type === "fill" && normalizeAnswer(st.answers[q.id]) === normalizeAnswer(q.answer));
                        html += '<div class="feedback ' + (correct ? "ok" : "bad") + '">' +
                            (correct ? "回答正确！" : "回答错误。正确答案：" +
                                escapeHtml(q.answerDisplay || q.answer)) + '</div>';
                    } else {
                        html += '<div class="feedback bad">文档中没有识别到标准答案，无法自动判分。</div>';
                    }
                } else {
                    if (q.answer) {
                        html += '<div class="analysis"><h4>参考答案</h4><p>' +
                            escapeHtml(q.answerDisplay || q.answer) + '</p></div>';
                    } else {
                        html += '<div class="feedback bad">文档中没有识别到参考答案。</div>';
                    }
                }
                if (q.analysis) {
                    html += '<div class="analysis"><h4>解析</h4><p>' + escapeHtml(q.analysis) + '</p></div>';
                }
            }

            var isChoiceUnanswered = q.type === "choice" && !st.answers[q.id];
            html += '<div class="q-actions">';
            html += '<button type="button" class="btn btn-ghost" id="customPrev"' + (st.index === 0 ? " disabled" : "") + '>← 上一题</button>';
            html += '<div class="q-main-actions">';
            if (!submitted) {
                html += '<button type="button" class="btn btn-primary" id="customSubmit"' +
                    (isChoiceUnanswered ? " disabled" : "") + '>' +
                    (q.type === "big" || q.type === "app" ? "查看参考答案" : "提交答案") + '</button>';
            }
            html += '<button type="button" class="btn btn-ghost" id="customNext">' +
                (st.index === st.questions.length - 1 ? "完成练习" : "下一题 →") + '</button>';
            html += '</div></div></div>';

            var area = $("customQuestionArea");
            area.innerHTML = html;
            renderMath(area);

            var prev = $("customPrev");
            var next = $("customNext");
            var submit = $("customSubmit");
            if (prev) {
                prev.addEventListener("click", function() {
                    if (st.index > 0) {
                        st.index--;
                        renderCustomPractice();
                    }
                });
            }
            if (next) {
                next.addEventListener("click", function() {
                    st.index++;
                    renderCustomPractice();
                });
            }
            if (submit) {
                submit.addEventListener("click", function() {
                    st.submitted[q.id] = true;
                    renderCustomPractice();
                });
            }

            if (q.type === "choice") {
                area.querySelectorAll(".option").forEach(function(btn) {
                    btn.addEventListener("click", function() {
                        if (st.submitted[q.id]) {
                            return;
                        }
                        st.answers[q.id] = "ABCD".charAt(Number(btn.getAttribute("data-option")));
                        renderCustomPractice();
                    });
                });
            } else if (q.type === "fill") {
                var input = $("customFillInput");
                input.addEventListener("input", function() {
                    st.answers[q.id] = input.value;
                });
            } else {
                var ta = $("customAnswerArea");
                ta.addEventListener("input", function() {
                    st.answers[q.id] = ta.value;
                });
            }
        }

        function normalizeAnswer(s) {
            return String(s || "").trim().toLowerCase().replace(/\s+/g, "")
                .replace(/[−–—]/g, "-").replace(/[，,]/g, ",");
        }

        function renderCustomSummary() {
            var st = practiceState;
            var area = $("customQuestionArea");
            $("customProgressBar").style.width = "100%";
            $("customProgressText").textContent = "已完成";
            area.innerHTML = '<div class="q-card summary-card"><h2>上传题目练习完成</h2>' +
                '<p>共完成 ' + st.questions.length + ' 道题。</p>' +
                '<div class="q-actions"><button type="button" class="btn btn-primary" id="customRestart">重新练习</button>' +
                '<a class="btn btn-ghost" href="upload.html">重新上传</a></div></div>';
            $("customRestart").addEventListener("click", function() {
                practiceState = {
                    questions: parsedQuestions.slice(),
                    index: 0,
                    answers: {},
                    submitted: {},
                    revealed: {}
                };
                renderCustomPractice();
            });
        }
    }

    window.MLUPLOAD = { parseQuestions: parseQuestions, mapPdfGlyphs: mapPdfGlyphs };

    document.addEventListener("DOMContentLoaded", init);
})();
