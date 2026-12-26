package com.chamnongdai;

import java.time.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/calendar")
public class CalendarController {
  private final Store s;

  public CalendarController(Store s) {
    this.s = s;
  }

  public record Notice(
      UUID personId,
      UUID ceremonyId,
      UUID obligationId,
      String direction,
      LocalDate notifiedOn,
      LocalDate weddingDate,
      LocalDate dueDate,
      String amount,
      String currency,
      String status,
      String announcedBy,
      String note,
      Long version) {}

  private boolean allowed(String permission) {
    return s.identity.permissions().contains(permission);
  }

  private String noticeQuery() {
    return """
        select n.*, p.full_name person_name, c.title ceremony_title,
          coalesce(c.ceremony_date,n.wedding_date) effective_wedding_date,
          case when ? then o.remaining else null end linked_remaining,
          case when ? then o.currency else null end linked_currency,
          case when ? then o.state else null end linked_state
        from calendar_notices n
        join people p on p.owner_id=n.owner_id and p.id=n.person_id
        left join ceremonies c on c.owner_id=n.owner_id and c.id=n.ceremony_id
        left join obligation_balances o on o.owner_id=n.owner_id and o.id=n.obligation_id
        """;
  }

  @GetMapping("/notices/{id}")
  public Object notice(@PathVariable UUID id) {
    boolean ledger = allowed("LEDGER_READ");
    return s.one(
        noticeQuery() + " where n.owner_id=? and n.id=?", ledger, ledger, ledger, s.owner(), id);
  }

  @GetMapping("/attention")
  public Object attention() {
    boolean ledger = allowed("LEDGER_READ");
    var rows =
        s.db.queryForList(
            noticeQuery()
                + """
        where n.owner_id=? and n.status='OPEN' and n.due_date <= ?
          and (n.obligation_id is null or o.state in ('OPEN','PARTIAL'))
        order by n.due_date, n.id limit 20
        """,
            ledger,
            ledger,
            ledger,
            s.owner(),
            Store.today().plusDays(30));
    var events = new ArrayList<Map<String, Object>>();
    for (var row : rows) {
      event(events, row, "REPAYMENT", row.get("due_date"), LocalDate.MIN, LocalDate.MAX);
    }
    return events;
  }

  private void event(
      List<Map<String, Object>> events,
      Map<String, Object> row,
      String type,
      Object date,
      LocalDate start,
      LocalDate end) {
    if (date == null) return;
    LocalDate day = LocalDate.parse(date.toString());
    if (day.isBefore(start) || day.isAfter(end)) return;
    var e = new LinkedHashMap<String, Object>(row);
    e.put("event_type", type);
    e.put("event_date", day);
    events.add(e);
  }

  @GetMapping
  public Object calendar(@RequestParam LocalDate startDate, @RequestParam LocalDate endDate) {
    if (endDate.isBefore(startDate)
        || Duration.between(startDate.atStartOfDay(), endDate.atStartOfDay()).toDays() > 92)
      throw Problem.bad("INVALID_FILTER");
    UUID owner = s.owner();
    boolean ledger = allowed("LEDGER_READ");
    var notices =
        s.db.queryForList(
            noticeQuery()
                + """
         where n.owner_id=? and (n.notified_on between ? and ?
           or coalesce(c.ceremony_date,n.wedding_date) between ? and ?
           or n.due_date between ? and ?) limit 1001
        """,
            ledger,
            ledger,
            ledger,
            owner,
            startDate,
            endDate,
            startDate,
            endDate,
            startDate,
            endDate);
    if (notices.size() > 1000) throw Problem.bad("CALENDAR_RANGE_TOO_LARGE");
    var events = new ArrayList<Map<String, Object>>();
    for (var n : notices) {
      event(events, n, "NOTICE", n.get("notified_on"), startDate, endDate);
      event(events, n, "WEDDING", n.get("effective_wedding_date"), startDate, endDate);
      event(events, n, "REPAYMENT", n.get("due_date"), startDate, endDate);
    }
    if (allowed("CEREMONY_READ")) {
      var ceremonies =
          s.db.queryForList(
              """
          select c.id, c.title ceremony_title, c.ceremony_date wedding_date, c.archived_at
          from ceremonies c where c.owner_id=? and c.ceremony_date between ? and ?
            and c.archived_at is null and not exists (
              select 1 from calendar_notices n where n.owner_id=c.owner_id
              and n.ceremony_id=c.id and n.status <> 'CANCELLED')
          limit 1001
          """,
              owner,
              startDate,
              endDate);
      if (ceremonies.size() > 1000) throw Problem.bad("CALENDAR_RANGE_TOO_LARGE");
      for (var c : ceremonies) {
        var row = new LinkedHashMap<String, Object>();
        row.put("ceremony_id", c.get("id"));
        row.put("ceremony_title", c.get("ceremony_title"));
        event(events, row, "CEREMONY", c.get("wedding_date"), startDate, endDate);
      }
    }
    events.sort(Comparator.comparing(e -> e.get("event_date").toString()));
    return events;
  }

  @PostMapping("/notices")
  @Transactional
  public Object create(@RequestBody Notice input) {
    return save(UUID.randomUUID(), input, false);
  }

  @PatchMapping("/notices/{id}")
  @Transactional
  public Object edit(@PathVariable UUID id, @RequestBody Notice input) {
    return save(id, input, true);
  }

  private Object save(UUID id, Notice n, boolean edit) {
    s.identity.require("CALENDAR_READ");
    s.identity.require("CONTACT_READ");
    UUID owner = s.owner();
    Map<String, Object> previous =
        edit
            ? s.one("select * from calendar_notices where owner_id=? and id=?", owner, id)
            : Map.of();
    if (n.personId == null
        || n.notifiedOn == null
        || n.notifiedOn.isAfter(Store.today())
        || n.direction == null
        || !Set.of("THEY_REPAY", "WE_REPAY", "INFORMATION").contains(n.direction)
        || n.status == null
        || !Set.of("OPEN", "COMPLETED", "CANCELLED").contains(n.status))
      throw Problem.bad("INVALID_INPUT");
    s.lock("person-archive:" + owner + ":" + n.personId);
    var person = s.person(n.personId);
    if (!Objects.equals(previous.get("person_id"), n.personId)) s.active(person);
    LocalDate wedding = n.weddingDate;
    if (n.ceremonyId != null) {
      s.identity.require("CEREMONY_READ");
      s.lock("ceremony-archive:" + owner + ":" + n.ceremonyId);
      var ceremony = s.ceremony(n.ceremonyId);
      if (!Objects.equals(previous.get("ceremony_id"), n.ceremonyId)) s.active(ceremony);
      wedding = LocalDate.parse(ceremony.get("ceremony_date").toString());
    }
    if (wedding == null) throw Problem.bad("INVALID_DATE");
    boolean information = n.direction.equals("INFORMATION");
    if (information
            && (n.dueDate != null
                || n.obligationId != null
                || n.amount != null && !n.amount.isBlank())
        || !information && n.dueDate == null) throw Problem.bad("INVALID_INPUT");
    java.math.BigDecimal amount = null;
    String currency = null;
    if (n.obligationId != null) {
      s.identity.require("LEDGER_READ");
      var obligation =
          s.one(
              "select * from obligation_balances where owner_id=? and id=?", owner, n.obligationId);
      String kind = n.direction.equals("THEY_REPAY") ? "RECEIVABLE" : "PAYABLE";
      if (!Objects.equals(obligation.get("person_id"), n.personId)
          || !kind.equals(obligation.get("kind"))) throw Problem.bad("OBLIGATION_MISMATCH");
      if (!Objects.equals(previous.get("obligation_id"), n.obligationId)
          && !Set.of("OPEN", "PARTIAL").contains(obligation.get("state")))
        throw Problem.conflict("OBLIGATION_CLOSED");
      if (n.amount != null && !n.amount.isBlank()) throw Problem.bad("INVALID_INPUT");
    } else if (n.amount != null && !n.amount.isBlank()) {
      amount = Ledger.money(n.amount, n.currency);
      currency = n.currency;
    }
    String note = Store.text(n.note, 500, false);
    String announcedBy = Store.text(n.announcedBy, 120, false);
    if (edit) {
      int changed =
          s.db.update(
              """
          update calendar_notices set person_id=?,ceremony_id=?,obligation_id=?,direction=?,
          notified_on=?,wedding_date=?,due_date=?,planned_amount=?,currency=?,status=?,announced_by=?,note=?,
          version=version+1 where owner_id=? and id=? and version=?
          """,
              n.personId,
              n.ceremonyId,
              n.obligationId,
              n.direction,
              n.notifiedOn,
              wedding,
              n.dueDate,
              amount,
              currency,
              n.status,
              announcedBy,
              note,
              owner,
              id,
              n.version);
      if (changed != 1) throw Problem.conflict("STALE_VERSION");
    } else {
      s.db.update(
          """
          insert into calendar_notices(id,owner_id,person_id,ceremony_id,obligation_id,direction,
          notified_on,wedding_date,due_date,planned_amount,currency,status,announced_by,note)
          values(?,?,?,?,?,?,?,?,?,?,?,?,?,?)
          """,
          id,
          owner,
          n.personId,
          n.ceremonyId,
          n.obligationId,
          n.direction,
          n.notifiedOn,
          wedding,
          n.dueDate,
          amount,
          currency,
          n.status,
          announcedBy,
          note);
    }
    s.audit.own(
        owner, edit ? "CALENDAR_NOTICE_UPDATED" : "CALENDAR_NOTICE_CREATED", "CALENDAR_NOTICE", id);
    return notice(id);
  }
}
