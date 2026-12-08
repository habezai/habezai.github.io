/*
 * interactive-code.js — Just the Docs 交互式 Python 代码块
 * ---------------------------------------------------------------------------
 * 作用：把 Markdown 里 ```python（或 ```py）围栏渲染出的 div.highlighter-rouge
 *       升级为「可编辑 → 可运行 → 输出可查看、可打印」的交互式代码块。
 *
 * 设计取舍：
 *   1. 首屏零成本：页面加载只做 DOM 包装，不下载任何运行时。
 *   2. 按需加载：Pyodide（Python 的 WebAssembly 发行版，约 10 MB）在用户第一次点
 *      「运行」时才下载，之后由浏览器 HTTP 缓存复用。
 *   3. 隔离执行：代码跑在 Web Worker 里，写成死循环也只卡住 Worker，
 *      「停止」直接 terminate，主线程、滚动条、导航都不会被冻结。
 *   4. 共享命名空间：同一页面的所有代码块共用一个 Python 全局命名空间，
 *      先跑前面的块，后面的块就能复用它的函数与常量（书中常见的递进写法）。
 *   5. 编辑持久化：修改内容按「页面路径 + 块序号」存入 localStorage，刷新自动恢复。
 *
 * 关闭方式：
 *   整页关闭 —— front matter 写 interactive_code: false
 *   单块关闭 —— 围栏后加 {: .no-run }
 */
(function () {
  'use strict';

  var scriptEl = document.currentScript;

  var CONFIG = {
    BLOCK_SELECTOR: 'div.highlighter-rouge.language-python, div.highlighter-rouge.language-py',
    OPT_OUT_CLASS: 'no-run',
    WORKER_URL: (scriptEl && scriptEl.dataset.workerUrl) || '/assets/js/interactive-code-worker.js',
    PYODIDE_INDEX_URL:
      (scriptEl && scriptEl.dataset.pyodideIndexUrl) || 'https://cdn.jsdelivr.net/pyodide/v0.29.5/full/',
    STORAGE_PREFIX: 'jtd-ic:',
    INDENT: '    ', // 一个 Tab 等于 4 个空格，符合 PEP 8
    SAVE_DELAY_MS: 300, // 输入停顿多久后写入 localStorage
    FEEDBACK_MS: 1500 // 「已复制」提示停留时长
  };

  var TEXT = {
    label: 'Python',
    run: '运行',
    stop: '停止',
    runHint: '运行这段代码（Ctrl / ⌘ + Enter）',
    edit: '编辑',
    done: '完成',
    editHint: '在浏览器里直接改代码，改完点「运行」',
    copy: '复制',
    copied: '已复制',
    copyHint: '复制当前（可能已修改的）代码',
    reset: '重置',
    resetHint: '丢弃本地修改，恢复文章里的原始代码',
    edited: '已修改',
    output: '输出',
    noOutput: '（没有输出：这段代码没有调用 print，也没有产生任何标准输出）',
    loading: '首次运行需要加载 Python 运行时（约 10 MB），请稍候…',
    running: '运行中…',
    queued: '排队中，等上一个代码块跑完…',
    cancelled: '已取消',
    stopped: '已停止运行；运行时已重置，下次运行会重新加载。',
    ok: function (ms) {
      return '完成 · ' + ms + ' ms';
    },
    fail: function (ms) {
      return '出错 · ' + ms + ' ms';
    },
    workerFailed: '运行时加载失败（网络或 CDN 不可用）：'
  };

  var blocks = [];
  var queue = [];
  var currentRun = null;
  var nextRunId = 1;
  var runtime = { worker: null };

  /* ---------------------------------------------------------------- 工具函数 */

  function create(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function makeButton(text, extraClass, title) {
    var button = create('button', 'ic-btn' + (extraClass ? ' ' + extraClass : ''), text);
    button.type = 'button';
    if (title) button.title = title;
    return button;
  }

  function readStore(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null; // 隐私模式或存储被禁用时静默降级
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      /* 配额不足或存储被禁用：不影响运行，只是不持久化 */
    }
  }

  function removeStore(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (error) {
      /* 同上 */
    }
  }

  /* ------------------------------------------------------------ 代码块状态 */

  function currentCode(block) {
    if (block.editor) return block.editor.value;
    return block.codeEl.textContent.replace(/\n$/, '');
  }

  function updateChrome(block) {
    var active = block.running || block.queued;

    block.runBtn.textContent = active ? TEXT.stop : TEXT.run;
    block.runBtn.classList.toggle('ic-btn--primary', !active);
    block.runBtn.classList.toggle('ic-btn--stop', active);

    block.editBtn.textContent = block.editor ? TEXT.done : TEXT.edit;
    block.resetBtn.disabled = !block.dirty && !block.editor && block.output.hidden;
    block.badge.hidden = !block.dirty;
    block.el.classList.toggle('ic-editing', Boolean(block.editor));
  }

  function setStatus(block, text, kind) {
    block.status.textContent = text;
    block.status.className = 'ic-output-status' + (kind ? ' is-' + kind : '');
  }

  function appendOutput(block, text, kind) {
    if (!text) return;

    var span = create('span', 'ic-out-' + kind, text);
    block.outputBody.appendChild(span);
    if (text.charAt(text.length - 1) !== '\n') {
      block.outputBody.appendChild(document.createTextNode('\n'));
    }
    block.outputBody.scrollTop = block.outputBody.scrollHeight;

    if (kind !== 'hint') block.hasOutput = true;
  }

  function clearOutput(block) {
    block.outputBody.textContent = '';
    block.hasOutput = false;
    setStatus(block, '', '');
  }

  /* -------------------------------------------------------------- 编辑能力 */

  function growEditor(editor) {
    editor.style.height = 'auto';
    editor.style.height = editor.scrollHeight + 'px';
  }

  function saveNow(block) {
    var value = block.editor ? block.editor.value : currentCode(block);
    block.dirty = value !== block.originalText;

    if (block.dirty) writeStore(block.key, value);
    else removeStore(block.key);
  }

  var saveTimer = null;

  function scheduleSave(block) {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function () {
      saveNow(block);
    }, CONFIG.SAVE_DELAY_MS);
  }

  function onEditorKeydown(event, block) {
    var editor = block.editor;
    if (!editor) return;

    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      enqueue(block);
      return;
    }

    if (event.key !== 'Tab' || event.ctrlKey || event.metaKey || event.altKey) return;

    event.preventDefault();
    var value = editor.value;
    var start = editor.selectionStart;

    if (event.shiftKey) {
      // 减少缩进：删掉当前行行首最多一个 Tab 宽度的空格
      var lineStart = value.lastIndexOf('\n', start - 1) + 1;
      var removed = 0;
      while (
        removed < CONFIG.INDENT.length &&
        value.charAt(lineStart + removed) === ' '
      ) {
        removed += 1;
      }
      if (removed === 0) return;
      editor.value = value.slice(0, lineStart) + value.slice(lineStart + removed);
      editor.selectionStart = editor.selectionEnd = Math.max(lineStart, start - removed);
    } else {
      // 增加缩进
      editor.value = value.slice(0, start) + CONFIG.INDENT + value.slice(editor.selectionEnd);
      editor.selectionStart = editor.selectionEnd = start + CONFIG.INDENT.length;
    }

    growEditor(editor);
    scheduleSave(block);
  }

  function enterEdit(block) {
    if (block.editor) return;

    var editor = create('textarea', 'ic-editor');
    editor.spellcheck = false;
    editor.value = currentCode(block);
    editor.setAttribute('aria-label', 'Python 代码编辑器');
    editor.addEventListener('input', function () {
      growEditor(editor);
      scheduleSave(block);
      updateChrome(block);
    });
    editor.addEventListener('keydown', function (event) {
      onEditorKeydown(event, block);
    });
    editor.addEventListener('blur', function () {
      saveNow(block);
      updateChrome(block);
    });

    block.highlight.appendChild(editor);
    block.pre.hidden = true;
    block.editor = editor;

    growEditor(editor);
    editor.focus();
    updateChrome(block);
  }

  function exitEdit(block) {
    if (!block.editor) return;

    var value = block.editor.value;
    block.highlight.removeChild(block.editor);
    block.editor = null;
    block.pre.hidden = false;

    // 改过的代码以纯文本回显：保证「看到的」与「运行的」永远一致
    block.dirty = value !== block.originalText;
    if (block.dirty) {
      block.codeEl.textContent = value;
      writeStore(block.key, value);
    } else {
      block.codeEl.innerHTML = block.originalHTML;
      removeStore(block.key);
    }

    updateChrome(block);
  }

  function resetBlock(block) {
    if (block.editor) {
      block.highlight.removeChild(block.editor);
      block.editor = null;
      block.pre.hidden = false;
    }
    block.codeEl.innerHTML = block.originalHTML;
    block.dirty = false;
    removeStore(block.key);
    clearOutput(block);
    block.output.hidden = true;
    updateChrome(block);
  }

  /* -------------------------------------------------------------- 复制代码 */

  function copyCode(block) {
    var text = currentCode(block);

    function done() {
      var origin = TEXT.copy;
      block.copyBtn.textContent = TEXT.copied;
      window.setTimeout(function () {
        block.copyBtn.textContent = origin;
      }, CONFIG.FEEDBACK_MS);
    }

    function fallback() {
      var helper = create('textarea');
      helper.value = text;
      helper.setAttribute('readonly', 'readonly');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try {
        document.execCommand('copy');
        done();
      } catch (error) {
        /* 复制失败时保持按钮文案不变 */
      }
      document.body.removeChild(helper);
    }

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  /* ---------------------------------------------------------------- 运行时 */

  function getWorker() {
    if (!runtime.worker) {
      runtime.worker = new Worker(CONFIG.WORKER_URL);
      runtime.worker.addEventListener('message', onWorkerMessage);
      runtime.worker.addEventListener('error', onWorkerError);
      runtime.worker.postMessage({ type: 'init', indexURL: CONFIG.PYODIDE_INDEX_URL });
    }
    return runtime.worker;
  }

  function dropWorker() {
    if (!runtime.worker) return;
    runtime.worker.removeEventListener('message', onWorkerMessage);
    runtime.worker.removeEventListener('error', onWorkerError);
    runtime.worker.terminate();
    runtime.worker = null;
  }

  function onWorkerMessage(event) {
    var data = event.data || {};
    if (!currentRun) return;
    if (typeof data.id === 'number' && data.id !== currentRun.id) return;

    var block = currentRun.block;

    switch (data.type) {
      case 'loading':
        setStatus(block, TEXT.loading, 'pending');
        break;
      case 'start':
        setStatus(block, TEXT.running, 'pending');
        break;
      case 'stdout':
        appendOutput(block, data.text, 'out');
        break;
      case 'stderr':
        appendOutput(block, data.text, 'err');
        break;
      case 'done':
        if (!block.hasOutput) appendOutput(block, TEXT.noOutput, 'hint');
        setStatus(block, TEXT.ok(Math.round(data.durationMs)), 'ok');
        finishRun();
        break;
      case 'error':
        appendOutput(block, data.message, 'err');
        setStatus(block, TEXT.fail(Math.round(data.durationMs)), 'error');
        finishRun();
        break;
      default:
        break;
    }
  }

  function onWorkerError(event) {
    var block = currentRun ? currentRun.block : null;
    dropWorker();

    if (block) {
      appendOutput(block, TEXT.workerFailed + (event.message || '未知错误'), 'err');
      setStatus(block, '失败', 'error');
      finishRun();
    }
    queue.forEach(function (queuedBlock) {
      queuedBlock.queued = false;
      setStatus(queuedBlock, TEXT.cancelled, 'error');
      updateChrome(queuedBlock);
    });
    queue = [];
  }

  /* ------------------------------------------------------------ 运行 / 停止 */

  function enqueue(block) {
    if (block.running || block.queued) return;

    saveNow(block);
    block.queued = true;
    block.output.hidden = false;
    clearOutput(block);
    queue.push(block);
    updateChrome(block);

    if (currentRun) {
      setStatus(block, TEXT.queued, 'pending');
    }
    pump();
  }

  function pump() {
    if (currentRun || queue.length === 0) return;

    var block = queue.shift();
    var id = nextRunId;
    nextRunId += 1;

    block.queued = false;
    block.running = true;
    currentRun = { block: block, id: id };

    block.output.hidden = false;
    clearOutput(block);
    setStatus(block, TEXT.running, 'pending');
    updateChrome(block);

    try {
      getWorker().postMessage({ type: 'run', id: id, code: currentCode(block) });
    } catch (error) {
      appendOutput(block, TEXT.workerFailed + (error.message || '未知错误'), 'err');
      setStatus(block, '失败', 'error');
      finishRun();
    }
  }

  function finishRun() {
    if (!currentRun) return;

    var block = currentRun.block;
    block.running = false;
    currentRun = null;
    updateChrome(block);
    pump();
  }

  function stopRun(block) {
    if (block.queued) {
      var index = queue.indexOf(block);
      if (index >= 0) queue.splice(index, 1);
      block.queued = false;
      setStatus(block, TEXT.cancelled, 'muted');
      updateChrome(block);
      return;
    }

    if (!currentRun || currentRun.block !== block) return;

    // 纯 Python 死循环无法从外部打断，只能终止整个 Worker
    dropWorker();
    appendOutput(block, TEXT.stopped, 'err');
    setStatus(block, TEXT.stop, 'error');

    block.running = false;
    currentRun = null;
    updateChrome(block);

    var pending = queue;
    queue = [];
    pending.forEach(function (queuedBlock) {
      queuedBlock.queued = false;
      setStatus(queuedBlock, TEXT.cancelled, 'muted');
      updateChrome(queuedBlock);
    });
  }

  /* ------------------------------------------------------------ 单个块装配 */

  function setupBlock(blockEl, index) {
    var highlight = blockEl.querySelector('div.highlight');
    var pre = highlight ? highlight.querySelector('pre.highlight') : null;
    var codeEl = pre ? pre.querySelector('code') : null;
    if (!highlight || !pre || !codeEl) return;

    var block = {
      el: blockEl,
      highlight: highlight,
      pre: pre,
      codeEl: codeEl,
      originalHTML: codeEl.innerHTML,
      originalText: codeEl.textContent.replace(/\n$/, ''),
      key: CONFIG.STORAGE_PREFIX + window.location.pathname + '#' + index,
      editor: null,
      dirty: false,
      running: false,
      queued: false,
      hasOutput: false
    };

    blockEl.classList.add('ic-block');

    // 工具栏
    var bar = create('div', 'ic-bar');
    bar.appendChild(create('span', 'ic-lang', TEXT.label));
    block.badge = create('span', 'ic-badge', TEXT.edited);
    bar.appendChild(block.badge);

    block.runBtn = makeButton(TEXT.run, 'ic-btn--primary', TEXT.runHint);
    block.editBtn = makeButton(TEXT.edit, '', TEXT.editHint);
    block.copyBtn = makeButton(TEXT.copy, '', TEXT.copyHint);
    block.resetBtn = makeButton(TEXT.reset, '', TEXT.resetHint);

    // 稳定的锚点：样式类会随状态变化，data 属性不会
    block.runBtn.dataset.icAction = 'run';
    block.editBtn.dataset.icAction = 'edit';
    block.copyBtn.dataset.icAction = 'copy';
    block.resetBtn.dataset.icAction = 'reset';
    bar.appendChild(block.runBtn);
    bar.appendChild(block.editBtn);
    bar.appendChild(block.copyBtn);
    bar.appendChild(block.resetBtn);
    blockEl.insertBefore(bar, highlight);

    // 输出面板
    block.output = create('div', 'ic-output');
    block.output.hidden = true;
    var head = create('div', 'ic-output-head');
    head.appendChild(create('span', 'ic-output-title', TEXT.output));
    block.status = create('span', 'ic-output-status');
    head.appendChild(block.status);
    block.outputBody = create('pre', 'ic-output-body');
    block.output.appendChild(head);
    block.output.appendChild(block.outputBody);
    blockEl.appendChild(block.output);

    // 事件
    block.runBtn.addEventListener('click', function () {
      if (block.running || block.queued) stopRun(block);
      else enqueue(block);
    });
    block.editBtn.addEventListener('click', function () {
      if (block.editor) exitEdit(block);
      else enterEdit(block);
    });
    block.copyBtn.addEventListener('click', function () {
      copyCode(block);
    });
    block.resetBtn.addEventListener('click', function () {
      resetBlock(block);
    });

    // 恢复上次的编辑，但以只读形式展示（想改再点「编辑」）
    var saved = readStore(block.key);
    if (saved !== null && saved !== block.originalText) {
      block.codeEl.textContent = saved;
      block.dirty = true;
    }

    blocks.push(block);
    updateChrome(block);
  }

  /* ---------------------------------------------------------------- 初始化 */

  function init() {
    var nodes = document.querySelectorAll(CONFIG.BLOCK_SELECTOR);

    for (var i = 0; i < nodes.length; i += 1) {
      var node = nodes[i];
      if (node.classList.contains('ic-block')) continue;
      if (node.classList.contains(CONFIG.OPT_OUT_CLASS)) continue;
      if (node.closest('.' + CONFIG.OPT_OUT_CLASS)) continue;
      setupBlock(node, i);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
