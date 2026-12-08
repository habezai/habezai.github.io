# frozen_string_literal: true
#
# 保护 markdown 里的行内数学，避免 kramdown 把 LaTeX 记号当成 markdown 语法吃掉。
#
# 背景（两种都真实出现过）：
#   1) 同一段落出现两个 * 时，kramdown 会把它们配成 <em>，<em> 插进 $...$ 内部就会把
#      行内公式的定界符拆断。KaTeX auto-render 于是把后面的正文也当成公式，页面上表现为
#      「同一个词出现两遍 + 裸 LaTeX」。
#   2) 下标里的 _ 同理，例如 $\mathbb{Z}_n$ 与 $\mathbb{Z}_{n_1}$ 会跨过中间的 $ 配成 <em>。
#
# 做法：markdown 转换之前，在行内数学 $...$ 内的 _ 和 * 前面补一个反斜杠。
# kramdown 会把这个反斜杠去掉，KaTeX 收到的仍是原来的 _ 和 *，渲染结果完全不变；
# 但 kramdown 的 span 解析器已经看不到这两个字符，不会再生成 <em> / <strong>。
#
# 不处理的区域：
#   - 展示公式 $$...$$：kramdown 对它原样透传，不解析 markdown，补反斜杠反而会污染公式
#   - 围栏代码块 ``` / ~~~ 与行内代码 `...`：代码示例一个字符都不改
module MathEscape
  FENCE_OPEN = /\A\s{0,3}(`{3,}|~{3,})/

  module_function

  def process(text)
    return text if text.nil? || text.empty?

    out = []
    in_fence = false
    fence_mark = nil

    text.split("\n", -1).each do |line|
      stripped = line.sub(/\A\s{0,3}/, '')

      if in_fence
        in_fence = false if fence_mark && stripped.start_with?(fence_mark)
        out << line
        next
      end

      if (m = FENCE_OPEN.match(line))
        fence_mark = m[1]
        in_fence = true
        out << line
        next
      end

      out << escape_line(line)
    end

    out.join("\n")
  end

  def escape_line(line)
    return line unless line.include?('_') || line.include?('*') || line.include?('|')

    out = +''
    pos = 0
    len = line.length

    while pos < len
      region = next_inline_math(line, pos)
      unless region
        out << line[pos..]
        break
      end

      start_at, end_at = region
      out << line[pos...start_at]
      out << escape_body(line[start_at...end_at])
      pos = end_at
    end

    out
  end

  # 从 pos 往后找下一个行内数学区域 [起, 止)（含 $ 定界符）；找不到返回 nil
  # 规则：跳过 $$ 展示公式、跳过行内代码 `...`
  def next_inline_math(line, pos)
    i = pos
    len = line.length
    in_code = false

    while i < len
      c = line[i]

      if c == '`'
        in_code = !in_code
        i += 1
        next
      end

      if in_code
        i += 1
        next
      end

      if c == '$'
        if line[i + 1] == '$'
          i += 2 # 展示公式起点，整段跳过
          next
        end

        close = closing_dollar(line, i + 1)
        return [i, close + 1] if close
      end

      i += 1
    end

    nil
  end

  # 找配对的行内右定界符：单个 $，且不与相邻的 $ 组成 $$
  def closing_dollar(line, from)
    j = from
    len = line.length
    while j < len
      if line[j] == '$'
        prev = j.zero? ? nil : line[j - 1]
        nxt = line[j + 1]
        return j unless prev == '$' || nxt == '$'
      end
      j += 1
    end
    nil
  end

  # 区域内的 _ * | 做转义，避免被 markdown 吃掉
  #   _ * : 否则会被配成 <em> / <strong>
  #   |   : 否则表格会在这里切断单元格，例如 $(|C|)^{-r}$
  #   \|  : kramdown 会吃掉反斜杠（表格里更会多吃一层），所以直接换成等价的 \Vert，
  #         既保住范数符号 ‖，也彻底消除竖线字符
  def escape_body(body)
    # 后面补一个空格，否则 \Vert 会和紧跟的字母粘成不存在的命令（\Vertz）
    body = body.gsub(/\\\|/, '\\Vert ')
    body.gsub(/(?<!\\)([_*|])/) { "\\#{Regexp.last_match(1)}" }
  end
end

Jekyll::Hooks.register [:pages, :documents], :pre_render do |item, _payload|
  item.content = MathEscape.process(item.content) if item.respond_to?(:content) && item.content
end