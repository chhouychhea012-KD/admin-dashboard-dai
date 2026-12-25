CREATE TABLE calendar_notices (
 id uuid PRIMARY KEY,
 owner_id uuid NOT NULL REFERENCES users(id),
 person_id uuid NOT NULL,
 ceremony_id uuid,
 obligation_id uuid,
 direction varchar(20) NOT NULL CHECK (direction IN ('THEY_REPAY','WE_REPAY','INFORMATION')),
 notified_on date NOT NULL,
 wedding_date date NOT NULL,
 due_date date,
 planned_amount numeric(14,2) CHECK (planned_amount > 0),
 currency varchar(3) CHECK (currency IN ('USD','KHR')),
 status varchar(12) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','COMPLETED','CANCELLED')),
 announced_by varchar(120),
 note varchar(500),
 version bigint NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (owner_id,person_id) REFERENCES people(owner_id,id),
 FOREIGN KEY (owner_id,ceremony_id) REFERENCES ceremonies(owner_id,id),
 FOREIGN KEY (owner_id,obligation_id) REFERENCES obligations(owner_id,id),
 CHECK ((planned_amount IS NULL AND currency IS NULL) OR (planned_amount IS NOT NULL AND currency IS NOT NULL)),
 CHECK (currency <> 'KHR' OR planned_amount = trunc(planned_amount)),
 CHECK (direction <> 'INFORMATION' OR (due_date IS NULL AND obligation_id IS NULL AND planned_amount IS NULL)),
 CHECK (direction = 'INFORMATION' OR due_date IS NOT NULL),
 CHECK (obligation_id IS NULL OR planned_amount IS NULL)
);
CREATE INDEX calendar_notices_owner_wedding ON calendar_notices(owner_id,wedding_date);
CREATE INDEX calendar_notices_owner_due ON calendar_notices(owner_id,due_date);
CREATE INDEX calendar_notices_owner_notified ON calendar_notices(owner_id,notified_on);
INSERT INTO role_permissions(role_code,permission)
 SELECT role_code,'CALENDAR_READ' FROM role_permissions
 WHERE permission IN ('CONTACT_READ','CEREMONY_READ','LEDGER_READ')
 GROUP BY role_code HAVING count(*)=3
 ON CONFLICT DO NOTHING;
INSERT INTO role_permissions(role_code,permission)
 SELECT role_code,'CALENDAR_WRITE' FROM role_permissions
 WHERE permission IN ('CALENDAR_READ','CONTACT_READ','CEREMONY_WRITE')
 GROUP BY role_code HAVING count(*)=3
 ON CONFLICT DO NOTHING;
