package com.chamnongdai;

import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class RoleController {
  private final Store s;
  private final RoleAccess roles;

  public RoleController(Store s, RoleAccess roles) {
    this.s = s;
    this.roles = roles;
  }

  public record RoleInput(
      String role,
      String name,
      String description,
      List<String> permissions,
      Long version,
      String reason) {}

  @GetMapping("/roles")
  public Object list() {
    return roles.list();
  }

  @GetMapping("/roles/permissions")
  public Object catalog() {
    return RoleAccess.CATALOG;
  }

  @GetMapping("/role-options")
  public Object options() {
    var actor = s.identity.current();
    var permissions = s.identity.permissions();
    return roles.list().stream()
        .filter(
            r -> {
              try {
                roles.grantable((String) r.get("role"), permissions, actor.role);
                return true;
              } catch (Problem e) {
                return false;
              }
            })
        .toList();
  }

  @GetMapping("/user-role-filters")
  public Object filters() {
    return s.db.queryForList("select code as role,name from app_roles order by name,code");
  }

  @GetMapping("/roles/{code}")
  public Object detail(@PathVariable String code) {
    return roles.detail(code);
  }

  private String code(String raw) {
    if (raw == null || !raw.matches("[A-Z][A-Z0-9_]{1,39}")) throw Problem.bad("INVALID_ROLE");
    return raw;
  }

  private void manageable(String code) {
    var r = roles.detail(code);
    if (Boolean.TRUE.equals(r.get("system"))) throw Problem.conflict("SYSTEM_ROLE_LOCKED");
    if (!s.identity.permissions().containsAll(roles.permissions(code))) throw Problem.forbidden();
  }

  private void setPermissions(String code, List<String> permissions) {
    s.db.update("delete from role_permissions where role_code=?", code);
    var effective = new TreeSet<>(permissions);
    effective.addAll(RoleAccess.BASELINE);
    for (String permission : effective)
      s.db.update(
          "insert into role_permissions(role_code,permission) values(?,?)", code, permission);
  }

  @PostMapping("/roles")
  @Transactional
  public Object create(@RequestBody RoleInput p, HttpServletRequest req) {
    s.lock("admin-account-changes");
    AuthController.requireReauth(req);
    String code = code(p.role);
    String name = Store.text(p.name, 120, true);
    String description = Store.text(p.description, 500, false);
    String reason = Store.text(p.reason, 500, true);
    roles.validatePermissions(p.permissions, s.identity.permissions());
    if (roles.exists(code)) throw Problem.conflict("ROLE_EXISTS");
    s.db.update(
        "insert into app_roles(code,name,description) values(?,?,?)",
        code,
        name,
        description == null ? "" : description);
    setPermissions(code, p.permissions);
    s.audit.security(s.owner(), "ROLE_CREATED", "ROLE", null, code + " · " + reason);
    return roles.detail(code);
  }

  @PatchMapping("/roles/{code}")
  @Transactional
  public Object edit(@PathVariable String code, @RequestBody RoleInput p, HttpServletRequest req) {
    s.lock("admin-account-changes");
    AuthController.requireReauth(req);
    manageable(code);
    String reason = Store.text(p.reason, 500, true);
    roles.validatePermissions(p.permissions, s.identity.permissions());
    int changed =
        s.db.update(
            "update app_roles set name=?,description=?,version=version+1 where code=? and version=?",
            Store.text(p.name, 120, true),
            Objects.toString(Store.text(p.description, 500, false), ""),
            code,
            p.version);
    if (changed != 1) throw Problem.conflict("STALE_VERSION");
    setPermissions(code, p.permissions);
    s.db.update(
        "update users set credential_version=credential_version+1,version=version+1 where role=?",
        code);
    s.audit.security(s.owner(), "ROLE_UPDATED", "ROLE", null, code + " · " + reason);
    return roles.detail(code);
  }

  public record DeleteRole(Long version, String reason) {}

  @DeleteMapping("/roles/{code}")
  @Transactional
  public void delete(@PathVariable String code, @RequestBody DeleteRole p, HttpServletRequest req) {
    s.lock("admin-account-changes");
    AuthController.requireReauth(req);
    manageable(code);
    String reason = Store.text(p.reason, 500, true);
    if (s.db.queryForObject("select count(*) from users where role=?", Long.class, code) > 0)
      throw Problem.conflict("ROLE_IN_USE");
    if (s.db.update("delete from app_roles where code=? and version=?", code, p.version) != 1)
      throw Problem.conflict("STALE_VERSION");
    s.audit.security(s.owner(), "ROLE_DELETED", "ROLE", null, code + " · " + reason);
  }
}
