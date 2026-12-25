package com.chamnongdai;

import java.io.IOException;
import java.time.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class ReportController {
  private final Reporting reporting;
  private final Store s;

  public ReportController(Reporting r, Store s) {
    reporting = r;
    this.s = s;
  }

  @GetMapping("/reports/preview")
  public Object preview(
      @RequestParam String type,
      @RequestParam(required = false) LocalDate startDate,
      @RequestParam(required = false) LocalDate endDate,
      @RequestParam(required = false) String currency,
      @RequestParam(required = false) UUID personId,
      @RequestParam(required = false) UUID ceremonyId,
      @RequestParam(required = false) String status,
      @RequestParam(required = false) String direction,
      @RequestParam(required = false) String purpose,
      @RequestParam(defaultValue = "false") boolean includeReversed) {
    return reporting.report(
        new Reporting.Filter(
            type,
            startDate,
            endDate,
            currency,
            personId,
            ceremonyId,
            status,
            direction,
            purpose,
            includeReversed));
  }

  @GetMapping("/reports/export")
  @Transactional(isolation = Isolation.REPEATABLE_READ)
  public ResponseEntity<byte[]> export(
      @RequestParam String type,
      @RequestParam String format,
      @RequestParam(required = false) LocalDate startDate,
      @RequestParam(required = false) LocalDate endDate,
      @RequestParam(required = false) String currency,
      @RequestParam(required = false) UUID personId,
      @RequestParam(required = false) UUID ceremonyId,
      @RequestParam(required = false) String status,
      @RequestParam(required = false) String direction,
      @RequestParam(required = false) String purpose,
      @RequestParam(defaultValue = "false") boolean includeReversed,
      @RequestParam(required = false) String revision)
      throws IOException {
    s.identity.require("REPORT_READ");
    var report =
        reporting.report(
            new Reporting.Filter(
                type,
                startDate,
                endDate,
                currency,
                personId,
                ceremonyId,
                status,
                direction,
                purpose,
                includeReversed));
    if (revision != null && !revision.equals(report.get("revision")))
      throw Problem.conflict("REPORT_CHANGED");
    byte[] data = reporting.export(report, format);
    s.audit.own(s.owner(), "REPORT_EXPORTED", "REPORT", null);
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            "attachment; filename=\""
                + type
                + "-"
                + Store.today()
                + "-"
                + (currency == null ? "ALL" : currency)
                + "."
                + format
                + "\"")
        .contentType(MediaType.APPLICATION_OCTET_STREAM)
        .body(data);
  }

  @GetMapping("/dashboard/summary")
  public Object summary(
      @RequestParam(required = false) LocalDate startDate,
      @RequestParam(required = false) LocalDate endDate) {
    if (startDate != null && endDate != null && startDate.isAfter(endDate))
      throw Problem.bad("INVALID_FILTER");
    String where =
        " where g.owner_id=? and not exists(select 1 from gift_reversals r where r.gift_id=g.id)";
    var args = new ArrayList<Object>();
    args.add(s.owner());
    if (startDate != null) {
      where += " and gift_date>=?";
      args.add(startDate);
    }
    if (endDate != null) {
      where += " and gift_date<=?";
      args.add(endDate);
    }
    var cash =
        s.db.queryForList(
            "select currency,direction,sum(amount) amount,count(*) count from gifts g"
                + where
                + " group by currency,direction",
            args.toArray());
    var obligations =
        s.db.queryForList(
            "select kind,currency,state,count(*) count,coalesce(sum(remaining),0) amount,count(distinct person_id) people from obligation_balances where owner_id=? group by kind,currency,state",
            s.owner());
    long people =
        s.db.queryForObject(
            "select count(*) from people where owner_id=? and archived_at is null",
            Long.class,
            s.owner());
    var outstanding =
        s.db.queryForList(
            "select kind,currency,sum(remaining) amount,count(*) count,count(distinct person_id) people from obligation_balances where owner_id=? and state in ('OPEN','PARTIAL') group by kind,currency",
            s.owner());
    return Map.of(
        "cash", cash, "obligations", obligations, "outstanding", outstanding, "people", people);
  }

  @GetMapping("/dashboard/trend")
  public Object trend(
      @RequestParam(required = false) LocalDate startDate,
      @RequestParam(required = false) LocalDate endDate,
      @RequestParam(defaultValue = "month") String bucket) {
    if (!Set.of("day", "month").contains(bucket)
        || startDate != null && endDate != null && startDate.isAfter(endDate))
      throw Problem.bad("INVALID_FILTER");
    String w =
        " where g.owner_id=? and not exists(select 1 from gift_reversals r where r.gift_id=g.id)";
    var args = new ArrayList<Object>();
    args.add(s.owner());
    if (startDate != null) {
      w += " and gift_date>=?";
      args.add(startDate);
    }
    if (endDate != null) {
      w += " and gift_date<=?";
      args.add(endDate);
    }
    String pattern = bucket.equals("day") ? "YYYY-MM-DD" : "YYYY-MM";
    return s.db.queryForList(
        "select to_char(gift_date,'"
            + pattern
            + "') as \"month\",currency,direction,sum(amount) amount,count(*) count from gifts g"
            + w
            + " group by 1,2,3 order by 1",
        args.toArray());
  }

  @GetMapping("/dashboard/attention")
  public Object attention() {
    return s.db.queryForList(
        "select * from obligation_balances where owner_id=? and state in ('OPEN','PARTIAL') order by gift_date,id limit 10",
        s.owner());
  }

  @GetMapping("/dashboard/recent")
  public Object recent() {
    return s.db.queryForList(
        "select g.* from gift_records g where owner_id=? and not reversed order by gift_date desc,id limit 10",
        s.owner());
  }
}
