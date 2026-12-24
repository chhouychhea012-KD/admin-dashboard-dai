CREATE TABLE people (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id),
 full_name varchar(120) NOT NULL, alternate_name varchar(120), village varchar(120) NOT NULL,
 phone varchar(32), commune varchar(120), district varchar(120), province varchar(120),
 relationship varchar(60), note varchar(500), archived_at timestamptz,
 version bigint NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id,id)
);
CREATE INDEX people_owner_name ON people(owner_id,full_name);
CREATE TABLE ceremonies (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), title varchar(120) NOT NULL,
 type varchar(20) NOT NULL CHECK(type IN ('MY_WEDDING','OTHER_WEDDING','OTHER')),
 host_name varchar(120), ceremony_date date NOT NULL, location varchar(200), note varchar(500),
 archived_at timestamptz, version bigint NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id,id)
);
CREATE TABLE gifts (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), reference varchar(32) NOT NULL,
 person_id uuid NOT NULL, ceremony_id uuid, obligation_id uuid,
 direction varchar(10) NOT NULL CHECK(direction IN ('GIVEN','RECEIVED')),
 purpose varchar(20) NOT NULL CHECK(purpose IN ('ORIGINAL_GIFT','RETURN_GIFT')),
 amount numeric(14,2) NOT NULL CHECK(amount > 0), currency varchar(3) NOT NULL CHECK(currency IN ('USD','KHR')),
 gift_date date NOT NULL, expect_return boolean NOT NULL, person_name varchar(120) NOT NULL,
 village varchar(120) NOT NULL, ceremony_title varchar(120), payment_method varchar(20),
 note varchar(500), version bigint NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_id,id), UNIQUE(owner_id,reference),
 FOREIGN KEY(owner_id,person_id) REFERENCES people(owner_id,id),
 FOREIGN KEY(owner_id,ceremony_id) REFERENCES ceremonies(owner_id,id),
 CHECK(currency <> 'KHR' OR amount=trunc(amount)),
 CHECK((purpose='ORIGINAL_GIFT' AND obligation_id IS NULL) OR (purpose='RETURN_GIFT' AND obligation_id IS NOT NULL AND NOT expect_return))
);
CREATE TABLE obligations (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), original_id uuid NOT NULL UNIQUE,
 person_id uuid NOT NULL, kind varchar(12) NOT NULL CHECK(kind IN ('PAYABLE','RECEIVABLE')),
 currency varchar(3) NOT NULL CHECK(currency IN ('USD','KHR')), expected numeric(14,2) NOT NULL CHECK(expected>0),
 version bigint NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id,id),
 FOREIGN KEY(owner_id,original_id) REFERENCES gifts(owner_id,id),
 FOREIGN KEY(owner_id,person_id) REFERENCES people(owner_id,id)
);
ALTER TABLE gifts ADD FOREIGN KEY(owner_id,obligation_id) REFERENCES obligations(owner_id,id);
CREATE TABLE waivers (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL, obligation_id uuid NOT NULL, amount numeric(14,2) NOT NULL CHECK(amount>0),
 reason varchar(500) NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(owner_id,obligation_id) REFERENCES obligations(owner_id,id)
);
CREATE TABLE gift_reversals (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL, gift_id uuid NOT NULL UNIQUE, reason varchar(500) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(owner_id,gift_id) REFERENCES gifts(owner_id,id)
);
CREATE TABLE waiver_reversals (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), waiver_id uuid NOT NULL UNIQUE REFERENCES waivers(id),
 reason varchar(500) NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE idempotency_keys (
 owner_id uuid NOT NULL REFERENCES users(id), action varchar(40) NOT NULL, key uuid NOT NULL,
 request_hash varchar(64) NOT NULL, resource_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,action,key)
);
CREATE INDEX gifts_owner_date ON gifts(owner_id,gift_date DESC,id);
CREATE INDEX gifts_owner_person ON gifts(owner_id,person_id,gift_date);
CREATE INDEX gifts_owner_obligation ON gifts(owner_id,obligation_id);
CREATE INDEX obligations_owner_kind ON obligations(owner_id,kind,currency);
