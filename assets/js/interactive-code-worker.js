/*
 * interactive-code-worker.js — 交互式代码块的 Python 运行时（Web Worker）
 * ---------------------------------------------------------------------------
 * 职责：
 *   1. 懒加载 Pyodide：只有收到第一条 run 消息才 importScripts + 实例化，
 *      页面本身不承担任何运行时开销。
 *   2. 转发 stdout / stderr：按「行」批量回传，主线程边跑边显示。
 *   3. 清洗 traceback：去掉 Pyodide 自身的内部栈帧，只留用户代码的位置。
 *
 * 消息协议（主线程 → Worker）
 *   { type: 'init', indexURL }            设定 Pyodide 资源目录（只发一次）
 *   { type: 'run',  id, code }            执行一段代码，id 用于对齐输出
 *
 * 消息协议（Worker → 主线程）
 *   { type: 'loading', id }               首次需要下载运行时
 *   { type: 'start',   id }               运行时就绪，开始执行
 *   { type: 'stdout',  id, text }         一行标准输出
 *   { type: 'stderr',  id, text }         一行标准错误
 *   { type: 'done',    id, durationMs }   正常结束
 *   { type: 'error',   id, message, durationMs }  抛异常结束
 *
 * 中断方式：主线程直接 terminate 本 Worker（纯 Python 死循环只有这样才能停下）。
 */
'use strict';

var runtimeIndexURL = '';
var runtimePromise = null;

// Pyodide 解释器与自身实现相关的栈帧，对使用者没有价值
var INTERNAL_FRAME = /^\s+File "\/(?:lib\/python|.*pyodide|.*_pyodide)/;
var FRAME_SOURCE = /^\s{4}/;
var CARET_LINE = /^\s*[\^~]{2,}\s*$/;

function post(message) {
  self.postMessage(message);
}

/**
 * 取得（必要时创建）Pyodide 实例。
 * @returns {Promise<any>}
 */
function ensureRuntime() {
  if (runtimePromise === null) {
    importScripts(runtimeIndexURL + 'pyodide.js');
    runtimePromise = loadPyodide({ indexURL: runtimeIndexURL }).then(function (pyodide) {
      pyodide.setStdout({
        batched: function (line) {
          post({ type: 'stdout', text: line });
        }
      });
      pyodide.setStderr({
        batched: function (line) {
          post({ type: 'stderr', text: line });
        }
      });
      return pyodide;
    });
  }
  return runtimePromise;
}

/**
 * 把 Python 异常整理成一段干净的 traceback。
 * @param {any} error
 * @returns {string}
 */
function formatError(error) {
  var text = (error && (error.message || error.toString())) || '未知错误';
  var lines = String(text).split('\n');
  var kept = [];
  var skipping = false;

  for (var i = 0; i < lines.length; i += 1) {
    var line = lines[i];

    if (INTERNAL_FRAME.test(line)) {
      skipping = true;
      continue;
    }
    if (skipping) {
      // 内部栈帧的源码行与 ^^^ 标记一并丢弃，遇到下一帧或异常行再恢复
      if (FRAME_SOURCE.test(line) || CARET_LINE.test(line) || line.trim() === '') {
        continue;
      }
      skipping = false;
    }
    kept.push(line);
  }

  return kept.join('\n').trim();
}

/**
 * 执行一条 run 消息。
 * @param {{id: number, code: string}} data
 */
function execute(data) {
  var startedAt = performance.now();

  if (runtimePromise === null) {
    post({ type: 'loading', id: data.id });
  }

  ensureRuntime()
    .then(function (pyodide) {
      post({ type: 'start', id: data.id });
      return pyodide.runPythonAsync(data.code);
    })
    .then(function () {
      post({ type: 'done', id: data.id, durationMs: performance.now() - startedAt });
    })
    .catch(function (error) {
      post({
        type: 'error',
        id: data.id,
        message: formatError(error),
        durationMs: performance.now() - startedAt
      });
    });
}

self.addEventListener('message', function (event) {
  var data = event.data || {};

  if (data.type === 'init') {
    runtimeIndexURL = data.indexURL || '';
    return;
  }
  if (data.type === 'run') {
    execute(data);
  }
});