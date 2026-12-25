package com.chamnongdai;

import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class Store {
  public final JdbcTemplate db;
  public final Identity identity;
  public final Audit audit;

  public Store(JdbcTemplate db, Identity identity, Audit audit) {
    this.db = db;
    this.identity = identity;
    this.audit = audit;
  }

  public UUID owner() {
    return identity.owner();
  }

  public static LocalDate today() {
    return LocalDate.now(ZoneId.of("Asia/Phnom_Penh"));
  }

  public static String text(String s, int max, boolean required) {
    if (s == null || s.isBlank()) {
      if (required) throw Problem.bad("REQUIRED");
      return null;
    }
    s = java.text.Normalizer.normalize(s.trim(), java.text.Normalizer.Form.NFC);
    if (s.length() > max) throw Problem.bad("TEXT_TOO_LONG");
    return s;
  }

  public Map<String, Object> one(String sql, Object... args) {
    var rows = db.queryForList(sql, args);
    if (rows.isEmpty()) throw Problem.missing();
    return rows.getFirst();
  }

  public Map<String, Object> person(UUID id) {
    return one("select * from people where owner_id=? and id=?", owner(), id);
  }

  public Map<String, Object> ceremony(UUID id) {
    return one("select * from ceremonies where owner_id=? and id=?", owner(), id);
  }

  public void active(Map<String, Object> row) {
    if (row.get("archived_at") != null) throw Problem.conflict("ARCHIVED");
  }

  public void lock(String key) {
    db.query("select pg_advisory_xact_lock(hashtextextended(?,0))", rs -> {}, key);
  }

  public Map<String, Object> page(
      String from, String where, List<Object> args, int page, int size, String order) {
    if (page < 0 || size < 1 || size > 100 || page > 100000) throw Problem.bad("INVALID_PAGE");
    long count = db.queryForObject("select count(*) " + from + where, Long.class, args.toArray());
    var a = new ArrayList<>(args);
    a.add(size);
    a.add((long) page * size);
    var rows =
        db.queryForList(
            "select t.* " + from + where + " order by " + order + " limit ? offset ?", a.toArray());
    return Map.of(
        "items",
        rows,
        "page",
        page,
        "size",
        size,
        "totalElements",
        count,
        "totalPages",
        (count + size - 1) / size);
  }
}
