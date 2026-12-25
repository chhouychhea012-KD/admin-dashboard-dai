package com.chamnongdai;

import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
public class Identity {
  private final Accounts accounts;

  public Identity(Accounts accounts) {
    this.accounts = accounts;
  }

  public Account current() {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth == null || !(auth.getPrincipal() instanceof String id))
      throw new Problem(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED");
    var a =
        accounts
            .findById(UUID.fromString(id))
            .orElseThrow(() -> new Problem(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
    if (!a.active) throw new Problem(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED");
    return a;
  }

  public UUID owner() {
    return current().id;
  }

  public void require(String permission) {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth == null
        || auth.getAuthorities().stream().noneMatch(a -> a.getAuthority().equals(permission)))
      throw new Problem(HttpStatus.FORBIDDEN, "FORBIDDEN");
  }

  public java.util.Set<String> permissions() {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth == null) return java.util.Set.of();
    return auth.getAuthorities().stream()
        .map(a -> a.getAuthority())
        .collect(java.util.stream.Collectors.toSet());
  }
}
