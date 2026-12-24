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

  public void admin() {
    if (!current().role.equals("ADMIN")) throw new Problem(HttpStatus.FORBIDDEN, "FORBIDDEN");
  }
}
