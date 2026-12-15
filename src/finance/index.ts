import type { Tool } from '../shared.js'
import { planningTools } from './planning.js'
import { purchaseTools } from './purchases.js'
import { invoiceTools } from './invoices.js'
import { cashTools } from './cash.js'
import { financeList } from './list.js'
import { financeDue } from './due.js'
import { reportTools } from './report.js'

export const financeTools: Record<string, Tool> = {
  ...planningTools,
  ...purchaseTools,
  ...invoiceTools,
  ...cashTools,
  finance_list: financeList,
  finance_due: financeDue,
  ...reportTools,
}

financeTools.finance_policy_set.roles = ['owner']
financeTools.finance_period_set.roles = ['owner']
