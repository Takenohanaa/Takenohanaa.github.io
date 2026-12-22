"use strict";

(function() {
    var data = window.MATH_DATA || window.MATH_META;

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

    function findChapter(num) {
        var target = Number(num);
        for (var i = 0; i < data.books.length; i++) {
            var chapters = data.books[i].chapters;
            for (var j = 0; j < chapters.length; j++) {
                if (chapters[j].num === target) {
                    return chapters[j];
                }
            }
        }
        return null;
    }

    function findPoint(pointId) {
        for (var i = 0; i < data.books.length; i++) {
            var chapters = data.books[i].chapters;
            for (var j = 0; j < chapters.length; j++) {
                var points = chapters[j].points;
                for (var k = 0; k < points.length; k++) {
                    if (points[k].id === pointId) {
                        return { chapter: chapters[j], point: points[k] };
                    }
                }
            }
        }
        return null;
    }

    function typeInfo(id) {
        for (var i = 0; i < data.types.length; i++) {
            if (data.types[i].id === id) {
                return data.types[i];
            }
        }
        return null;
    }

    function setText(id, text) {
        var el = $(id);
        if (el) {
            el.textContent = text;
        }
    }

    // 判定某道题属于哪本书：上册 1-7 章，下册 8-12 章
    function bookIdOf(q) {
        return q.chapter <= 7 ? "shang" : "xia";
    }

    function shuffle(arr) {
        var a = arr.slice();
        for (var i = a.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = a[i];
            a[i] = a[j];
            a[j] = t;
        }
        return a;
    }

    function normalizeAnswer(s) {
        return String(s)
            .trim()
            .toLowerCase()
            .replace(/\s+/g, "")
            .replace(/[−–—]/g, "-")
            .replace(/[×*·]/g, "*")
            .replace(/[÷/]/g, "/")
            .replace(/[，,]/g, ",");
    }

    function checkFill(q, val) {
        var user = normalizeAnswer(val);
        var accepted = [q.answer].concat(q.accepted || []);
        for (var i = 0; i < accepted.length; i++) {
            if (normalizeAnswer(accepted[i]) === user) {
                return true;
            }
        }
        return false;
    }

    // ---------- 首页 ----------
    function initHome() {
        var chapters = [];
        var points = 0;
        data.books.forEach(function(book) {
            book.chapters.forEach(function(ch) {
                chapters.push(ch);
                points += ch.points.length;
            });
        });
        setText("statChapters", chapters.length);
        setText("statPoints", points);
        setText("statQuestions", data.questions ? data.questions.length : (data.stats ? data.stats.questions : 0));
    }

    // ---------- 按知识点刷题 ----------
    function initKnowledge() {
        var tabsEl = $("bookTabs");
        var listEl = $("chapterList");
        var qByChapter = {};
        var qByPoint = {};

        if (data.questions) {
            data.questions.forEach(function(q) {
                qByChapter[q.chapter] = (qByChapter[q.chapter] || 0) + 1;
                qByPoint[q.point] = (qByPoint[q.point] || 0) + 1;
            });
        } else if (data.stats) {
            qByChapter = data.stats.byChapter || {};
            qByPoint = data.stats.byPoint || {};
        }

        var active = "all";
        var tabList = [{ id: "all", label: "全部" }].concat(data.books.map(function(book) {
            return { id: book.id, label: book.short };
        }));

        function renderTabs() {
            tabsEl.innerHTML = tabList.map(function(t) {
                return '<button type="button" class="tab' + (t.id === active ? " is-active" : "") +
                    '" data-book="' + t.id + '">' + escapeHtml(t.label) + '</button>';
            }).join("");
        }

        function renderChapters() {
            var html = "";
            data.books.forEach(function(book) {
                if (active !== "all" && active !== book.id) {
                    return;
                }
                html += '<section class="book-block">';
                html += '<div class="book-head"><h2>' + escapeHtml(book.title) + '</h2><span>' +
                    book.chapters.length + ' 章</span></div>';
                book.chapters.forEach(function(ch) {
                    var qCount = qByChapter[ch.num] || 0;
                    html += '<article class="chapter-card">';
                    html += '<div class="chapter-head">';
                    html += '<div class="chapter-no">' + String(ch.num).padStart(2, "0") + '</div>';
                    html += '<div class="chapter-info"><h3>第' + ch.num + '章 ' + escapeHtml(ch.title) + '</h3>';
                    html += '<p>' + ch.points.length + ' 个知识点 · ' + qCount + ' 道题</p></div>';
                    html += '<a class="btn btn-primary" href="practice.html?chapter=' + ch.num + '">开始刷题</a>';
                    html += '</div>';
                    html += '<details class="chapter-points"><summary>查看知识点（' + ch.points.length + '）</summary>';
                    html += '<div class="point-list">';
                    ch.points.forEach(function(pt) {
                        var pc = qByPoint[pt.id] || 0;
                        html += '<a href="practice.html?chapter=' + ch.num + '&point=' + encodeURIComponent(pt.id) + '"' +
                            (pc ? "" : ' class="is-empty"') + ' title="' + (pc ? pc + " 道题" : "暂无题目") + '">' +
                            escapeHtml(pt.id + " " + pt.title) + '</a>';
                    });
                    html += '</div></details></article>';
                });
                html += '</section>';
            });
            listEl.innerHTML = html;
        }

        tabsEl.addEventListener("click", function(e) {
            var btn = e.target.closest ? e.target.closest(".tab") : null;
            if (!btn) {
                return;
            }
            active = btn.getAttribute("data-book");
            renderTabs();
            renderChapters();
        });

        renderTabs();
        renderChapters();
    }

    // ---------- 按题型刷题 ----------
    function initTypes() {
        var el = $("typeList");
        if (!el) {
            return;
        }
        var counts = {};
        if (data.questions) {
            data.questions.forEach(function(q) {
                counts[q.type] = (counts[q.type] || 0) + 1;
            });
        } else if (data.stats) {
            counts = data.stats.byType || {};
        }

        el.innerHTML = data.types.map(function(t) {
            return '<a class="type-card" href="practice.html?type=' + t.id + '">' +
                '<span class="type-icon">' + escapeHtml(t.icon) + '</span>' +
                '<span class="type-info"><strong>' + escapeHtml(t.name) + '</strong>' +
                '<span>' + escapeHtml(t.desc) + '</span></span>' +
                '<span class="type-count">' + (counts[t.id] || 0) + ' 题</span>' +
                '</a>';
        }).join("");
    }

    // ---------- 刷题页 ----------
    function initPractice() {
        var params = new URLSearchParams(window.location.search);
        var chapterParam = params.get("chapter");
        var pointParam = params.get("point");
        var typeParam = params.get("type");

        var list = data.questions.slice();
        var title = "刷题";
        var subtitle = "";
        var backHref = "index.html";
        var backText = "返回首页";
        var chapterNum = null;

        if (typeParam) {
            var tinfo = typeInfo(typeParam);
            list = list.filter(function(q) {
                return q.type === typeParam;
            });
            title = tinfo ? tinfo.name : "按题型刷题";
            subtitle = "按题型刷题 · 共 " + list.length + " 题";
            backHref = "types.html";
            backText = "返回题型列表";
        } else if (pointParam) {
            list = list.filter(function(q) {
                return q.point === pointParam;
            });
            var pInfo = findPoint(pointParam);
            if (pInfo) {
                chapterNum = pInfo.chapter.num;
                title = pInfo.point.id + " " + pInfo.point.title;
                subtitle = "第" + pInfo.chapter.num + "章 " + pInfo.chapter.title + " · 共 " + list.length + " 题";
            } else {
                title = "知识点 " + pointParam;
                subtitle = "共 " + list.length + " 题";
            }
            backHref = "knowledge.html";
            backText = "返回知识点列表";
        } else if (chapterParam) {
            chapterNum = Number(chapterParam);
            var ch = findChapter(chapterNum);
            list = list.filter(function(q) {
                return q.chapter === chapterNum;
            });
            title = ch ? "第" + ch.num + "章 " + ch.title : "第 " + chapterParam + " 章";
            subtitle = "按知识点刷题 · 共 " + list.length + " 题";
            backHref = "knowledge.html";
            backText = "返回知识点列表";
        }

        setText("practiceTitle", title);
        setText("practiceSub", subtitle);
        var backLink = $("backLink");
        if (backLink) {
            backLink.href = backHref;
            backLink.textContent = "← " + backText;
        }
        document.title = title + " · 高数刷题";

        var area = $("questionArea");
        var progressBar = $("progressBar");
        var progressText = $("progressText");

        if (!list.length) {
            var emptyHtml = '<div class="q-card empty-state"><div class="empty-icon">📭</div><h2>暂时没有题目</h2>';
            if (pointParam) {
                emptyHtml += '<p>这个知识点还没有录入题目，可以先试试整章练习。</p>';
                if (chapterNum) {
                    emptyHtml += '<div class="q-actions"><a class="btn btn-primary" href="practice.html?chapter=' + chapterNum + '">按本章刷题</a>';
                    emptyHtml += '<a class="btn btn-ghost" href="knowledge.html">返回知识点列表</a></div>';
                } else {
                    emptyHtml += '<div class="q-actions"><a class="btn btn-primary" href="knowledge.html">返回知识点列表</a></div>';
                }
            } else {
                emptyHtml += '<p>换一个题型或返回列表看看。</p>';
                emptyHtml += '<div class="q-actions"><a class="btn btn-primary" href="' + backHref + '">' + backText + '</a></div>';
            }
            emptyHtml += '</div>';
            area.innerHTML = emptyHtml;
            if (progressBar) {
                progressBar.style.width = "0%";
            }
            return;
        }

        var idx = 0;
        var states = {};

        function getState(q) {
            if (!states[q.id]) {
                states[q.id] = { selected: null, submitted: false, correct: false, revealed: false, input: "" };
            }
            return states[q.id];
        }

        function updateProgress() {
            var pct = ((idx + 1) / list.length) * 100;
            progressBar.style.width = pct + "%";
            progressText.textContent = "第 " + (idx + 1) + " / " + list.length + " 题";
        }

        function renderQuestion() {
            if (idx >= list.length) {
                renderSummary();
                return;
            }
            updateProgress();
            var q = list[idx];
            var st = getState(q);
            var tinfo = typeInfo(q.type);
            var typeName = tinfo ? tinfo.name : q.type;

            var html = '<div class="q-card">';
            html += '<div class="q-meta"><span class="q-badge type">' + escapeHtml(typeName) +
                '</span><span class="q-badge">知识点 ' + escapeHtml(q.point) + '</span></div>';
            html += '<div class="q-stem">' + escapeHtml(q.stem) + '</div>';

            if (q.type === "choice") {
                var correctIdx = q.answer.charCodeAt(0) - 65;
                html += '<div class="options">';
                q.options.forEach(function(opt, i) {
                    var cls = "option";
                    if (st.submitted) {
                        if (i === correctIdx) {
                            cls += " is-correct";
                        } else if (i === st.selected) {
                            cls += " is-wrong";
                        }
                    } else if (st.selected === i) {
                        cls += " is-selected";
                    }
                    html += '<button type="button" class="' + cls + '" data-option="' + i + '">' +
                        '<span class="option-label">' + "ABCD".charAt(i) + '</span>' +
                        '<span class="option-text">' + escapeHtml(opt) + '</span></button>';
                });
                html += '</div>';
            } else if (q.type === "fill") {
                html += '<div class="fill-row"><input id="fillInput" type="text" placeholder="输入答案，例如 1/2" value="' +
                    escapeHtml(st.input) + '"' + (st.submitted ? " disabled" : "") + ' autocomplete="off"></div>';
            } else {
                html += '<textarea class="answer-area" id="answerArea" placeholder="在这里写出你的解题过程（选填）..."' +
                    (st.revealed ? " disabled" : "") + '>' + escapeHtml(st.input) + '</textarea>';
            }

            if (st.submitted || st.revealed) {
                if (q.type === "choice" || q.type === "fill") {
                    html += '<div class="feedback ' + (st.correct ? "ok" : "bad") + '">' +
                        (st.correct ? "回答正确！" :
                            "回答错误。正确答案：" + escapeHtml(q.answerDisplay || q.answer)) + '</div>';
                } else {
                    html += '<div class="analysis"><h4>参考答案</h4><p>' + escapeHtml(q.answerDisplay || q.answer) + '</p></div>';
                }
                html += '<div class="analysis"><h4>解析</h4><p>' + escapeHtml(q.analysis) + '</p></div>';
            }

            var isChoiceUnanswered = q.type === "choice" && st.selected === null;
            html += '<div class="q-actions">';
            html += '<button type="button" class="btn btn-ghost" id="prevBtn"' + (idx === 0 ? " disabled" : "") + '>← 上一题</button>';
            html += '<div class="q-main-actions">';
            if (!st.submitted && !st.revealed) {
                html += '<button type="button" class="btn btn-primary" id="submitBtn"' +
                    (isChoiceUnanswered ? " disabled" : "") + '>' +
                    (q.type === "big" || q.type === "app" ? "查看参考答案" : "提交答案") + '</button>';
            }
            html += '<button type="button" class="btn btn-ghost" id="nextBtn">' +
                (idx === list.length - 1 ? "完成练习" : "下一题 →") + '</button>';
            html += '</div></div></div>';

            area.innerHTML = html;
            renderMath(area);

            var prev = $("prevBtn");
            var next = $("nextBtn");
            var submit = $("submitBtn");
            if (prev) {
                prev.addEventListener("click", function() {
                    if (idx > 0) {
                        idx--;
                        renderQuestion();
                    }
                });
            }
            if (next) {
                next.addEventListener("click", function() {
                    idx++;
                    renderQuestion();
                });
            }
            if (submit) {
                submit.addEventListener("click", function() {
                    submitAnswer(q, st);
                });
            }

            if (q.type === "choice") {
                var opts = area.querySelectorAll(".option");
                opts.forEach(function(btn) {
                    btn.addEventListener("click", function() {
                        if (st.submitted) {
                            return;
                        }
                        st.selected = Number(btn.getAttribute("data-option"));
                        renderQuestion();
                    });
                });
            } else if (q.type === "fill") {
                var input = $("fillInput");
                input.addEventListener("input", function() {
                    st.input = input.value;
                });
                input.addEventListener("keydown", function(e) {
                    if (e.key === "Enter" && !st.submitted) {
                        e.preventDefault();
                        var val = input.value;
                        if (!val.trim()) {
                            return;
                        }
                        st.input = val;
                        st.submitted = true;
                        st.correct = checkFill(q, val);
                        renderQuestion();
                    }
                });
            } else {
                var ta = $("answerArea");
                ta.addEventListener("input", function() {
                    st.input = ta.value;
                });
            }
        }

        function submitAnswer(q, st) {
            if (q.type === "choice") {
                if (st.selected === null) {
                    return;
                }
                st.submitted = true;
                st.correct = "ABCD".charAt(st.selected) === String(q.answer).toUpperCase();
            } else if (q.type === "fill") {
                var input = $("fillInput");
                var val = input ? input.value : st.input;
                if (!val.trim()) {
                    return;
                }
                st.input = val;
                st.submitted = true;
                st.correct = checkFill(q, val);
            } else {
                st.revealed = true;
            }
            renderQuestion();
        }

        function renderSummary() {
            progressBar.style.width = "100%";
            progressText.textContent = "已完成";
            var auto = list.filter(function(q) {
                return q.type === "choice" || q.type === "fill";
            });
            var correct = auto.filter(function(q) {
                var s = states[q.id];
                return s && s.submitted && s.correct;
            }).length;
            var revealed = list.filter(function(q) {
                var s = states[q.id];
                return s && s.revealed;
            }).length;

            var html = '<div class="q-card summary-card"><h2>本组练习完成</h2>';
            html += '<p>选择题 / 填空题自动判分：答对 ' + correct + ' / ' + auto.length + ' 题。</p>';
            if (revealed) {
                html += '<p>已查看大题 / 应用题参考答案：' + revealed + ' 题。</p>';
            }
            html += '<div class="q-actions"><a class="btn btn-primary" href="' + backHref + '">' + backText + '</a>' +
                '<button type="button" class="btn btn-ghost" id="restartBtn">重新开始</button></div></div>';
            area.innerHTML = html;
            $("restartBtn").addEventListener("click", function() {
                states = {};
                idx = 0;
                renderQuestion();
            });
        }

        renderQuestion();
    }

    // ---------- 模拟考试 ----------
    function initExam() {
        var area = $("examArea");
        if (!area) {
            return;
        }
        var titleEl = $("examTitle");
        var subEl = $("examSub");
        var params = new URLSearchParams(window.location.search);
        var bookParam = params.get("book");

        var EXAM_PLAN = [
            { type: "choice", count: 5, score: 4 },
            { type: "fill", count: 5, score: 4 },
            { type: "big", count: 5, score: 8 },
            { type: "app", count: 1, score: 20 }
        ];
        var DURATION = 90 * 60;
        var state = null;

        function bookQuestions(bookId) {
            return data.questions.filter(function(q) {
                return bookIdOf(q) === bookId;
            });
        }

        function bookById(bookId) {
            for (var i = 0; i < data.books.length; i++) {
                if (data.books[i].id === bookId) {
                    return data.books[i];
                }
            }
            return null;
        }

        function renderPicker() {
            if (titleEl) {
                titleEl.textContent = "模拟考试";
            }
            if (subEl) {
                subEl.textContent = "选择一本教材开始考试：每套卷子随机抽取 5 道选择、5 道填空、5 道大题、1 道应用题，满分 100 分，限时 90 分钟；整套卷子只包含同一本书的题目。";
            }
            var html = '<div class="exam-picker">';
            data.books.forEach(function(book) {
                var list = bookQuestions(book.id);
                var counts = {};
                list.forEach(function(q) {
                    counts[q.type] = (counts[q.type] || 0) + 1;
                });
                var ok = EXAM_PLAN.every(function(p) {
                    return (counts[p.type] || 0) >= p.count;
                });
                var first = book.chapters[0].num;
                var last = book.chapters[book.chapters.length - 1].num;
                html += '<article class="exam-pick-card">';
                html += '<h2>' + escapeHtml(book.title) + '</h2>';
                html += '<p>' + escapeHtml(book.short) + ' · 第 ' + first + '–' + last + ' 章</p>';
                html += '<ul class="exam-counts">';
                EXAM_PLAN.forEach(function(p) {
                    var t = typeInfo(p.type);
                    html += '<li>' + escapeHtml(t ? t.name : p.type) + '：' + (counts[p.type] || 0) + ' 题</li>';
                });
                html += '</ul>';
                html += '<button type="button" class="btn btn-primary" data-book="' + book.id + '"' +
                    (ok ? "" : " disabled") + '>开始考试</button>';
                html += '</article>';
            });
            html += '</div>';
            area.innerHTML = html;
            area.querySelectorAll("[data-book]").forEach(function(btn) {
                btn.addEventListener("click", function() {
                    startExam(btn.getAttribute("data-book"));
                });
            });
        }

        function buildPaper(bookId) {
            var pool = bookQuestions(bookId);
            var paper = [];
            EXAM_PLAN.forEach(function(p) {
                var picked = shuffle(pool.filter(function(q) {
                    return q.type === p.type;
                })).slice(0, p.count);
                picked.forEach(function(q) {
                    paper.push({ q: q, score: p.score });
                });
            });
            return paper;
        }

        function startExam(bookId) {
            if (state && state.timerId) {
                clearInterval(state.timerId);
            }
            var book = bookById(bookId);
            var paper = buildPaper(bookId);
            if (!book || !paper.length) {
                return;
            }
            state = {
                book: book,
                bookId: bookId,
                paper: paper,
                answers: {},
                selfGrades: {},
                submitted: false,
                remaining: DURATION,
                timerId: null,
                startAt: Date.now(),
                used: 0
            };
            if (titleEl) {
                titleEl.textContent = "模拟考试 · " + book.title;
            }
            if (subEl) {
                subEl.textContent = "共 " + paper.length + " 题 · 满分 100 分 · 限时 90 分钟 · 整套卷子只包含" +
                    (bookId === "shang" ? "上册" : "下册") + "题目";
            }
            renderPaper();
            state.timerId = setInterval(function() {
                if (!state || state.submitted) {
                    clearInterval(state.timerId);
                    return;
                }
                state.remaining -= 1;
                updateTimer();
                if (state.remaining <= 0) {
                    submitExam(true);
                }
            }, 1000);
        }

        function formatTime(sec) {
            sec = Math.max(0, sec);
            var m = Math.floor(sec / 60);
            var s = sec % 60;
            return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
        }

        function updateTimer() {
            var el = $("examTimer");
            if (el && state) {
                el.textContent = "剩余时间 " + formatTime(state.remaining);
            }
        }

        function renderPaper() {
            var html = '<div class="exam-bar"><span class="exam-timer" id="examTimer">剩余时间 ' +
                formatTime(state.remaining) + '</span></div>';
            var sections = [
                { type: "choice", title: "一、选择题", score: 4 },
                { type: "fill", title: "二、填空题", score: 4 },
                { type: "big", title: "三、大题", score: 8 },
                { type: "app", title: "四、应用题", score: 20 }
            ];
            var num = 0;
            sections.forEach(function(sec) {
                var items = state.paper.filter(function(item) {
                    return item.q.type === sec.type;
                });
                if (!items.length) {
                    return;
                }
                html += '<section class="exam-section">';
                html += '<h2 class="exam-section-title">' + sec.title + '（' + items.length + ' 题，每题 ' +
                    sec.score + ' 分）</h2>';
                items.forEach(function(item) {
                    num++;
                    html += renderExamItem(item.q, num, item.score);
                });
                html += '</section>';
            });
            html += '<div class="q-actions exam-submit-row">';
            html += '<a class="btn btn-ghost" href="exam.html">返回选题</a>';
            html += '<button type="button" class="btn btn-primary" id="submitExam">交卷并查看成绩</button>';
            html += '</div>';
            area.innerHTML = html;
            renderMath(area);

            area.querySelectorAll(".option").forEach(function(btn) {
                btn.addEventListener("click", function() {
                    if (state.submitted) {
                        return;
                    }
                    var qid = btn.getAttribute("data-qid");
                    state.answers[qid] = btn.getAttribute("data-letter");
                    area.querySelectorAll('.option[data-qid="' + qid + '"]').forEach(function(b) {
                        b.classList.toggle("is-selected", b === btn);
                    });
                });
            });
            area.querySelectorAll(".exam-fill").forEach(function(input) {
                input.addEventListener("input", function() {
                    state.answers[input.getAttribute("data-qid")] = input.value;
                });
            });
            area.querySelectorAll(".exam-textarea").forEach(function(ta) {
                ta.addEventListener("input", function() {
                    state.answers[ta.getAttribute("data-qid")] = ta.value;
                });
            });
            var submitBtn = $("submitExam");
            if (submitBtn) {
                submitBtn.addEventListener("click", function() {
                    submitExam(false);
                });
            }
        }

        function renderExamItem(q, num, scoreValue) {
            var tinfo = typeInfo(q.type);
            var typeName = tinfo ? tinfo.name : q.type;
            var html = '<article class="exam-q" data-qid="' + q.id + '">';
            html += '<div class="q-meta"><span class="q-badge type">' + escapeHtml(typeName) +
                '</span><span class="q-badge">第 ' + num + ' 题 · ' + scoreValue + ' 分</span>' +
                '<span class="q-badge">知识点 ' + escapeHtml(q.point) + '</span></div>';
            html += '<div class="q-stem">' + escapeHtml(q.stem) + '</div>';
            if (q.type === "choice") {
                html += '<div class="options">';
                q.options.forEach(function(opt, i) {
                    var letter = "ABCD".charAt(i);
                    html += '<button type="button" class="option" data-qid="' + q.id + '" data-letter="' + letter + '">' +
                        '<span class="option-label">' + letter + '</span>' +
                        '<span class="option-text">' + escapeHtml(opt) + '</span></button>';
                });
                html += '</div>';
            } else if (q.type === "fill") {
                html += '<div class="fill-row"><input type="text" class="exam-fill" data-qid="' + q.id +
                    '" placeholder="输入答案" autocomplete="off"></div>';
            } else {
                html += '<textarea class="answer-area exam-textarea" data-qid="' + q.id +
                    '" placeholder="写出你的解题过程..."></textarea>';
            }
            html += '</article>';
            return html;
        }

        function scoreObjective() {
            var score = 0;
            state.paper.forEach(function(item) {
                var q = item.q;
                if (q.type === "choice") {
                    if (state.answers[q.id] === q.answer) {
                        score += item.score;
                    }
                } else if (q.type === "fill") {
                    if (checkFill(q, state.answers[q.id] || "")) {
                        score += item.score;
                    }
                }
            });
            return score;
        }

        function scoreSubjective() {
            var score = 0;
            state.paper.forEach(function(item) {
                var q = item.q;
                if (q.type === "big" || q.type === "app") {
                    var g = state.selfGrades[q.id];
                    if (g === "correct") {
                        score += item.score;
                    } else if (g === "partial") {
                        score += item.score / 2;
                    }
                }
            });
            return score;
        }

        function scoreBoardHtml() {
            var obj = scoreObjective();
            var subj = scoreSubjective();
            var total = obj + subj;
            var html = '<div class="score-row">';
            html += '<div class="score-item"><strong>' + total + '</strong><span>总分 / 100</span></div>';
            html += '<div class="score-item"><strong>' + obj + '</strong><span>客观题 / 40</span></div>';
            html += '<div class="score-item"><strong>' + subj + '</strong><span>主观题 / 60（自评）</span></div>';
            html += '</div>';
            return html;
        }

        function submitExam(auto) {
            if (!state || state.submitted) {
                return;
            }
            state.submitted = true;
            if (state.timerId) {
                clearInterval(state.timerId);
                state.timerId = null;
            }
            area.querySelectorAll(".exam-fill, .exam-textarea").forEach(function(el) {
                var id = el.getAttribute("data-qid");
                if (el.value !== undefined && el.value !== null) {
                    state.answers[id] = el.value;
                }
            });
            state.used = Math.round((Date.now() - state.startAt) / 1000);
            renderResult(auto);
        }

        function renderResult(auto) {
            var book = state.book;
            var html = '<div class="q-card result-card">';
            html += '<h2>' + escapeHtml(book.title) + ' · 模拟考试结果</h2>';
            if (auto) {
                html += '<p class="result-warn">时间到，已自动交卷。</p>';
            }
            html += '<p>用时：' + formatTime(state.used) + ' · 满分 100 分</p>';
            html += '<div id="scoreBoard">' + scoreBoardHtml() + '</div>';
            html += '<p class="result-note">说明：选择题、填空题由系统自动判分；大题、应用题请对照参考答案后点选自评，分数会实时更新。</p>';
            html += '<div class="q-actions"><button type="button" class="btn btn-primary" id="againBtn">重新组卷</button>' +
                '<a class="btn btn-ghost" href="index.html">返回首页</a></div>';
            html += '</div>';

            state.paper.forEach(function(item, idx) {
                html += renderReviewItem(item, idx + 1);
            });
            area.innerHTML = html;
            renderMath(area);

            var again = $("againBtn");
            if (again) {
                again.addEventListener("click", function() {
                    if (state && state.timerId) {
                        clearInterval(state.timerId);
                    }
                    renderPicker();
                });
            }
            area.querySelectorAll(".grade-btn").forEach(function(btn) {
                btn.addEventListener("click", function() {
                    var qid = btn.getAttribute("data-qid");
                    state.selfGrades[qid] = btn.getAttribute("data-grade");
                    area.querySelectorAll('.grade-btn[data-qid="' + qid + '"]').forEach(function(b) {
                        b.classList.toggle("is-selected", b === btn);
                    });
                    var board = $("scoreBoard");
                    if (board) {
                        board.innerHTML = scoreBoardHtml();
                    }
                });
            });
        }

        function renderReviewItem(item, num) {
            var q = item.q;
            var user = state.answers[q.id];
            var tinfo = typeInfo(q.type);
            var typeName = tinfo ? tinfo.name : q.type;
            var correct = false;
            var status = "";
            if (q.type === "choice") {
                correct = user === q.answer;
                status = '<span class="q-badge ' + (correct ? "badge-ok" : "badge-bad") + '">' +
                    (correct ? "正确" : "错误") + '</span>';
            } else if (q.type === "fill") {
                correct = checkFill(q, user || "");
                status = '<span class="q-badge ' + (correct ? "badge-ok" : "badge-bad") + '">' +
                    (correct ? "正确" : "错误") + '</span>';
            } else {
                status = '<span class="q-badge badge-self">自评</span>';
            }

            var html = '<article class="q-card exam-review-q">';
            html += '<div class="q-meta"><span class="q-badge type">' + escapeHtml(typeName) +
                '</span><span class="q-badge">第 ' + num + ' 题 · ' + item.score + ' 分</span>' +
                '<span class="q-badge">知识点 ' + escapeHtml(q.point) + '</span>' + status + '</div>';
            html += '<div class="q-stem">' + escapeHtml(q.stem) + '</div>';

            if (q.type === "choice") {
                var correctIdx = q.answer.charCodeAt(0) - 65;
                html += '<div class="options">';
                q.options.forEach(function(opt, i) {
                    var cls = "option";
                    if (i === correctIdx) {
                        cls += " is-correct";
                    } else if (user === "ABCD".charAt(i)) {
                        cls += " is-wrong";
                    }
                    html += '<div class="' + cls + '"><span class="option-label">' + "ABCD".charAt(i) +
                        '</span><span class="option-text">' + escapeHtml(opt) + '</span></div>';
                });
                html += '</div>';
                if (!correct) {
                    html += '<div class="feedback bad">你的答案：' + escapeHtml(user || "未作答") +
                        '；正确答案：' + escapeHtml(q.answerDisplay || q.answer) + '</div>';
                }
            } else if (q.type === "fill") {
                html += '<div class="analysis"><h4>你的答案</h4><p>' + escapeHtml(user || "未作答") + '</p></div>';
                html += '<div class="feedback ' + (correct ? "ok" : "bad") + '">正确答案：' + escapeHtml(q.answerDisplay || q.answer) + '</div>';
            } else {
                html += '<div class="analysis"><h4>你的作答</h4><p>' + escapeHtml(user || "未作答") + '</p></div>';
                html += '<div class="analysis"><h4>参考答案</h4><p>' + escapeHtml(q.answerDisplay || q.answer) + '</p></div>';
            }
            html += '<div class="analysis"><h4>解析</h4><p>' + escapeHtml(q.analysis) + '</p></div>';

            if (q.type === "big" || q.type === "app") {
                html += '<div class="self-grade" data-qid="' + q.id + '"><span>自评：</span>' +
                    '<button type="button" class="btn btn-ghost grade-btn" data-qid="' + q.id + '" data-grade="correct">答对（' + item.score + '分）</button>' +
                    '<button type="button" class="btn btn-ghost grade-btn" data-qid="' + q.id + '" data-grade="partial">部分对（' + (item.score / 2) + '分）</button>' +
                    '<button type="button" class="btn btn-ghost grade-btn" data-qid="' + q.id + '" data-grade="wrong">答错（0分）</button>' +
                    '</div>';
            }
            html += '</article>';
            return html;
        }

        if (bookParam && bookById(bookParam)) {
            startExam(bookParam);
        } else {
            renderPicker();
        }
    }

    function init() {
        if (!data) {
            return;
        }
        var page = document.body.getAttribute("data-page");
        if (page === "home") {
            initHome();
        } else if (page === "knowledge") {
            initKnowledge();
        } else if (page === "types") {
            initTypes();
        } else if (page === "practice") {
            initPractice();
        } else if (page === "exam") {
            initExam();
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
