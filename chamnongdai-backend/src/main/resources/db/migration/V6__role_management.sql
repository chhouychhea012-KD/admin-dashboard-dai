CREATE TABLE app_roles (
  code varchar(40) PRIMARY KEY,
  name varchar(120) NOT NULL,
  description varchar(500) NOT NULL DEFAULT '',
  system_role boolean NOT NULL DEFAULT false,
  version bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE role_permissions (
  role_code varchar(40) NOT NULL REFERENCES app_roles(code) ON DELETE CASCADE,
  permission varchar(64) NOT NULL,
  PRIMARY KEY (role_code, permission)
);
INSERT INTO app_roles(code,name,description,system_role) VALUES
 ('USER','User','Standard access to personal contribution records.',true),
 ('ADMIN','Administrator','Full system administration access.',true);
INSERT INTO role_permissions(role_code,permission)
 SELECT r.code,p.permission FROM app_roles r CROSS JOIN
 (VALUES ('PROFILE_READ'),('PROFILE_UPDATE'),('LEDGER_READ'),('LEDGER_WRITE'),
 ('LEDGER_REVERSE'),('CONTACT_READ'),('CONTACT_WRITE'),('CEREMONY_READ'),
 ('CEREMONY_WRITE'),('REPORT_READ'),('REPORT_EXPORT'),('OWN_AUDIT_READ')) AS p(permission);
INSERT INTO role_permissions(role_code,permission) VALUES
 ('ADMIN','USER_READ'),('ADMIN','USER_CREATE'),('ADMIN','USER_UPDATE'),
 ('ADMIN','USER_DISABLE'),('ADMIN','USER_RESET_PASSWORD'),('ADMIN','ROLE_READ'),
 ('ADMIN','ROLE_ASSIGN'),('ADMIN','ROLE_MANAGE'),('ADMIN','SYSTEM_AUDIT_READ');
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ALTER COLUMN role TYPE varchar(40);
ALTER TABLE users ADD CONSTRAINT users_role_fk FOREIGN KEY (role) REFERENCES app_roles(code);
ALTER TABLE users ADD COLUMN deleted_at timestamptz;
CREATE INDEX users_role_idx ON users(role);
