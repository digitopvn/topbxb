-- Commercial documents share a lifecycle and a customer. The composite parent
-- key prevents both cross-organization and cross-customer document chains.
CREATE TABLE sales_records (
  org_id TEXT NOT NULL REFERENCES organizations(id),
  id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('product','voucher','tier','deal','quote','contract','order','document','ticket','survey')),
  name TEXT NOT NULL COLLATE NOCASE,
  customer_id TEXT,
  parent_id TEXT,
  amount_vnd INTEGER CHECK (amount_vnd IS NULL OR (typeof(amount_vnd)='integer' AND amount_vnd BETWEEN 0 AND 9007199254740991)),
  status TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details)),
  version INTEGER NOT NULL DEFAULT 1,
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (org_id,id),
  UNIQUE (org_id,customer_id,id),
  FOREIGN KEY (org_id,customer_id) REFERENCES customers(org_id,id),
  FOREIGN KEY (org_id,customer_id,parent_id) REFERENCES sales_records(org_id,customer_id,id),
  CHECK ((customer_id IS NULL) = (kind IN ('product','voucher','tier'))),
  CHECK ((parent_id IS NOT NULL) = (kind IN ('quote','contract','order','survey'))),
  CHECK ((amount_vnd IS NULL) = (kind IN ('document','ticket','survey')))
);
CREATE UNIQUE INDEX sales_catalog_name ON sales_records(org_id,kind,name)
  WHERE kind IN ('product','voucher','tier','order');
CREATE UNIQUE INDEX sales_tier_threshold ON sales_records(org_id,amount_vnd) WHERE kind='tier' AND archived=0;
CREATE UNIQUE INDEX sales_one_conversion ON sales_records(org_id,kind,parent_id)
  WHERE (kind='quote' AND status IN ('pending','accepted')) OR kind IN ('contract','survey')
     OR (kind='order' AND status<>'cancelled');
CREATE INDEX sales_by_customer ON sales_records(org_id,customer_id,kind,status);
CREATE INDEX sales_by_name ON sales_records(org_id,kind,name);
CREATE INDEX sales_by_date ON sales_records(org_id,archived,updated_at DESC,id DESC);

CREATE TABLE sales_history (
  org_id TEXT NOT NULL, record_id TEXT NOT NULL, version INTEGER NOT NULL,
  user_id TEXT NOT NULL, action TEXT NOT NULL, status TEXT NOT NULL, note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (org_id,record_id,version),
  FOREIGN KEY (org_id,record_id) REFERENCES sales_records(org_id,id),
  FOREIGN KEY (org_id,user_id) REFERENCES memberships(org_id,user_id)
);
