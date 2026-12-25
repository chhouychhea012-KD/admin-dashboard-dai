package com.chamnongdai;

import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class Bootstrap implements CommandLineRunner {
  private final Accounts accounts;
  private final PasswordEncoder encoder;

  @Value("${app.bootstrap-email}")
  private String email;

  @Value("${app.bootstrap-secret}")
  private String secret;

  public Bootstrap(Accounts a, PasswordEncoder p) {
    accounts = a;
    encoder = p;
  }

  @Override
  @Transactional
  public void run(String... args) {
    if (email.isBlank() && secret.isBlank()) return;
    if (email.isBlank() || secret.isBlank())
      throw new IllegalStateException("Both bootstrap variables are required");
    if (accounts.count() > 0) return;
    String normalized = email.trim().toLowerCase(Locale.ROOT);
    if (!normalized.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+") || secret.startsWith("replace-with-"))
      throw new IllegalStateException(
          "Replace the bootstrap email and secret with valid deployment values");
    AuthController.passwordPolicy(secret);
    var a = new Account();
    a.email = normalized;
    a.displayName = "Administrator";
    a.role = "ADMIN";
    a.passwordHash = encoder.encode(secret);
    accounts.save(a);
  }
}
