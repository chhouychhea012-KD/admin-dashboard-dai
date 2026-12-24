package com.chamnongdai;

import jakarta.servlet.http.HttpServletRequest;
import java.security.SecureRandom;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class AccountController {
  private final Store s;
  private final Accounts accounts;
  private final PasswordEncoder encoder;

  public AccountController(Store s, Accounts a, PasswordEncoder e) {
    this.s = s;
    accounts = a;
    encoder = e;
  }

  public record Profile(String name, String locale, String currency, long version) {}

  public record UserInput(
      String name,
      String email,
      String role,
      Boolean active,
      String reason,
      Long version,
      String locale) {}

  private Map<String, Object> safe(Account a) {
    var m = new LinkedHashMap<>(AuthController.session(a));
    m.put("version", a.version);
    m.put("active", a.active);
    m.put("createdAt", a.createdAt);
    m.put("lastLoginAt", a.lastLoginAt);
    return m;
  }

  @GetMapping("/profile")
  public Object profile() {
    return safe(s.identity.current());
  }

  @PatchMapping("/profile")
  @Transactional
  public Object profile(@RequestBody Profile p) {
    var a = s.identity.current();
    if (a.version != p.version) throw Problem.conflict("STALE_VERSION");
    a.displayName = Store.text(p.name, 120, true);
    if (p.locale == null
        || !Set.of("km", "en").contains(p.locale)
        || p.currency == null
        || !Set.of("USD", "KHR").contains(p.currency)) throw Problem.bad("INVALID_INPUT");
    a.locale = p.locale;
    a.currency = p.currency;
    accounts.save(a);
    s.audit.own(a.id, "PROFILE_UPDATED", "ACCOUNT", a.id);
    return safe(a);
  }

  @GetMapping("/users")
  public Object users(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(required = false) String role,
      @RequestParam(required = false) Boolean active,
      @RequestParam(defaultValue = "name") String sort,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    s.identity.admin();
    if (page < 0 || size < 1 || size > 100 || page > 100000) throw Problem.bad("INVALID_PAGE");
    String order =
        switch (sort) {
          case "name" -> "display_name,email,id";
          case "email" -> "email,id";
          case "role" -> "role,email,id";
          case "created" -> "created_at desc,id";
          default -> throw Problem.bad("INVALID_SORT");
        };
    String where = " where (strpos(lower(display_name),lower(?))>0 or strpos(email,lower(?))>0)";
    var args = new ArrayList<Object>(List.of(q, q));
    if (role != null) {
      where += " and role=?";
      args.add(role(role));
    }
    if (active != null) {
      where += " and active=?";
      args.add(active);
    }
    long total =
        s.db.queryForObject("select count(*) from users" + where, Long.class, args.toArray());
    args.add(size);
    args.add((long) page * size);
    var ids =
        s.db.queryForList(
            "select id from users" + where + " order by " + order + " limit ? offset ?",
            UUID.class,
            args.toArray());
    return Map.of(
        "items",
        ids.stream().map(id -> safe(accounts.findById(id).orElseThrow())).toList(),
        "page",
        page,
        "size",
        size,
        "totalElements",
        total,
        "totalPages",
        (total + size - 1) / size);
  }

  @GetMapping("/users/{id}")
  public Object user(@PathVariable UUID id) {
    s.identity.admin();
    return safe(accounts.findById(id).orElseThrow(Problem::missing));
  }

  private String email(String raw) {
    String e = Store.text(raw, 254, true).toLowerCase(Locale.ROOT);
    if (!e.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) throw Problem.bad("INVALID_EMAIL");
    return e;
  }

  private String role(String r) {
    if (r == null || !Set.of("USER", "ADMIN").contains(r)) throw Problem.bad("INVALID_ROLE");
    return r;
  }

  private String secret() {
    byte[] bytes = new byte[24];
    new SecureRandom().nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  @PostMapping("/users")
  @Transactional
  public Object create(@RequestBody UserInput p, HttpServletRequest req) {
    if ("ADMIN".equals(p.role)) AuthController.requireReauth(req);
    UUID actor = s.identity.current().id;
    s.identity.admin();
    String email = email(p.email);
    s.lock("account-email:" + email);
    if (accounts.findByEmail(email).isPresent()) throw Problem.conflict("EMAIL_EXISTS");
    var a = new Account();
    a.email = email;
    a.displayName = Store.text(p.name, 120, true);
    a.role = role(p.role);
    if (p.locale != null && !Set.of("km", "en").contains(p.locale))
      throw Problem.bad("INVALID_INPUT");
    if (p.locale != null) a.locale = p.locale;
    String temp = secret();
    a.passwordHash = encoder.encode(temp);
    accounts.save(a);
    s.audit.write(null, actor, "SYSTEM_SECURITY", "ACCOUNT_CREATED", "ACCOUNT", a.id);
    return Map.of("account", safe(a), "temporaryPassword", temp);
  }

  @PatchMapping("/users/{id}")
  @Transactional
  public Object edit(@PathVariable UUID id, @RequestBody UserInput p, HttpServletRequest req) {
    s.lock("admin-account-changes");
    s.identity.admin();
    AuthController.requireReauth(req);
    var a = accounts.findById(id).orElseThrow(Problem::missing);
    if (p.version == null || a.version != p.version) throw Problem.conflict("STALE_VERSION");
    String role = role(p.role), email = email(p.email);
    boolean active = p.active == null ? a.active : p.active;
    UUID actor = s.owner();
    if (id.equals(actor) && (!active || !role.equals("ADMIN")))
      throw Problem.conflict("SELF_CHANGE_BLOCKED");
    if (a.active
        && a.role.equals("ADMIN")
        && (!active || !role.equals("ADMIN"))
        && accounts.countByRoleAndActiveTrue("ADMIN") <= 1) throw Problem.conflict("LAST_ADMIN");
    if (accounts.findByEmail(email).filter(x -> !x.id.equals(id)).isPresent())
      throw Problem.conflict("EMAIL_EXISTS");
    boolean revoke = !a.email.equals(email) || !a.role.equals(role) || a.active != active;
    if (revoke) Store.text(p.reason, 500, true);
    a.email = email;
    a.displayName = Store.text(p.name, 120, true);
    a.role = role;
    a.active = active;
    if (revoke) a.credentialVersion++;
    accounts.save(a);
    s.audit.write(null, actor, "SYSTEM_SECURITY", "ACCOUNT_UPDATED", "ACCOUNT", id);
    return safe(a);
  }

  public record Reset(String reason) {}

  @PostMapping("/users/{id}/reset-password")
  @Transactional
  public Object reset(@PathVariable UUID id, @RequestBody Reset p, HttpServletRequest req) {
    s.identity.admin();
    AuthController.requireReauth(req);
    Store.text(p.reason, 500, true);
    var a = accounts.findById(id).orElseThrow(Problem::missing);
    String temp = secret();
    a.passwordHash = encoder.encode(temp);
    a.mustChange = true;
    a.credentialVersion++;
    accounts.save(a);
    s.audit.write(null, s.owner(), "SYSTEM_SECURITY", "PASSWORD_RESET", "ACCOUNT", id);
    return Map.of("temporaryPassword", temp);
  }

  @GetMapping("/roles")
  public Object roles() {
    s.identity.admin();
    return List.of(
        Map.of(
            "role",
            "USER",
            "permissions",
            SecurityConfig.OWN,
            "count",
            accounts.countByRoleAndActiveTrue("USER")),
        Map.of(
            "role",
            "ADMIN",
            "permissions",
            SecurityConfig.authorities("ADMIN").stream().map(x -> x.getAuthority()).toList(),
            "count",
            accounts.countByRoleAndActiveTrue("ADMIN")));
  }

  @GetMapping("/my-activity")
  public Object own(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(required = false) String type,
      @RequestParam(required = false) String result,
      @RequestParam(required = false) java.time.LocalDate startDate,
      @RequestParam(required = false) java.time.LocalDate endDate,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return activity(false, q, type, result, startDate, endDate, page, size);
  }

  @GetMapping("/audit")
  public Object audit(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(required = false) String type,
      @RequestParam(required = false) String result,
      @RequestParam(required = false) java.time.LocalDate startDate,
      @RequestParam(required = false) java.time.LocalDate endDate,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    s.identity.admin();
    return activity(true, q, type, result, startDate, endDate, page, size);
  }

  private Object activity(
      boolean system,
      String q,
      String type,
      String result,
      java.time.LocalDate start,
      java.time.LocalDate end,
      int page,
      int size) {
    if (result != null && !Set.of("SUCCESS", "DENIED", "FAILURE").contains(result)
        || start != null && end != null && start.isAfter(end)) throw Problem.bad("INVALID_FILTER");
    String where =
        system
            ? " where audience='SYSTEM_SECURITY'"
            : " where audience='OWN_LEDGER' and owner_id=?";
    var args = new ArrayList<Object>();
    if (!system) args.add(s.owner());
    where += " and (strpos(lower(action),lower(?))>0 or strpos(lower(entity_type),lower(?))>0)";
    args.add(q);
    args.add(q);
    if (type != null) {
      where += " and entity_type=?";
      args.add(type);
    }
    if (result != null) {
      where += " and result=?";
      args.add(result);
    }
    if (start != null) {
      where += " and (occurred_at at time zone 'Asia/Phnom_Penh')::date>=?";
      args.add(start);
    }
    if (end != null) {
      where += " and (occurred_at at time zone 'Asia/Phnom_Penh')::date<=?";
      args.add(end);
    }
    return s.page("from audit_events t", where, args, page, size, "occurred_at desc,id");
  }
}
