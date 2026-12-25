package com.chamnongdai;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Service;

@Service
public class RoleAccess {
  public static final Set<String> BASELINE = Set.of("PROFILE_READ", "PROFILE_UPDATE");
  public static final Map<String, List<String>> CATALOG =
      Map.of(
          "Account", List.of("PROFILE_READ", "PROFILE_UPDATE", "OWN_AUDIT_READ"),
          "Contributions", List.of("LEDGER_READ", "LEDGER_WRITE", "LEDGER_REVERSE"),
          "Directory", List.of("CONTACT_READ", "CONTACT_WRITE", "CEREMONY_READ", "CEREMONY_WRITE"),
          "Calendar", List.of("CALENDAR_READ", "CALENDAR_WRITE"),
          "Reports", List.of("REPORT_READ", "REPORT_EXPORT"),
          "Users",
              List.of(
                  "USER_READ", "USER_CREATE", "USER_UPDATE", "USER_DISABLE", "USER_RESET_PASSWORD"),
          "Roles", List.of("ROLE_READ", "ROLE_ASSIGN", "ROLE_MANAGE"),
          "Audit", List.of("SYSTEM_AUDIT_READ"));
  private final JdbcTemplate db;

  public RoleAccess(JdbcTemplate db) {
    this.db = db;
  }

  public boolean exists(String code) {
    return code != null
        && Boolean.TRUE.equals(
            db.queryForObject(
                "select exists(select 1 from app_roles where code=?)", Boolean.class, code));
  }

  public List<String> permissions(String code) {
    return db.queryForList(
        "select permission from role_permissions where role_code=? order by permission",
        String.class,
        code);
  }

  public List<SimpleGrantedAuthority> authorities(String code) {
    return permissions(code).stream().map(SimpleGrantedAuthority::new).toList();
  }

  public void grantable(String code, Set<String> actorPermissions, String actorRole) {
    if (!exists(code)) throw Problem.bad("INVALID_ROLE");
    if (code.equals("ADMIN") && !actorRole.equals("ADMIN")
        || !actorPermissions.containsAll(permissions(code))) throw Problem.forbidden();
  }

  public void validatePermissions(Collection<String> permissions, Set<String> actorPermissions) {
    if (permissions == null || permissions.isEmpty() || permissions.size() > 100)
      throw Problem.bad("INVALID_PERMISSIONS");
    var known = new HashSet<String>();
    CATALOG.values().forEach(known::addAll);
    if (!known.containsAll(permissions)) throw Problem.bad("INVALID_PERMISSIONS");
    if (!actorPermissions.containsAll(permissions)) throw Problem.forbidden();
  }

  public Map<String, Object> detail(String code) {
    var rows =
        db.queryForList(
            "select code as role,name,description,system_role as system,version from app_roles where code=?",
            code);
    if (rows.isEmpty()) throw Problem.missing();
    var result = new LinkedHashMap<String, Object>(rows.getFirst());
    result.put("permissions", permissions(code));
    result.put(
        "count",
        db.queryForObject(
            "select count(*) from users where role=? and active=true and deleted_at is null",
            Long.class,
            code));
    result.put(
        "assignedCount",
        db.queryForObject("select count(*) from users where role=?", Long.class, code));
    return result;
  }

  public List<Map<String, Object>> list() {
    return db
        .queryForList(
            "select code from app_roles order by system_role desc, name, code", String.class)
        .stream()
        .map(this::detail)
        .toList();
  }
}
