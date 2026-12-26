package com.chamnongdai;

import java.time.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class DirectoryController {
  private final Store s;

  public DirectoryController(Store s) {
    this.s = s;
  }

  public record Person(
      String fullName,
      String alternateName,
      String village,
      String phone,
      String commune,
      String district,
      String province,
      String relationship,
      String note,
      Long version,
      boolean confirmDuplicate) {}

  public record Ceremony(
      String title,
      String type,
      String hostName,
      LocalDate ceremonyDate,
      String location,
      String note,
      Long version) {}

  @GetMapping("/people")
  public Object people(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "false") boolean archived,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return s.page(
        "from people t",
        " where owner_id=? and "
            + (archived ? "archived_at is not null" : "archived_at is null")
            + " and (strpos(lower(full_name),lower(?))>0 or strpos(lower(village),lower(?))>0 or strpos(lower(coalesce(alternate_name,'')),lower(?))>0)",
        List.of(s.owner(), q, q, q),
        page,
        size,
        "full_name,id");
  }

  @GetMapping("/people/{id}")
  public Object person(@PathVariable UUID id) {
    return s.person(id);
  }

  @PostMapping("/people")
  @Transactional
  public Object create(@RequestBody Person p) {
    return savePerson(UUID.randomUUID(), p, false);
  }

  @PatchMapping("/people/{id}")
  @Transactional
  public Object edit(@PathVariable UUID id, @RequestBody Person p) {
    return savePerson(id, p, true);
  }

  private Object savePerson(UUID id, Person p, boolean edit) {
    UUID owner = s.owner();
    String name = Store.text(p.fullName, 120, true), village = Store.text(p.village, 120, true);
    var previous = edit ? s.person(id) : Map.<String, Object>of();
    boolean identityChanged =
        !edit
            || !name.equalsIgnoreCase((String) previous.get("full_name"))
            || !village.equalsIgnoreCase((String) previous.get("village"));
    if (identityChanged) {
      s.lock(
          "person:"
              + owner
              + ":"
              + name.toLowerCase(Locale.ROOT)
              + ":"
              + village.toLowerCase(Locale.ROOT));
      long n =
          s.db.queryForObject(
              "select count(*) from people where owner_id=? and lower(full_name)=lower(?) and lower(village)=lower(?) and archived_at is null and id<>?",
              Long.class,
              owner,
              name,
              village,
              id);
      if (n > 0 && !p.confirmDuplicate) throw Problem.conflict("DUPLICATE_PERSON");
    }
    if (!edit) {
      s.db.update(
          "insert into people(id,owner_id,full_name,village) values(?,?,?,?)",
          id,
          owner,
          name,
          village);
    } else {
      int n =
          s.db.update(
              "update people set full_name=?,village=?,version=version+1 where owner_id=? and id=? and version=?",
              name,
              village,
              owner,
              id,
              p.version);
      if (n != 1) throw Problem.conflict("STALE_VERSION");
    }
    s.db.update(
        "update people set alternate_name=?,phone=?,commune=?,district=?,province=?,relationship=?,note=? where owner_id=? and id=?",
        Store.text(p.alternateName, 120, false),
        Store.text(p.phone, 32, false),
        Store.text(p.commune, 120, false),
        Store.text(p.district, 120, false),
        Store.text(p.province, 120, false),
        Store.text(p.relationship, 60, false),
        Store.text(p.note, 500, false),
        owner,
        id);
    s.audit.own(owner, edit ? "PERSON_UPDATED" : "PERSON_CREATED", "PERSON", id);
    return s.person(id);
  }

  @PostMapping("/people/{id}/{action}")
  @Transactional
  public Object personArchive(
      @PathVariable UUID id, @PathVariable String action, @RequestParam long version) {
    var owner = s.owner();
    s.person(id);
    s.lock("person-archive:" + owner + ":" + id);
    if (action.equals("archive")
        && s.db.queryForObject(
                "select count(*) from obligations o where owner_id=? and person_id=? and not exists(select 1 from gift_reversals r where r.gift_id=o.original_id) and o.expected > coalesce((select sum(g.amount) from gifts g where g.obligation_id=o.id and not exists(select 1 from gift_reversals r where r.gift_id=g.id)),0)+coalesce((select sum(w.amount) from waivers w where w.obligation_id=o.id and not exists(select 1 from waiver_reversals r where r.waiver_id=w.id)),0)",
                Long.class,
                owner,
                id)
            > 0) throw Problem.conflict("OPEN_OBLIGATIONS");
    archive("people", owner, id, action, version);
    s.audit.own(owner, "PERSON_" + action.toUpperCase(Locale.ROOT), "PERSON", id);
    return s.person(id);
  }

  private void archive(String table, UUID owner, UUID id, String action, long version) {
    if (!Set.of("archive", "restore").contains(action)) throw Problem.bad("INVALID_ACTION");
    int n =
        s.db.update(
            "update "
                + table
                + " set archived_at="
                + (action.equals("archive") ? "now()" : "null")
                + ",version=version+1 where owner_id=? and id=? and version=?",
            owner,
            id,
            version);
    if (n != 1) throw Problem.conflict("STALE_VERSION");
  }

  @GetMapping("/ceremonies")
  public Object ceremonies(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "false") boolean archived,
      @RequestParam(required = false) String type,
      @RequestParam(required = false) LocalDate startDate,
      @RequestParam(required = false) LocalDate endDate,
      @RequestParam(defaultValue = "date_desc") String sort,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    if (type != null && !Set.of("MY_WEDDING", "OTHER_WEDDING", "OTHER").contains(type)
        || startDate != null && endDate != null && startDate.isAfter(endDate))
      throw Problem.bad("INVALID_FILTER");
    String order =
        switch (sort) {
          case "date_desc" -> "ceremony_date desc,id";
          case "date_asc" -> "ceremony_date asc,id";
          case "name" -> "title,id";
          default -> throw Problem.bad("INVALID_SORT");
        };
    String where =
        " where owner_id=? and "
            + (archived ? "archived_at is not null" : "archived_at is null")
            + " and (strpos(lower(title),lower(?))>0 or strpos(lower(coalesce(host_name,'')),lower(?))>0 or strpos(lower(coalesce(location,'')),lower(?))>0)";
    var args = new ArrayList<Object>(List.of(s.owner(), q, q, q));
    if (type != null) {
      where += " and type=?";
      args.add(type);
    }
    if (startDate != null) {
      where += " and ceremony_date>=?";
      args.add(startDate);
    }
    if (endDate != null) {
      where += " and ceremony_date<=?";
      args.add(endDate);
    }
    return s.page("from ceremonies t", where, args, page, size, order);
  }

  @GetMapping("/ceremonies/{id}")
  public Object ceremony(@PathVariable UUID id) {
    return s.ceremony(id);
  }

  @PostMapping("/ceremonies")
  @Transactional
  public Object create(@RequestBody Ceremony c) {
    return saveCeremony(UUID.randomUUID(), c, false);
  }

  @PatchMapping("/ceremonies/{id}")
  @Transactional
  public Object edit(@PathVariable UUID id, @RequestBody Ceremony c) {
    return saveCeremony(id, c, true);
  }

  private Object saveCeremony(UUID id, Ceremony c, boolean edit) {
    if (c.ceremonyDate == null
        || c.type == null
        || !Set.of("MY_WEDDING", "OTHER_WEDDING", "OTHER").contains(c.type))
      throw Problem.bad("INVALID_INPUT");
    String title = Store.text(c.title, 120, true),
        host = Store.text(c.hostName, 120, false),
        loc = Store.text(c.location, 200, false),
        note = Store.text(c.note, 500, false);
    UUID owner = s.owner();
    if (edit) {
      s.ceremony(id);
      int n =
          s.db.update(
              "update ceremonies set title=?,type=?,host_name=?,ceremony_date=?,location=?,note=?,version=version+1 where owner_id=? and id=? and version=?",
              title,
              c.type,
              host,
              c.ceremonyDate,
              loc,
              note,
              owner,
              id,
              c.version);
      if (n != 1) throw Problem.conflict("STALE_VERSION");
    } else
      s.db.update(
          "insert into ceremonies(id,owner_id,title,type,host_name,ceremony_date,location,note) values(?,?,?,?,?,?,?,?)",
          id,
          owner,
          title,
          c.type,
          host,
          c.ceremonyDate,
          loc,
          note);
    s.audit.own(owner, edit ? "CEREMONY_UPDATED" : "CEREMONY_CREATED", "CEREMONY", id);
    return s.ceremony(id);
  }

  @PostMapping("/ceremonies/{id}/{action}")
  @Transactional
  public Object archiveCeremony(
      @PathVariable UUID id, @PathVariable String action, @RequestParam long version) {
    UUID owner = s.owner();
    s.lock("ceremony-archive:" + owner + ":" + id);
    s.ceremony(id);
    archive("ceremonies", owner, id, action, version);
    s.audit.own(owner, "CEREMONY_" + action.toUpperCase(Locale.ROOT), "CEREMONY", id);
    return s.ceremony(id);
  }
}
