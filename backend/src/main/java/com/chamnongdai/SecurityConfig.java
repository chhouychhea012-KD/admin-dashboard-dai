package com.chamnongdai;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.*;
import org.springframework.security.web.context.*;
import org.springframework.security.web.csrf.*;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
public class SecurityConfig {
  @Bean
  PasswordEncoder encoder() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  SecurityContextRepository contexts() {
    return new HttpSessionSecurityContextRepository();
  }

  @Bean
  @org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication(
      type =
          org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication.Type.SERVLET)
  SecurityFilterChain chain(
      HttpSecurity http,
      Accounts accounts,
      RoleAccess roles,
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
                  || System.currentTimeMillis() - issued >= absoluteTimeout.toMillis()
                  || account == null
                  || !account.active
                  || !Objects.equals(
                      session.getAttribute("credentialVersion"), account.credentialVersion)) {
                if (session != null) session.invalidate();
                ctx.setAuthentication(null);
                if (Set.of("/api/v1/auth/csrf", "/api/v1/auth/login")
                    .contains(req.getRequestURI())) {
                  chain.doFilter(req, res);
                  return;
                }
                res.setStatus(401);
                res.setContentType("application/json");
                res.setHeader("Cache-Control", "no-store");
                res.getWriter().write("{\"code\":\"SESSION_EXPIRED\"}");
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
                      id, null, roles.authorities(account.role)));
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
                    .requestMatchers("/api/v1/auth/**")
                    .authenticated()
                    .requestMatchers(HttpMethod.GET, "/api/v1/profile")
                    .hasAuthority("PROFILE_READ")
                    .requestMatchers(HttpMethod.GET, "/api/v1/record-review")
                    .hasAuthority("LEDGER_READ")
                    .requestMatchers(
                        HttpMethod.GET,
                        "/api/v1/calendar",
                        "/api/v1/calendar/attention",
                        "/api/v1/calendar/notices/*")
                    .hasAuthority("CALENDAR_READ")
                    .requestMatchers(HttpMethod.POST, "/api/v1/calendar/notices")
                    .hasAuthority("CALENDAR_WRITE")
                    .requestMatchers(HttpMethod.PATCH, "/api/v1/calendar/notices/*")
                    .hasAuthority("CALENDAR_WRITE")
                    .requestMatchers(HttpMethod.PATCH, "/api/v1/profile")
                    .hasAuthority("PROFILE_UPDATE")
                    .requestMatchers(HttpMethod.GET, "/api/v1/profile/avatar")
                    .hasAuthority("PROFILE_READ")
                    .requestMatchers(HttpMethod.PUT, "/api/v1/profile/avatar")
                    .hasAuthority("PROFILE_UPDATE")
                    .requestMatchers(HttpMethod.DELETE, "/api/v1/profile/avatar")
                    .hasAuthority("PROFILE_UPDATE")
                    .requestMatchers(HttpMethod.GET, "/api/v1/users", "/api/v1/users/*")
                    .hasAuthority("USER_READ")
                    .requestMatchers(HttpMethod.POST, "/api/v1/users")
                    .hasAuthority("USER_CREATE")
                    .requestMatchers(HttpMethod.PATCH, "/api/v1/users/*")
                    .hasAuthority("USER_UPDATE")
                    .requestMatchers(HttpMethod.DELETE, "/api/v1/users/*")
                    .hasAuthority("USER_DISABLE")
                    .requestMatchers(HttpMethod.POST, "/api/v1/users/*/restore")
                    .hasAuthority("USER_DISABLE")
                    .requestMatchers(HttpMethod.POST, "/api/v1/users/*/reset-password")
                    .hasAuthority("USER_RESET_PASSWORD")
                    .requestMatchers(HttpMethod.GET, "/api/v1/role-options")
                    .hasAnyAuthority("USER_READ", "USER_CREATE", "USER_UPDATE", "ROLE_ASSIGN")
                    .requestMatchers(HttpMethod.GET, "/api/v1/user-role-filters")
                    .hasAuthority("USER_READ")
                    .requestMatchers(HttpMethod.GET, "/api/v1/roles", "/api/v1/roles/*")
                    .hasAnyAuthority("ROLE_READ", "ROLE_MANAGE")
                    .requestMatchers("/api/v1/roles", "/api/v1/roles/*")
                    .hasAuthority("ROLE_MANAGE")
                    .requestMatchers(HttpMethod.GET, "/api/v1/audit", "/api/v1/audit/*")
                    .hasAuthority("SYSTEM_AUDIT_READ")
                    .requestMatchers(HttpMethod.GET, "/api/v1/my-activity", "/api/v1/my-activity/*")
                    .hasAuthority("OWN_AUDIT_READ")
                    .requestMatchers(HttpMethod.GET, "/api/v1/reports/export")
                    .hasAuthority("REPORT_EXPORT")
                    .requestMatchers(HttpMethod.GET, "/api/v1/reports/preview")
                    .hasAuthority("REPORT_READ")
                    .requestMatchers(HttpMethod.GET, "/api/v1/lookup/**")
                    .hasAnyAuthority(
                        "CONTACT_READ",
                        "CEREMONY_READ",
                        "LEDGER_WRITE",
                        "LEDGER_REVERSE",
                        "REPORT_READ")
                    .requestMatchers(
                        HttpMethod.GET,
                        "/api/v1/dashboard/**",
                        "/api/v1/gifts/**",
                        "/api/v1/gifts",
                        "/api/v1/obligations/**",
                        "/api/v1/obligations")
                    .hasAuthority("LEDGER_READ")
                    .requestMatchers(
                        HttpMethod.POST,
                        "/api/v1/gifts/*/reverse",
                        "/api/v1/gifts/*/correct",
                        "/api/v1/gifts/*/correct-return",
                        "/api/v1/obligations/*/waive",
                        "/api/v1/waivers/*/reverse")
                    .hasAuthority("LEDGER_REVERSE")
                    .requestMatchers(
                        HttpMethod.POST, "/api/v1/gifts", "/api/v1/obligations/*/returns")
                    .hasAuthority("LEDGER_WRITE")
                    .requestMatchers(HttpMethod.PATCH, "/api/v1/gifts/*/note")
                    .hasAuthority("LEDGER_WRITE")
                    .requestMatchers(
                        HttpMethod.GET,
                        "/api/v1/people/*/statement",
                        "/api/v1/ceremonies/*/statement")
                    .hasAuthority("LEDGER_READ")
                    .requestMatchers(HttpMethod.GET, "/api/v1/people", "/api/v1/people/*")
                    .hasAuthority("CONTACT_READ")
                    .requestMatchers("/api/v1/people", "/api/v1/people/**")
                    .hasAuthority("CONTACT_WRITE")
                    .requestMatchers(HttpMethod.GET, "/api/v1/ceremonies", "/api/v1/ceremonies/*")
                    .hasAuthority("CEREMONY_READ")
                    .requestMatchers("/api/v1/ceremonies", "/api/v1/ceremonies/**")
                    .hasAuthority("CEREMONY_WRITE")
                    .anyRequest()
                    .denyAll())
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
