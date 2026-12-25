package com.chamnongdai;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class Audit {
  private final JdbcTemplate db;

  public Audit(JdbcTemplate db) {
    this.db = db;
  }

  public void write(UUID owner, UUID actor, String audience, String action, String type, UUID id) {
    db.update(
        "insert into audit_events(id,owner_id,actor_id,audience,action,entity_type,entity_id,result) values(?,?,?,?,?,?,?,'SUCCESS')",
        UUID.randomUUID(),
        owner,
        actor,
        audience,
        action,
        type,
        id);
  }

  @org.springframework.transaction.annotation.Transactional(
      propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
  public void failedLogin() {
    db.update(
        "insert into audit_events(id,audience,action,entity_type,result) values(?,'SYSTEM_SECURITY','LOGIN_FAILED','ACCOUNT','DENIED')",
        UUID.randomUUID());
  }

  public void own(UUID owner, String action, String type, UUID id) {
    write(owner, owner, "OWN_LEDGER", action, type, id);
  }

  public void security(UUID actor, String action, String type, UUID id, String summary) {
    if (summary != null && summary.length() > 500)
      summary = summary.substring(0, Character.isHighSurrogate(summary.charAt(499)) ? 499 : 500);
    db.update(
        "insert into audit_events(id,actor_id,audience,action,entity_type,entity_id,result,summary) values(?,?,'SYSTEM_SECURITY',?,?,?,'SUCCESS',?)",
        UUID.randomUUID(),
        actor,
        action,
        type,
        id,
        summary);
  }
}
