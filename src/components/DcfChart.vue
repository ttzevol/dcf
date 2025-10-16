<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart, BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

const props = defineProps<{ pvCashFlows: number[]; pvTerminalValue: number }>()

const chartEl = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null

function render() {
  if (!chartEl.value) return
  if (!chart) chart = echarts.init(chartEl.value)
  const xLabels = props.pvCashFlows.map((_, i) => `Y${i + 1}`)
  chart.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['PV of CF', 'PV Terminal'] },
    grid: { left: 40, right: 20, top: 30, bottom: 30 },
    xAxis: { type: 'category', data: xLabels },
    yAxis: { type: 'value', name: 'Value' },
    series: [
      {
        type: 'bar',
        name: 'PV of CF',
        data: props.pvCashFlows,
        itemStyle: { color: '#409EFF' },
      },
      {
        type: 'line',
        name: 'PV Terminal',
        data: props.pvCashFlows.map((_, i) => (i === props.pvCashFlows.length - 1 ? props.pvTerminalValue : null)),
        symbolSize: 12,
        itemStyle: { color: '#67C23A' },
      },
    ],
  })
}

onMounted(render)
watch(() => [props.pvCashFlows, props.pvTerminalValue], render)
</script>

<template>
  <div ref="chartEl" class="chart"></div>
</template>

<style scoped>
.chart {
  width: 100%;
  height: 360px;
}
</style>
