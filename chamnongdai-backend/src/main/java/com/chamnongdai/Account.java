package com.chamnongdai;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
public class Account {
  @Id public UUID id = UUID.randomUUID();

  @Column(nullable = false, unique = true, length = 254)
  public String email;

  @Column(name = "display_name", nullable = false, length = 120)
  public String displayName;

  @Column(name = "password_hash", nullable = false)
  public String passwordHash;

  @Column(nullable = false, length = 40)
  public String role;

  public boolean active = true;

  @Column(name = "must_change")
  public boolean mustChange = true;

  public String locale = "km";
  public String currency = "USD";

  @Column(name = "avatar_revision")
  public UUID avatarRevision;

  @Column(name = "credential_version")
  public long credentialVersion;

  @Version public long version;

  @Column(name = "created_at")
  public Instant createdAt = Instant.now();

  @Column(name = "last_login_at")
  public Instant lastLoginAt;

  @Column(name = "deleted_at")
  public Instant deletedAt;

  public Account() {}
}
