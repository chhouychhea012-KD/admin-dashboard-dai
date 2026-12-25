package com.chamnongdai;

import java.util.*;
import org.springframework.web.bind.annotation.*;

/** Minimal, owner-scoped choices for forms that use directory records. */
@RestController
@RequestMapping("/api/v1/lookup")
public class LookupController {
  private final Store s;

  public LookupController(Store s) {
    this.s = s;
  }

  private String source(String entity) {
    var permissions = s.identity.permissions();
    boolean ledger = permissions.contains("LEDGER_WRITE") || permissions.contains("LEDGER_REVERSE");
    boolean reports = permissions.contains("REPORT_READ");
    String table, link, fields, directoryPermission;
    switch (entity) {
      case "people" -> {
        table = "people";
        link = "person_id";
        fields = "p.id,p.full_name,p.village";
        directoryPermission = "CONTACT_READ";
      }
      case "ceremonies" -> {
        table = "ceremonies";
        link = "ceremony_id";
        fields = "p.id,p.title";
        directoryPermission = "CEREMONY_READ";
      }
      default -> throw Problem.missing();
    }
    boolean directory = permissions.contains(directoryPermission);
    if (!directory && !ledger && !reports) throw Problem.forbidden();
    String scope =
        directory || ledger
            ? ""
            : " and exists(select 1 from gifts g where g.owner_id=p.owner_id and g."
                + link
                + "=p.id)";
    return "from (select "
        + fields
        + ",p.archived_at from "
        + table
        + " p where p.owner_id=?"
        + scope
        + ") t";
  }

  @GetMapping("/{entity}")
  public Object choices(
      @PathVariable String entity,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "100") int size) {
    String source = source(entity);
    String search =
        entity.equals("people")
            ? "(strpos(lower(t.full_name),lower(?))>0 or strpos(lower(t.village),lower(?))>0)"
            : "strpos(lower(t.title),lower(?))>0";
    var args = new ArrayList<Object>();
    args.add(s.owner());
    args.add(q);
    if (entity.equals("people")) args.add(q);
    return s.page(
        source,
        " where t.archived_at is null and " + search,
        args,
        page,
        size,
        entity.equals("people") ? "full_name,id" : "title,id");
  }

  @GetMapping("/{entity}/{id}")
  public Object choice(@PathVariable String entity, @PathVariable UUID id) {
    return s.one("select t.* " + source(entity) + " where t.id=?", s.owner(), id);
  }
}
