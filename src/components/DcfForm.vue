<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElForm, ElFormItem, ElInputNumber, ElButton, ElCard, ElAlert, ElInput, ElDivider, ElTag, ElTooltip, ElIcon } from 'element-plus'
import { InfoFilled } from '@element-plus/icons-vue'
import { computeDCF, type DcfInputs, type DcfResult } from '@/lib/dcf'
import DcfChart from '@/components/DcfChart.vue'

const UNIT_LABEL = '亿元'
const PER_SHARE_UNIT_LABEL = '元/股'
const SHARE_UNIT_LABEL = '亿股'
const YI_TO_YUAN = 1e8
const YI_TO_SHARE_COUNT = 1e8
const amountFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const perShareFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 4 })

const years = ref(5)
const discountRate = ref(0.1)
const terminalGrowthRate = ref(0.03)
const netDebt = ref(0)
const sharesOutstanding = ref<number | undefined>(undefined)

const companyQuery = ref('')
const loadingPrefill = ref(false)

const cashFlows = ref<number[]>(Array.from({ length: years.value }, () => 100))

function updateYears(val: number | null | undefined) {
  if (typeof val !== 'number' || Number.isNaN(val)) return
  years.value = val
  cashFlows.value = Array.from({ length: years.value }, (_, i) => cashFlows.value[i] ?? 100)
}

const inputs = computed<DcfInputs>(() => ({
  cashFlows: cashFlows.value,
  discountRate: discountRate.value,
  terminalGrowthRate: terminalGrowthRate.value,
  netDebt: netDebt.value,
  sharesOutstanding:
    sharesOutstanding.value !== undefined && sharesOutstanding.value > 0
      ? sharesOutstanding.value * YI_TO_SHARE_COUNT
      : undefined,
}))

const result = ref<DcfResult | null>(null)
const error = ref<string | null>(null)

// 仅展示可公开的AI返回与提示，避免泄露敏感Prompt细节
const aiRaw = ref<string | null>(null)
const aiModel = ref<string | null>(null)
const aiHint = ref<string | null>(null)
const aiFull = ref<any>(null)

async function prefill() {
  error.value = null
  loadingPrefill.value = true
  try {
    const { fetchDcfPrefill } = await import('@/services/aiPrefill')
    const data = await fetchDcfPrefill(companyQuery.value)
    aiRaw.value = data._rawResponse ?? null
    aiModel.value = (data as any)._model ?? null
    aiHint.value = '此为AI返回的原始内容片段（金额单位：亿元），供核对数据来源与格式。'
    aiFull.value = (data as any)._dashscopeResponse ?? null
    if (data.cashFlows && data.cashFlows.length > 0) {
      years.value = data.cashFlows.length
      cashFlows.value = data.cashFlows
    }
    if (typeof data.discountRate === 'number') discountRate.value = data.discountRate
    if (typeof data.terminalGrowthRate === 'number') terminalGrowthRate.value = data.terminalGrowthRate
    if (typeof data.netDebt === 'number') netDebt.value = data.netDebt
    if (typeof data.sharesOutstanding === 'number' && Number.isFinite(data.sharesOutstanding)) {
      sharesOutstanding.value = data.sharesOutstanding / YI_TO_SHARE_COUNT
    }
  } catch (e: any) {
    error.value = e?.message ?? String(e)
  } finally {
    loadingPrefill.value = false
  }
}

function runDCF() {
  try {
    error.value = null
    result.value = computeDCF(inputs.value)
  } catch (e: any) {
    error.value = e?.message ?? String(e)
  }
}

function formatAmount(n: number | undefined, unit = UNIT_LABEL) {
  if (n === undefined || n === null || Number.isNaN(n)) return '-'
  const formatted = amountFormatter.format(n)
  return unit ? `${formatted} ${unit}` : formatted
}

function formatPerShare(n: number | undefined) {
  if (n === undefined || n === null || Number.isNaN(n)) return '-'
  const formatted = perShareFormatter.format(n * YI_TO_YUAN)
  return `${formatted} ${PER_SHARE_UNIT_LABEL}`
}
</script>

<template>
  <ElCard class="panel">
    <template #header>
      <div class="card-header">
        <div class="title-block">
          <div>
            <div class="card-title">DCF估值参数</div>
            <div class="card-subtitle">逐步完善现金流假设，所有金额均以{{ UNIT_LABEL }}计价</div>
          </div>
          <div class="card-meta">
            <ElTag type="success" size="small">专业级体验</ElTag>
            <ElTag type="info" size="small">金额单位：{{ UNIT_LABEL }}</ElTag>
          </div>
        </div>
        <div class="header-actions">
          <ElTooltip content="根据公司自动预填参数（金额单位：亿元）" placement="top">
            <ElButton plain :loading="loadingPrefill" @click="prefill">AI预填</ElButton>
          </ElTooltip>
          <ElButton type="primary" @click="runDCF">立即计算</ElButton>
        </div>
      </div>
    </template>

    <div class="panel-body">
      <section class="form-pane" aria-label="估值参数输入">
        <ElForm label-width="170px" label-position="left" size="large" class="form">
          <div class="section">
            <div class="section-heading">
              <div class="section-title">基础参数</div>
              <div class="section-subtitle">设置折现率、终值假设与资本结构（金额单位：亿元）</div>
            </div>
            <div class="grid-2">
              <ElFormItem>
                <template #label>
                  预测年数
                  <ElTooltip content="用于预测自由现金流的年数，一般为5-10年。年数越长，远期不确定性越高。">
                    <ElIcon style="vertical-align: middle; margin-left:4px;"><InfoFilled /></ElIcon>
                  </ElTooltip>
                </template>
                <ElInputNumber :min="1" :max="30" v-model="years" @change="updateYears" />
              </ElFormItem>
              <ElFormItem>
                <template #label>
                  折现率 (WACC)
                  <ElTooltip content="加权平均资本成本，用于将未来现金流折现到现值。单位为小数，例如10%填0.10。">
                    <ElIcon style="vertical-align: middle; margin-left:4px;"><InfoFilled /></ElIcon>
                  </ElTooltip>
                </template>
                <ElInputNumber :step="0.01" :min="0.01" :max="0.5" v-model="discountRate" />
              </ElFormItem>
              <ElFormItem>
                <template #label>
                  终值增长率 (g)
                  <ElTooltip content="在稳定期的长期增长率，通常不应高于长期名义GDP增速。单位为小数，例如3%填0.03。">
                    <ElIcon style="vertical-align: middle; margin-left:4px;"><InfoFilled /></ElIcon>
                  </ElTooltip>
                </template>
                <ElInputNumber :step="0.005" :min="0.0" :max="0.1" v-model="terminalGrowthRate" />
              </ElFormItem>
              <ElFormItem>
                <template #label>
                  净债务 (亿元)
                  <ElTooltip content="净债务=总债务-现金及等价物，金额以亿元为单位。用于将企业价值(EV)转为股权价值。为负表示净现金。">
                    <ElIcon style="vertical-align: middle; margin-left:4px;"><InfoFilled /></ElIcon>
                  </ElTooltip>
                </template>
                <ElInputNumber :min="-1e6" :max="1e6" :step="0.1" :precision="2" v-model="netDebt" />
              </ElFormItem>
              <ElFormItem>
                <template #label>
                  流通股 ({{ SHARE_UNIT_LABEL }}，可选)
                  <ElTooltip :content="`公司已发行并在外流通的普通股数量（单位：${SHARE_UNIT_LABEL}）。用于将股权总价值换算为每股价值。`">
                    <ElIcon style="vertical-align: middle; margin-left:4px;"><InfoFilled /></ElIcon>
                  </ElTooltip>
                </template>
                <ElInputNumber :min="0" :max="1e12" :step="0.01" :precision="4" v-model="sharesOutstanding" />
              </ElFormItem>
            </div>
          </div>

          <ElDivider />

          <div class="section">
            <div class="section-heading">
              <div class="section-title">现金流 (逐年，亿元)</div>
              <div class="section-subtitle">以亿元为单位输入自由现金流，支持自定义负值</div>
            </div>
            <div class="cf-grid">
              <div v-for="(cf, i) in cashFlows" :key="i" class="cf-item">
                <div class="cf-label">第 {{ i + 1 }} 年 (亿元)</div>
                <ElTooltip :content="`第 ${i+1} 年自由现金流(FCF)，单位：亿元。税后经营现金流-资本支出，可输入负值。`">
                  <ElInputNumber :min="-1e6" :max="1e6" :step="0.1" :precision="2" v-model="cashFlows[i]" />
                </ElTooltip>
              </div>
            </div>
          </div>

          <ElDivider />

          <div class="section">
            <div class="section-heading">
              <div class="section-title">公司搜索</div>
              <div class="section-subtitle">快速拉取公开数据草稿，默认金额单位：亿元</div>
            </div>
            <div class="actions-row">
              <ElTooltip content="公司关键词或股票代码">
                <ElInput v-model="companyQuery" placeholder="输入公司名称或股票代码" />
              </ElTooltip>
              <ElButton :loading="loadingPrefill" @click="prefill">AI预填</ElButton>
            </div>
            <p class="section-hint">提示：AI返回的数据可能存在时滞或偏差，建议结合财报与研报进行校准（金额单位：亿元）。</p>
          </div>
        </ElForm>
      </section>

      <aside class="insight-pane" aria-label="估值结果与辅助信息">
        <div class="insight-card">
          <div class="insight-title">建模提示</div>
          <ul class="insight-list">
            <li>以近三年的平均FCF作为基准，结合业务增速调整，统一转化为亿元单位。</li>
            <li>折现率可参考WACC或CAPM结果，适当加入风险溢价。</li>
            <li>净债务与流通股务必与最新财报保持一致，金额换算后输入。</li>
          </ul>
        </div>

        <ElAlert v-if="error" type="error" :title="error" show-icon class="alert" />

        <div v-if="result" class="result-card">
          <div class="result-heading">估值结果（单位：亿元）</div>
          <div class="result-stats">
            <div class="stat">
              <div class="stat-label">现金流现值合计 (亿元)</div>
              <div class="stat-value">{{ formatAmount(result.pvCashFlows.reduce((a,b)=>a+b,0)) }}</div>
            </div>
            <div class="stat">
              <div class="stat-label">终值现值 (亿元)</div>
              <div class="stat-value">{{ formatAmount(result.pvTerminalValue) }}</div>
            </div>
            <div class="stat">
              <div class="stat-label">企业价值 (EV，亿元)</div>
              <div class="stat-value">{{ formatAmount(result.enterpriseValue) }}</div>
            </div>
            <div v-if="result.equityValue !== undefined" class="stat">
              <div class="stat-label">股权价值 (亿元)</div>
              <div class="stat-value">{{ formatAmount(result.equityValue!) }}</div>
            </div>
            <div v-if="result.valuePerShare !== undefined" class="stat">
              <div class="stat-label">每股价值 (元/股)</div>
              <div class="stat-value highlight">{{ formatPerShare(result.valuePerShare!) }}</div>
            </div>
          </div>
          <div class="chart-card">
            <DcfChart :pvCashFlows="result.pvCashFlows" :pvTerminalValue="result.pvTerminalValue" />
          </div>
        </div>

        <div v-if="aiRaw || aiFull" class="ai-card">
          <div class="section-heading">
            <div class="section-title">AI返回内容</div>
            <div v-if="aiModel" class="section-subtitle">模型：{{ aiModel }}</div>
          </div>
          <div v-if="aiHint" class="ai-hint">{{ aiHint }}</div>
          <div class="ai-content">
            <pre v-if="aiRaw" class="ai-pre">{{ aiRaw }}</pre>
            <ElTooltip content="完整响应JSON(仅用于调试)">
              <details v-if="aiFull" class="ai-details">
                <summary>展开完整响应</summary>
                <pre class="ai-pre">{{ JSON.stringify(aiFull, null, 2) }}</pre>
              </details>
            </ElTooltip>
          </div>
        </div>
      </aside>
    </div>
  </ElCard>
</template>

<style scoped>
.panel {
  border-radius: 24px;
  border: 1px solid color-mix(in srgb, var(--color-border) 80%, transparent);
  background: color-mix(in srgb, var(--color-background-soft) 90%, transparent);
  box-shadow: 0 24px 60px rgba(24, 36, 64, 0.12);
}

.panel :deep(.el-card__header) {
  border-bottom: 1px solid color-mix(in srgb, var(--color-border) 80%, transparent);
  background: linear-gradient(135deg, color-mix(in srgb, var(--color-background) 92%, var(--primary) 8%), var(--color-background));
  padding: 28px;
}

.panel :deep(.el-card__body) {
  padding: 0;
}

.card-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.title-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.card-meta {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}

.card-title {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.card-subtitle {
  font-size: 14px;
  color: rgba(60, 60, 60, 0.6);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-actions :deep(.el-button) {
  min-width: 112px;
}

.panel-body {
  display: grid;
  grid-template-columns: minmax(0, 1.8fr) minmax(280px, 1fr);
  gap: 24px;
  padding: 28px;
}

.form-pane {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.section {
  border: 1px solid color-mix(in srgb, var(--color-border) 90%, transparent);
  border-radius: 20px;
  background: color-mix(in srgb, var(--color-background) 95%, rgba(64, 158, 255, 0.04) 5%);
  padding: 22px;
  box-shadow: 0 18px 45px rgba(32, 41, 64, 0.08);
}

.section-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 16px;
}

.section-title {
  font-size: 18px;
  font-weight: 600;
}

.section-subtitle {
  font-size: 13px;
  color: rgba(60, 60, 60, 0.65);
}

.section-hint {
  margin-top: 16px;
  font-size: 12px;
  color: rgba(60, 60, 60, 0.55);
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}

.cf-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
}

.cf-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid color-mix(in srgb, var(--color-border) 80%, transparent);
  background: color-mix(in srgb, var(--color-background) 94%, rgba(64, 158, 255, 0.05) 6%);
}

.cf-item :deep(.el-input-number) {
  width: 100%;
}

.cf-item :deep(.el-input-number .el-input__wrapper) {
  width: 100%;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-border) 80%, transparent);
  transition: box-shadow 0.2s ease;
}

.cf-item :deep(.el-input-number .el-input__wrapper.is-focus) {
  box-shadow: inset 0 0 0 1px var(--primary);
}

.cf-label {
  font-size: 12px;
  color: rgba(60, 60, 60, 0.65);
  font-weight: 500;
}

.actions-row {
  display: flex;
  gap: 12px;
  align-items: center;
}

.actions-row :deep(.el-input) {
  flex: 1 1 auto;
}

.insight-pane {
  display: flex;
  flex-direction: column;
  gap: 20px;
  position: sticky;
  top: 104px;
  align-self: start;
}

.insight-card,
.result-card,
.ai-card {
  border-radius: 20px;
  border: 1px solid color-mix(in srgb, var(--color-border) 90%, transparent);
  background: color-mix(in srgb, var(--color-background) 96%, rgba(255, 255, 255, 0.6) 4%);
  padding: 20px;
  box-shadow: 0 16px 36px rgba(24, 32, 56, 0.1);
}

.insight-title,
.result-heading {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 12px;
}

.insight-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  color: rgba(60, 60, 60, 0.68);
  padding-left: 18px;
}

.insight-list li {
  list-style: disc;
}

.alert {
  border-radius: 16px;
}

.result-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

.stat {
  background: color-mix(in srgb, var(--color-background-soft) 92%, rgba(64, 158, 255, 0.12) 8%);
  border: 1px solid color-mix(in srgb, var(--color-border) 90%, transparent);
  border-radius: 16px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.stat-label {
  font-size: 12px;
  color: rgba(60, 60, 60, 0.55);
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.stat-value.highlight {
  color: var(--primary);
}

.chart-card {
  border-radius: 16px;
  border: 1px solid color-mix(in srgb, var(--color-border) 85%, transparent);
  background: color-mix(in srgb, var(--color-background) 94%, rgba(103, 194, 58, 0.08) 6%);
  padding: 12px;
}

.chart-card :deep(.chart) {
  height: 320px;
}

.ai-card .section-heading {
  margin-bottom: 8px;
}

.ai-hint {
  font-size: 12px;
  color: rgba(60, 60, 60, 0.6);
  margin-bottom: 8px;
}

.ai-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ai-pre {
  white-space: pre-wrap;
  word-break: break-word;
  background: color-mix(in srgb, var(--color-background-mute) 92%, rgba(64, 158, 255, 0.08) 8%);
  padding: 12px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--color-border) 90%, transparent);
  font-size: 12px;
  line-height: 1.6;
}

.ai-details summary {
  cursor: pointer;
  font-size: 13px;
  color: var(--primary);
}

@media (max-width: 1200px) {
  .panel-body {
    grid-template-columns: 1fr;
  }

  .insight-pane {
    position: static;
  }
}

@media (max-width: 768px) {
  .panel :deep(.el-card__header) {
    padding: 22px;
  }

  .panel-body {
    padding: 22px;
    gap: 20px;
  }

  .section {
    padding: 18px;
  }

  .header-actions {
    width: 100%;
    justify-content: flex-start;
    flex-wrap: wrap;
  }

  .header-actions :deep(.el-button) {
    flex: 1 1 140px;
    min-width: unset;
  }

  .actions-row {
    flex-direction: column;
    align-items: stretch;
  }
}

@media (prefers-color-scheme: dark) {
  .card-subtitle,
  .section-subtitle,
  .section-hint,
  .cf-label,
  .insight-list,
  .ai-hint {
    color: rgba(235, 235, 235, 0.65);
  }

  .panel {
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.45);
    background: color-mix(in srgb, var(--color-background-soft) 86%, transparent);
  }

  .panel :deep(.el-card__header) {
    background: color-mix(in srgb, var(--color-background) 92%, rgba(64, 158, 255, 0.12) 8%);
  }

  .section,
  .insight-card,
  .result-card,
  .ai-card {
    background: color-mix(in srgb, var(--color-background-soft) 94%, rgba(255, 255, 255, 0.1) 6%);
    box-shadow: 0 16px 45px rgba(0, 0, 0, 0.45);
  }

  .stat {
    background: color-mix(in srgb, var(--color-background-mute) 92%, rgba(64, 158, 255, 0.16) 8%);
  }

  .chart-card {
    background: color-mix(in srgb, var(--color-background-mute) 90%, rgba(103, 194, 58, 0.18) 10%);
  }

  .ai-pre {
    background: color-mix(in srgb, var(--color-background-mute) 90%, rgba(64, 158, 255, 0.18) 10%);
  }
}
</style>
