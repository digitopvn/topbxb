import { salesForecast } from './forecast.js'
import type { Tool } from '../shared.js'
import { archiveTools, catalogTools } from './catalog.js'
import { pipelineTools } from './pipeline.js'
import { quoteTools } from './quotes.js'
import { reportTools } from './reports.js'
import { serviceTools } from './service.js'

export const salesTools: Record<string, Tool> = {
  ...catalogTools,
  ...archiveTools,
  ...pipelineTools,
  ...quoteTools,
  ...serviceTools,
  ...reportTools,
  sales_forecast: salesForecast,
}
for (const [name, t] of Object.entries(salesTools))
  t.roles = Object.hasOwn(catalogTools, name) ? ['owner', 'admin'] : ['owner', 'admin', 'lead']
