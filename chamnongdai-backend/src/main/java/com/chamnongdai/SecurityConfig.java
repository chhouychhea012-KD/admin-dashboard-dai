package com.chamnongdai;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import org.springframework.context.annotation.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.*;
import org.springframework.security.web.context.*;
import org.springframework.security.web.csrf.*;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
public class SecurityConfig {
  public static final List<String> OWN =
      List.of(
          "PROFILE_READ",
          "PROFILE_UPDATE",
          "LEDGER_READ",
          "LEDGER_WRITE",
          "LEDGER_REVERSE",
          "CONTACT_READ",
          "CONTACT_WRITE",
          "CEREMONY_READ",
          "CEREMONY_WRITE",
          "REPORT_READ",
          "REPORT_EXPORT",
          "OWN_AUDIT_READ");
  public static final List<String> ADMIN =
      List.of(
          "USER_READ",
          "USER_CREATE",
          "USER_UPDATE",
          "USER_DISABLE",
          "USER_RESET_PASSWORD",
          "ROLE_READ",
          "ROLE_ASSIGN",
          "SYSTEM_AUDIT_READ");

  public static List<SimpleGrantedAuthority> authorities(String role) {
    var p = new ArrayList<>(OWN);
    if (role.equals("ADMIN")) p.addAll(ADMIN);
    return p.stream().map(SimpleGrantedAuthority::new).toList();
  }

  @Bean
  PasswordEncoder encoder() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  SecurityContextRepository contexts() {
    return new HttpSessionSecurityContextRepository();
  }

  @Bean
  SecurityFilterChain chain(
      HttpSecurity http,
      Accounts accounts,
      SecurityContextRepository contexts,
      @org.springframework.beans.factory.annotation.Value(
              "${server.servlet.session.cookie.secure:false}")
          boolean secureCookie,
      @org.springframework.beans.factory.annotation.Value("${app.allowed-origins}")
          String allowedOrigins,
      @org.springframework.beans.factory.annotation.Value("${app.session-absolute-timeout}")
          java.time.Duration absoluteTimeout)
      throws Exception {
    var csrf = CookieCsrfTokenRepository.withHttpOnlyFalse();
    csrf.setCookieCustomizer(cookie -> cookie.secure(secureCookie).sameSite("Lax").path("/"));
    var handler = new CsrfTokenRequestAttributeHandler();
    var validate =
        new OncePerRequestFilter() {
          protected void doFilterInternal(
              HttpServletRequest req, HttpServletResponse res, FilterChain chain)
              throws ServletException, IOException {
            res.setHeader("X-Request-ID", UUID.randomUUID().toString());
            String origin = req.getHeader("Origin");
            if (origin != null
                && !Set.of("GET", "HEAD", "OPTIONS").contains(req.getMethod())
                && Arrays.stream(allowedOrigins.split(","))
                    .map(String::trim)
                    .noneMatch(origin::equals)) {
              res.setStatus(403);
              res.setContentType("application/json");
              res.getWriter().write("{\"code\":\"ORIGIN_DENIED\"}");
              return;
            }
            var ctx = org.springframework.security.core.context.SecurityContextHolder.getContext();
            var auth = ctx.getAuthentication();
            if (auth != null && auth.getPrincipal() instanceof String id) {
              var session = req.getSession(false);
              var account = accounts.findById(UUID.fromString(id)).orElse(null);
              if (session == null
                  || !(session.getAttribute("issuedAt") instanceof Long issued)
                  || System.currentTimeMillis() - issued > absoluteTimeout.toMillis()
                  || account == null
                  || !account.active
                  || !Objects.equals(
                      session.getAttribute("credentialVersion"), account.credentialVersion)) {
                if (session != null) session.invalidate();
                ctx.setAuthentication(null);
                res.setStatus(401);
                return;
              }
              String path = req.getRequestURI();
              if (account.mustChange
                  && !Set.of(
                          "/api/v1/auth/me",
                          "/api/v1/auth/change-password",
                          "/api/v1/auth/logout",
                          "/api/v1/auth/csrf")
                      .contains(path)) {
                res.setStatus(403);
                res.setContentType("application/json");
                res.getWriter().write("{\"code\":\"PASSWORD_CHANGE_REQUIRED\"}");
                return;
              }
              ctx.setAuthentication(
                  UsernamePasswordAuthenticationToken.authenticated(
                      id, null, authorities(account.role)));
            }
            chain.doFilter(req, res);
          }
        };
    return http.securityContext(c -> c.securityContextRepository(contexts))
        .csrf(c -> c.csrfTokenRepository(csrf).csrfTokenRequestHandler(handler))
        .authorizeHttpRequests(
            a ->
                a.requestMatchers("/api/v1/auth/csrf", "/api/v1/auth/login")
                    .permitAll()
                    .anyRequest()
                    .authenticated())
        .exceptionHandling(
            e ->
                e.authenticationEntryPoint(
                        (req, res, ex) -> {
                          res.setStatus(401);
                          res.setContentType("application/json");
                          res.getWriter().write("{\"code\":\"UNAUTHENTICATED\"}");
                        })
                    .accessDeniedHandler(
                        (req, res, ex) -> {
                          res.setStatus(403);
                          res.setContentType("application/json");
                          res.getWriter().write("{\"code\":\"FORBIDDEN\"}");
                        }))
        .requestCache(c -> c.disable())
        .formLogin(c -> c.disable())
        .httpBasic(c -> c.disable())
        .logout(c -> c.disable())
        .addFilterAfter(
            validate, org.springframework.security.web.context.SecurityContextHolderFilter.class)
        .build();
  }
}
