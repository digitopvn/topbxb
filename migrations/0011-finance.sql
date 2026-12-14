-- Internal VND records. Composite references prevent cross-company allocations.
CREATE TABLE finance_centers (
  org_id TEXT NOT NULL REFERENCES organizations(id), id TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE,
  project_id TEXT, PRIMARY KEY(org_id,id), UNIQUE(org_id,name),
  FOREIGN KEY(org_id,project_id) REFERENCES projects(org_id,id)
);
CREATE TABLE finance_vendors (
  org_id TEXT NOT NULL REFERENCES organizations(id), id TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE,
  kind TEXT NOT NULL CHECK(kind IN ('vendor','partner')), customer_id TEXT,
  PRIMARY KEY(org_id,id), UNIQUE(org_id,name),
  FOREIGN KEY(org_id,customer_id) REFERENCES customers(org_id,id)
);
CREATE TABLE finance_terms (
  org_id TEXT NOT NULL, vendor_id TEXT NOT NULL, version INTEGER NOT NULL, contact TEXT, terms TEXT,
  PRIMARY KEY(org_id,vendor_id,version),
  FOREIGN KEY(org_id,vendor_id) REFERENCES finance_vendors(org_id,id)
);
CREATE TABLE finance_policy (
  org_id TEXT PRIMARY KEY REFERENCES organizations(id), threshold INTEGER NOT NULL CHECK(threshold>=0),
  version INTEGER NOT NULL
);
CREATE TABLE finance_periods (
  org_id TEXT NOT NULL REFERENCES organizations(id), period TEXT NOT NULL, version INTEGER NOT NULL,
  closed INTEGER NOT NULL CHECK(closed IN (0,1)), statement_net INTEGER, reason TEXT,
  PRIMARY KEY(org_id,period,version)
);
CREATE TABLE finance_budgets (
  org_id TEXT NOT NULL, center_id TEXT NOT NULL, period TEXT NOT NULL, version INTEGER NOT NULL,
  budget INTEGER NOT NULL CHECK(budget>=0), planned_inflow INTEGER NOT NULL CHECK(planned_inflow>=0),
  assumptions TEXT, PRIMARY KEY(org_id,center_id,period,version),
  FOREIGN KEY(org_id,center_id) REFERENCES finance_centers(org_id,id)
);
CREATE TABLE finance_purchases (
  org_id TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE, date TEXT NOT NULL,
  vendor_id TEXT NOT NULL, terms_version INTEGER NOT NULL, center_id TEXT NOT NULL, description TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount>0), version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','ordered','partial','received','cancelled')),
  received INTEGER NOT NULL DEFAULT 0 CHECK(received BETWEEN 0 AND amount),
  PRIMARY KEY(org_id,id), UNIQUE(org_id,name),
  FOREIGN KEY(org_id,vendor_id,terms_version) REFERENCES finance_terms(org_id,vendor_id,version),
  FOREIGN KEY(org_id,center_id) REFERENCES finance_centers(org_id,id)
);
CREATE TABLE finance_purchase_events (
  org_id TEXT NOT NULL, purchase_id TEXT NOT NULL, version INTEGER NOT NULL, date TEXT NOT NULL,
  status TEXT NOT NULL, received INTEGER NOT NULL, reference TEXT COLLATE NOCASE,
  PRIMARY KEY(org_id,purchase_id,version), UNIQUE(org_id,reference),
  FOREIGN KEY(org_id,purchase_id) REFERENCES finance_purchases(org_id,id)
);
CREATE TABLE finance_invoices (
  org_id TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE, date TEXT NOT NULL,
  due_date TEXT NOT NULL CHECK(due_date>=date), center_id TEXT NOT NULL,
  direction TEXT NOT NULL CHECK(direction IN ('receivable','payable')), party TEXT NOT NULL,
  vendor_id TEXT, purchase_id TEXT, order_id TEXT,
  amount INTEGER NOT NULL CHECK(amount>0), paid INTEGER NOT NULL DEFAULT 0 CHECK(paid BETWEEN 0 AND amount),
  version INTEGER NOT NULL DEFAULT 1, void_reason TEXT, void_date TEXT,
  CHECK((void_date IS NULL)=(void_reason IS NULL) AND (void_date IS NULL OR (void_date>=date AND paid=0))),
  PRIMARY KEY(org_id,id), UNIQUE(org_id,name),
  FOREIGN KEY(org_id,center_id) REFERENCES finance_centers(org_id,id),
  FOREIGN KEY(org_id,vendor_id) REFERENCES finance_vendors(org_id,id),
  FOREIGN KEY(org_id,purchase_id) REFERENCES finance_purchases(org_id,id),
  FOREIGN KEY(org_id,order_id) REFERENCES sales_records(org_id,id)
);
CREATE INDEX finance_by_purchase ON finance_invoices(org_id,purchase_id);
CREATE INDEX finance_by_order ON finance_invoices(org_id,order_id);
CREATE TABLE finance_cash (
  org_id TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE, date TEXT NOT NULL,
  direction TEXT NOT NULL CHECK(direction IN ('expense','inflow','refund')), amount INTEGER NOT NULL CHECK(amount>0),
  invoice_id TEXT, note TEXT, file_id TEXT, reversal_of TEXT,
  PRIMARY KEY(org_id,id), UNIQUE(org_id,name), UNIQUE(org_id,reversal_of),
  CHECK(reversal_of IS NULL OR (invoice_id IS NULL AND direction='refund')),
  FOREIGN KEY(org_id,reversal_of) REFERENCES finance_cash(org_id,id),
  FOREIGN KEY(org_id,invoice_id) REFERENCES finance_invoices(org_id,id),
  FOREIGN KEY(org_id,file_id) REFERENCES files(org_id,id)
);
CREATE INDEX finance_by_invoice ON finance_cash(org_id,invoice_id,date);
CREATE INDEX finance_by_date ON finance_cash(org_id,date);
CREATE TABLE finance_allocations (
  org_id TEXT NOT NULL, cash_id TEXT NOT NULL, center_id TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0),
  PRIMARY KEY(org_id,cash_id,center_id),
  FOREIGN KEY(org_id,cash_id) REFERENCES finance_cash(org_id,id),
  FOREIGN KEY(org_id,center_id) REFERENCES finance_centers(org_id,id)
);
