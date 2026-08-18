<!--
  @component MaskText 文本敏感信息脱敏组件
  @description
  支持按规则 [前明文位数, 脱敏替换字符, 后明文位数] 对手机号、身份证、姓名、银行卡号等文本进行安全脱敏展示。
-->
<script lang="ts">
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

/**
 * 当文本长度不足以同时满足前后明文位数时的脱敏优先方向
 */
export type MaskPriority = 'start' | 'end'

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

/**
 * 根据脱敏规则对文本进行脱敏处理
 *
 * @param text 原始文本
 * @param rules 脱敏规则 [前, 中, 后]
 * @param priority 当文本长度不足时的脱敏优先方向，默认 'start'
 * @returns 脱敏后的文本
 *
 * @example
 * maskText('13455667890', [3, '*', 4])
 * // '134****7890'
 *
 * @example
 * maskText('马云', [1, '*', 1], 'start')
 * // '马*'
 */
export function maskText(text: string, rules: MaskRules, priority: MaskPriority = 'start'): string {
  if (!text || !rules) return text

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
}
</script>

<script lang="ts" setup>
import { computed } from 'vue'

/**
 * MaskText 文本脱敏组件
 *
 * 将原始文本拆成前、中、后三部分，根据规则配置进行脱敏替换。
 * 支持两种使用方式：
 * - 默认直接渲染脱敏后的文本
 * - 通过默认插槽自定义渲染内容（接收 { maskText } 参数）
 *
 * @example 基础用法（默认渲染）
 * <MaskText text="13455667890" :rules="[3, '*', 4]" />
 * // 输出: 134****7890
 *
 * @example 自定义插槽渲染
 * <MaskText text="13455667890" :rules="[3, '*', 4]" v-slot="{ maskText }">
 *   <span class="masked">{{ maskText }}</span>
 * </MaskText>
 *
 * @example 短文本 + priority
 * <MaskText text="马云" :rules="[1, '*', 1]" priority="start" v-slot="{ maskText }">
 *   {{ maskText }}
 * </MaskText>
 * // 输出: 马*
 *
 * <MaskText text="马云" :rules="[1, '*', 1]" priority="end" v-slot="{ maskText }">
 *   {{ maskText }}
 * </MaskText>
 * // 输出: *云
 */

interface Props {
  /** 原始文本 */
  text?: string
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
  priority?: MaskPriority
}

const props = withDefaults(defineProps<Props>(), {
  text: '',
  enabled: true,
  priority: 'start',
})

const maskedText = computed(() => {
  const { text, enabled, rules, priority } = props
  if (!enabled) return text
  return maskText(text, rules, priority)
})
</script>

<template>
  <slot :maskedText="maskedText">
    {{ maskedText }}
  </slot>
</template>
