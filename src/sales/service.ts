import { z } from 'zod'
import { getVisibleEntity, missing } from '../work/access.js'
import { note, ref, tool, version } from '../work/core.js'
import { add, change } from './records.js'
import { find, requireStatus } from './access.js'

export const serviceTools = {
  documents_create: tool(
    'sales',
    'Save a private text document for a customer.',
    { customer_ref: ref, name: ref, body: note },
    true,
    async (e, a, p) => {
      const customer = await getVisibleEntity(e, a, 'customer', p.customer_ref, true)
      return add(e, a, 'documents_create', {
        kind: 'document',
        name: p.name,
        customer: customer.id,
        status: 'active',
        details: { body: p.body },
      })
    },
  ),
  documents_update: tool(
    'sales',
    'Edit a customer document using its current version.',
    { document_ref: ref, ...version, body: note },
    true,
    async (e, a, p) => {
      const document = await find(e, a, 'document', p.document_ref, p.expected_version)
      return change(e, a, 'documents_update', document, { details: { body: p.body } })
    },
  ),
  tickets_create: tool(
    'sales',
    'Open a support ticket for a customer. Optionally link an order belonging to the same customer.',
    { customer_ref: ref, name: ref, body: note.optional(), order_ref: ref.optional() },
    true,
    async (e, a, p) => {
      const customer = await getVisibleEntity(e, a, 'customer', p.customer_ref, true)
      const order = p.order_ref ? await find(e, a, 'order', p.order_ref) : null
      if (order && order.customer_ref !== customer.id) missing(a)
      return add(e, a, 'tickets_create', {
        kind: 'ticket',
        name: p.name,
        customer: customer.id,
        status: 'open',
        dependencies: order ? [order] : [],
        details: { body: p.body, order_ref: order?.ref, order_name: order?.name },
      })
    },
  ),
  tickets_update: tool(
    'sales',
    'Start, resolve or reopen a support ticket. Save an optional private note.',
    { ticket_ref: ref, ...version, status: z.enum(['open', 'in_progress', 'resolved']), note: note.optional() },
    true,
    async (e, a, p) => {
      const ticket = await find(e, a, 'ticket', p.ticket_ref, p.expected_version)
      const allowed = { open: ['resolved'], in_progress: ['open'], resolved: ['open', 'in_progress'] }
      requireStatus(a, ticket, ...allowed[p.status])
      return change(e, a, 'tickets_update', ticket, { status: p.status, note: p.note })
    },
  ),
  surveys_record: tool(
    'sales',
    'Record one customer satisfaction response for a resolved ticket, from 1 (poor) to 5 (excellent).',
    { ticket_ref: ref, rating: z.number().int().min(1).max(5), comment: note.optional() },
    true,
    async (e, a, p) => {
      const ticket = await find(e, a, 'ticket', p.ticket_ref)
      requireStatus(a, ticket, 'resolved')
      return add(e, a, 'surveys_record', {
        kind: 'survey',
        name: ticket.name,
        parent: ticket,
        status: 'recorded',
        details: { rating: p.rating, comment: p.comment },
      })
    },
  ),
}
