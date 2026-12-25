CREATE TABLE users (
 id uuid PRIMARY KEY, email varchar(254) NOT NULL UNIQUE, display_name varchar(120) NOT NULL,
 password_hash varchar(255) NOT NULL, role varchar(10) NOT NULL CHECK (role IN ('USER','ADMIN')),
 active boolean NOT NULL DEFAULT true, must_change boolean NOT NULL DEFAULT true,
 locale varchar(2) NOT NULL DEFAULT 'km' CHECK(locale IN ('km','en')),
 currency varchar(3) NOT NULL DEFAULT 'USD' CHECK(currency IN ('USD','KHR')),
 credential_version bigint NOT NULL DEFAULT 0, version bigint NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), last_login_at timestamptz
);
CREATE TABLE audit_events (
 id uuid PRIMARY KEY, owner_id uuid REFERENCES users(id), actor_id uuid REFERENCES users(id),
 audience varchar(20) NOT NULL CHECK(audience IN ('OWN_LEDGER','SYSTEM_SECURITY')),
 action varchar(64) NOT NULL, entity_type varchar(40), entity_id uuid,
 result varchar(20) NOT NULL, summary varchar(500), occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_owner_time ON audit_events(owner_id, occurred_at DESC);
CREATE INDEX audit_audience_time ON audit_events(audience, occurred_at DESC);
