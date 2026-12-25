-- Every role can maintain the signed-in account's own profile.
INSERT INTO role_permissions(role_code, permission)
SELECT r.code, p.permission
FROM app_roles r
CROSS JOIN (VALUES ('PROFILE_READ'), ('PROFILE_UPDATE')) AS p(permission)
ON CONFLICT DO NOTHING;
