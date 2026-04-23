<script lang="ts" setup>
/**
 * MaskText 文本脱敏组件
 *
 * 将原始文本拆成前、中、后三部分，根据规则配置进行脱敏替换。
 * 支持两种使用方式：
 * - 默认直接渲染脱敏后的文本
 * - 通过默认插槽自定义渲染内容（接收 { maskedText } 参数）
 *
 * @example 基础用法（默认渲染）
 * <MaskText text="13455667890" :rules="[3, '*', 4]" />
 * // 输出: 134****7890
 *
 * @example 自定义插槽渲染
 * <MaskText text="13455667890" :rules="[3, '*', 4]" v-slot="{ maskedText }">
 *   <span class="masked">{{ maskedText }}</span>
 * </MaskText>
 *
 * @example 短文本 + priority
 * <MaskText text="马云" :rules="[1, '*', 1]" priority="start" v-slot="{ maskedText }">
 *   {{ maskedText }}
 * </MaskText>
 * // 输出: 马*
 */

/**
 * 脱敏规则项：
 * - 数字(整数)：该部分明文展示的字符位数
 * - 字符串：该部分内容要被替换成的脱敏字符
 */
export type MaskRuleItem = number | string

/**
 * 脱敏规则数组：[前, 中, 后]
 */
export type MaskRules = [MaskRuleItem, MaskRuleItem, MaskRuleItem]

interface Props {
  /** 原始文本 */
  text: string
  /** 是否启用脱敏，默认 true */
  enabled?: boolean
  /** 脱敏规则 [前, 中, 后] */
  rules: MaskRules
  /**
   * 当文本长度不足以同时满足前后明文位数时的脱敏优先方向：
   * - 'start'：优先保留前面的明文（从后面缩减）→ '马*'
   * - 'end'：优先保留后面的明文（从前面缩减）→ '*云'
   * 默认 'start'
   */
  priority?: 'start' | 'end'
}

const props = withDefaults(defineProps<Props>(), {
  enabled: true,
  priority: 'start',
})

/**
 * 对一段文本应用脱敏替换
 * - 单字符：逐字重复替换（如 '*' → '****'）
 * - 多字符：直接作为整体替换字符串（如 '***' → '***'）
 */
function applyMask(section: string, replacement: string): string {
  if (!section) return ''
  if (replacement.length === 1) {
    return replacement.repeat(section.length)
  }
  return replacement
}

const maskedText = computed(() => {
  const { text, enabled, rules, priority } = props

  // 未启用脱敏、无文本或无规则，直接返回原文
  if (!enabled || !text || !rules) return text

  const len = text.length

  // 步骤 1：根据规则确定前、后的明文字符数
  let frontLen = typeof rules[0] === 'number' ? Math.max(0, rules[0]) : 0
  let backLen = typeof rules[2] === 'number' ? Math.max(0, rules[2]) : 0

  // 如果中间是数字规则，用它辅助计算 string 规则部分的长度
  if (typeof rules[1] === 'number') {
    const middleLen = Math.max(0, rules[1])
    // 前部分是 string → 从剩余推算
    if (typeof rules[0] === 'string') {
      frontLen = Math.max(0, len - middleLen - backLen)
    }
    // 后部分是 string → 从剩余推算
    if (typeof rules[2] === 'string') {
      backLen = Math.max(0, len - frontLen - middleLen)
    }
  }

  // 步骤 2：处理文本长度不足的情况
  // 当前后明文位数之和 ≥ 文本长度时，需要缩减以腾出至少 1 位给脱敏
  const hasStringRule =
    typeof rules[0] === 'string' || typeof rules[1] === 'string' || typeof rules[2] === 'string'

  if (hasStringRule && frontLen + backLen >= len) {
    if (priority === 'start') {
      // 优先保留前面：先确保 frontLen 不超限，再缩减 backLen
      frontLen = Math.min(frontLen, Math.max(0, len - 1))
      backLen = Math.max(0, len - frontLen - 1)
    } else {
      // 优先保留后面：先确保 backLen 不超限，再缩减 frontLen
      backLen = Math.min(backLen, Math.max(0, len - 1))
      frontLen = Math.max(0, len - backLen - 1)
    }
  }

  // 步骤 3：计算中间部分长度并拆分文本
  const middleLen = Math.max(0, len - frontLen - backLen)

  const frontPart = text.slice(0, frontLen)
  const middlePart = text.slice(frontLen, frontLen + middleLen)
  const backPart = backLen > 0 ? text.slice(len - backLen) : ''

  // 步骤 4：对每个部分应用脱敏规则
  const front = typeof rules[0] === 'string' ? applyMask(frontPart, rules[0]) : frontPart
  const middle = typeof rules[1] === 'string' ? applyMask(middlePart, rules[1]) : middlePart
  const back = typeof rules[2] === 'string' ? applyMask(backPart, rules[2]) : backPart

  return front + middle + back
})
</script>

<template>
  <slot :maskedText="maskedText">
    {{ maskedText }}
  </slot>
</template>
