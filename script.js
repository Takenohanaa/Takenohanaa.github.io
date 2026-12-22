"use strict";

document.addEventListener('DOMContentLoaded', function() {
    const routes = document.querySelectorAll('.pages');

    const githubBtn = document.getElementById('githubBtn');
    const biliBtn = document.getElementById('biliBtn');
    const openBtn = document.getElementById('openBtn');
    const sidenav = document.getElementById('mainSidenav');
    const closeBtn = document.getElementById('closeBtn');

    // ---------- 卡片数据（初始内容，按需增删） ----------
    const cardData = {
        games: [
            { title: '游戏名称 A', desc: '一句话简介这个游戏（占位文本）。', meta: 'PC · 2026', tags: ['Steam', '独立'] },
            { title: '游戏名称 B', desc: '一句话简介这个游戏（占位文本）。', meta: 'PS5 · 2025', tags: ['主机', '剧情'] },
            { title: '游戏名称 C', desc: '一句话简介这个游戏（占位文本）。', meta: '安卓 · 2024', tags: ['手游'] }
        ],
        apps: [
            { title: '应用名称 A', desc: '一句话简介这个应用（占位文本）。', meta: 'Windows · 2026', tags: ['工具'] },
            { title: '应用名称 B', desc: '一句话简介这个应用（占位文本）。', meta: 'Android · 2025', tags: ['效率'] },
            { title: '应用名称 C', desc: '一句话简介这个应用（占位文本）。', meta: '网页 · 2024', tags: ['在线'] }
        ],
        study: [
            { title: '学习笔记 A', desc: '一句话简介这篇笔记（占位文本）。', meta: '数学 · 2026', tags: ['数学'] },
            { title: '学习笔记 B', desc: '一句话简介这篇笔记（占位文本）。', meta: '编程 · 2025', tags: ['C++'] },
            { title: '学习笔记 C', desc: '一句话简介这篇笔记（占位文本）。', meta: '语言 · 2024', tags: ['英语'] }
        ]
    };

    // ---------- 卡片方法 Card ----------
    // 新建卡片时直接调用（也可在控制台里调用），例如：
    //   Card.add('games', { title: '新游戏', desc: '简介', meta: 'PC · 2026', tags: ['Steam'] });
    //   Card.add('apps',  { title: '新应用', desc: '简介', tags: ['工具'], href: 'https://example.com' });
    // 不传 href 时，卡片默认跳到占位详情页 #detail?type=<类型>&id=<下标>
    const Card = {
        // 生成一张卡片元素（不插入页面）
        create: function(item, href) {
            const card = document.createElement('a');
            card.className = 'card';
            card.href = href || item.href || '#';

            const title = document.createElement('h3');
            title.className = 'card-title';
            title.textContent = item.title || '';

            const desc = document.createElement('p');
            desc.className = 'card-desc';
            desc.textContent = item.desc || '';

            const meta = document.createElement('div');
            meta.className = 'card-meta';
            meta.textContent = item.meta || '';

            const tags = document.createElement('div');
            tags.className = 'card-tags';
            (item.tags || []).forEach(function(tag) {
                const span = document.createElement('span');
                span.textContent = tag;
                tags.appendChild(span);
            });

            card.appendChild(title);
            card.appendChild(desc);
            card.appendChild(meta);
            card.appendChild(tags);
            return card;
        },

        // 往指定列表追加一张卡片，同时登记数据供详情页读取
        add: function(type, item) {
            const list = document.getElementById(type + 'Cards');
            if (!list || !cardData[type]) {
                throw new Error('未知卡片分组：' + type + '（可用：games / apps / study）');
            }
            const index = cardData[type].length;
            cardData[type].push(item);
            const card = Card.create(item, item.href || ('#detail?type=' + type + '&id=' + index));
            list.appendChild(card);
            return card;
        },

        // 整组替换某个页面的卡片
        set: function(type, items) {
            const list = document.getElementById(type + 'Cards');
            if (!list) {
                throw new Error('页面容器不存在：' + type);
            }
            cardData[type] = items.slice();
            list.textContent = '';
            cardData[type].forEach(function(item, i) {
                list.appendChild(Card.create(item, item.href || ('#detail?type=' + type + '&id=' + i)));
            });
        },

        // 清空某个页面的卡片
        clear: function(type) {
            Card.set(type, []);
        }
    };
    window.Card = Card; // 暴露到全局，之后其他脚本/控制台可直接调用

    function renderCards() {
        ['games', 'apps', 'study'].forEach(function(type) {
            if (document.getElementById(type + 'Cards')) {
                Card.set(type, cardData[type]);
            }
        });
    }
    renderCards();

    // 占位详情页：显示被点击卡片的信息
    function renderDetail(type, id) {
        const title = document.getElementById('detailTitle');
        const desc = document.getElementById('detailDesc');
        const meta = document.getElementById('detailMeta');
        const tags = document.getElementById('detailTags');
        const item = cardData[type] && cardData[type][Number(id)];

        tags.textContent = '';

        if (!item) {
            title.textContent = '未找到该条目';
            desc.textContent = '返回列表重新选择吧。';
            meta.textContent = '';
            return;
        }

        title.textContent = item.title;
        desc.textContent = item.desc || '';
        meta.textContent = item.meta || '';
        (item.tags || []).forEach(function(tag) {
            const span = document.createElement('span');
            span.textContent = tag;
            tags.appendChild(span);
        });
    }

    // 解析 #pageId?type=...&id=... 形式的 hash
    function parseHash() {
        const raw = window.location.hash.replace(/^#/, '');
        const parts = raw.split('?');
        return {
            pageId: parts[0],
            params: new URLSearchParams(parts[1] || '')
        };
    }

    function router() {
        let hash = window.location.hash;

        if (!hash) {
            window.location.replace('#home');
            return;
        }

        const routeInfo = parseHash();
        const pageId = routeInfo.pageId;

        routes.forEach(route => {
            route.classList.remove('active');
        });

        let targetpage = document.getElementById(pageId);

        if (!targetpage) {
            targetpage = document.getElementById('home');
        }

        targetpage.classList.add('active');

        if (pageId === 'detail') {
            renderDetail(routeInfo.params.get('type'), routeInfo.params.get('id'));
        }
    }
    window.addEventListener('hashchange', router);
    router();

    const detailBack = document.getElementById('detailBack');
    if (detailBack) {
        detailBack.addEventListener('click', function() {
            const type = parseHash().params.get('type');
            window.location.hash = '#' + (cardData[type] ? type : 'home');
        });
    }

    const navLinks = sidenav.querySelectorAll('a');
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            sidenav.classList.remove('open');
        });
    });

    if (githubBtn) {
        githubBtn.addEventListener('click', function() {
            window.open('https://github.com/Takenohanaa', '_blank');
        });
    }
    if (biliBtn) {
        biliBtn.addEventListener('click', function() {
            window.open('https://space.bilibili.com/551484771?spm_id_from=333.1007.0.0', '_blank');
        });
    }
    if (openBtn && sidenav) {
        openBtn.addEventListener('click', function() {
            sidenav.classList.add('open');
        });
    }
    if (closeBtn && sidenav) {
        closeBtn.addEventListener('click', function() {
            sidenav.classList.remove('open');
        });
    }

    // 背景图按设备加载：只下载当前设备需要的一张（index.html 中已 preload 预热）
    const bgQuery = window.matchMedia('(max-width: 768px)');
    function updateBackground() {
        const src = bgQuery.matches
            ? 'Resources/images/bg_phone.webp'
            : 'Resources/images/amiya.webp';
        document.body.style.backgroundImage = 'url("' + src + '")';
    }
    updateBackground();
    if (typeof bgQuery.addEventListener === 'function') {
        bgQuery.addEventListener('change', updateBackground);
    }
});
