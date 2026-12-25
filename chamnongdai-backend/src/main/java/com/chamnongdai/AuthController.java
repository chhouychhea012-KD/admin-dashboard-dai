package com.chamnongdai;

import jakarta.servlet.http.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
  private final Accounts accounts;
  private final PasswordEncoder encoder;
  private final SecurityContextRepository contexts;
  private final Identity identity;
  private final Audit audit;
  private final RoleAccess roles;
  private final Duration absoluteTimeout;
  private final String dummyHash;
  private final ConcurrentHashMap<String, Deque<Long>> attempts = new ConcurrentHashMap<>();

  public AuthController(
      Accounts a,
      PasswordEncoder e,
      SecurityContextRepository c,
      Identity i,
      Audit log,
      RoleAccess roles,
      @org.springframework.beans.factory.annotation.Value("${app.session-absolute-timeout}")
          Duration absoluteTimeout) {
    accounts = a;
    encoder = e;
    contexts = c;
    identity = i;
    audit = log;
    this.roles = roles;
    this.absoluteTimeout = absoluteTimeout;
    dummyHash = e.encode(UUID.randomUUID().toString());
  }

  public record Login(String email, String password) {}

  public record Change(String currentPassword, String newPassword) {}

  public record Reauth(String password) {}

  public static Map<String, Object> session(Account a, RoleAccess roles) {
    return Map.of(
        "id",
        a.id,
        "email",
        a.email,
        "name",
        a.displayName,
        "role",
        a.role,
        "locale",
        a.locale,
        "currency",
        a.currency,
        "mustChangePassword",
        a.mustChange,
        "permissions",
        roles.permissions(a.role),
        "avatarRevision",
        a.avatarRevision == null ? "" : a.avatarRevision.toString());
  }

  private Map<String, Object> withExpiry(Account a, HttpServletRequest req) {
    var result = new LinkedHashMap<>(session(a, roles));
    Object issued = req.getSession(false).getAttribute("issuedAt");
    if (issued instanceof Long at)
      result.put("expiresAt", Math.addExact(at, absoluteTimeout.toMillis()));
    return result;
  }

  public static void passwordPolicy(String p) {
    if (p == null || p.length() < 12 || p.getBytes(StandardCharsets.UTF_8).length > 72)
      throw Problem.bad("PASSWORD_POLICY");
  }

  @GetMapping("/csrf")
  public Map<String, String> csrf(CsrfToken token) {
    return Map.of("token", token.getToken());
  }

  private String attempt(String key) {
    if (attempts.size() > 10000) attempts.clear();
    var q = attempts.computeIfAbsent(key, k -> new ConcurrentLinkedDeque<>());
    synchronized (q) {
      long now = System.currentTimeMillis();
      while (!q.isEmpty() && q.peekFirst() < now - 600000) q.removeFirst();
      if (q.size() >= 8) throw new Problem(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED");
      q.addLast(now);
    }
    return key;
  }

  @PostMapping("/login")
  @Transactional
  public Map<String, Object> login(
      @RequestBody Login body, HttpServletRequest req, HttpServletResponse res) {
    String email = body.email() == null ? "" : body.email().trim().toLowerCase(Locale.ROOT);
    String key = attempt("login|" + req.getRemoteAddr() + "|" + email);
    var a = accounts.findByEmail(email).orElse(null);
    boolean valid =
        body.password() != null
            && body.password().getBytes(StandardCharsets.UTF_8).length <= 72
            && encoder.matches(body.password(), a == null ? dummyHash : a.passwordHash);
    if (a == null || !a.active || !valid) {
      audit.failedLogin();
      throw new Problem(HttpStatus.UNAUTHORIZED, "INVALID_LOGIN");
    }
    attempts.remove(key);
    if (req.getSession(false) != null) req.getSession().invalidate();
    var httpSession = req.getSession(true);
    httpSession.setAttribute("credentialVersion", a.credentialVersion);
    httpSession.setAttribute("issuedAt", System.currentTimeMillis());
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(
        UsernamePasswordAuthenticationToken.authenticated(
            a.id.toString(), null, roles.authorities(a.role)));
    SecurityContextHolder.setContext(context);
    contexts.saveContext(context, req, res);
    a.lastLoginAt = Instant.now();
    accounts.save(a);
    audit.own(a.id, "LOGIN", "ACCOUNT", a.id);
    audit.write(null, a.id, "SYSTEM_SECURITY", "LOGIN", "ACCOUNT", a.id);
    return withExpiry(a, req);
  }

  @GetMapping("/me")
  public Map<String, Object> me(HttpServletRequest req) {
    return withExpiry(identity.current(), req);
  }

  @PostMapping("/logout")
  @Transactional
  public void logout(HttpServletRequest req) {
    var a = identity.current();
    audit.own(a.id, "LOGOUT", "ACCOUNT", a.id);
    audit.write(null, a.id, "SYSTEM_SECURITY", "LOGOUT", "ACCOUNT", a.id);
    if (req.getSession(false) != null) req.getSession().invalidate();
    SecurityContextHolder.clearContext();
  }

  @PostMapping("/change-password")
  @Transactional
  public void change(@RequestBody Change body, HttpServletRequest req) {
    var a = identity.current();
    if (body.currentPassword() == null || !encoder.matches(body.currentPassword(), a.passwordHash))
      throw Problem.bad("INVALID_PASSWORD");
    passwordPolicy(body.newPassword());
    a.passwordHash = encoder.encode(body.newPassword());
    a.mustChange = false;
    a.credentialVersion++;
    accounts.save(a);
    audit.own(a.id, "PASSWORD_CHANGED", "ACCOUNT", a.id);
    if (req.getSession(false) != null) req.getSession().invalidate();
    SecurityContextHolder.clearContext();
  }

  @PostMapping("/reauthenticate")
  public void reauth(@RequestBody Reauth body, HttpServletRequest req) {
    String key = attempt("reauth|" + req.getRemoteAddr() + "|" + identity.owner());
    if (body.password() == null
        || body.password().getBytes(StandardCharsets.UTF_8).length > 72
        || !encoder.matches(body.password(), identity.current().passwordHash))
      throw new Problem(HttpStatus.FORBIDDEN, "INVALID_PASSWORD");
    attempts.remove(key);
    req.getSession().setAttribute("reauthAt", System.currentTimeMillis());
  }

  public static void requireReauth(HttpServletRequest req) {
    Object at = req.getSession().getAttribute("reauthAt");
    if (!(at instanceof Long t) || System.currentTimeMillis() - t > 300000)
      throw new Problem(HttpStatus.FORBIDDEN, "REAUTH_REQUIRED");
  }
}
