package com.chamnongdai;

import java.util.*;
import org.springframework.web.bind.annotation.*;

/** Read-only suggestions for following up on linked records. */
@RestController
@RequestMapping("/api/v1/record-review")
public class RecordReviewController {
  private final Store s;

  public RecordReviewController(Store s) {
    this.s = s;
  }

  @GetMapping
  public Object review(
      @RequestParam(defaultValue = "ALL") String type, @RequestParam(defaultValue = "0") int page) {
    s.identity.require("LEDGER_READ");
    s.identity.require("CALENDAR_READ");
    s.identity.require("CONTACT_READ");
    s.identity.require("CEREMONY_READ");
    if (!Set.of("ALL", "UNSCHEDULED", "OVERDUE", "CLOSED_LINK", "ARCHIVED_LINK").contains(type)
        || page < 0
        || page > 100000) throw Problem.bad("INVALID_FILTER");
    UUID owner = s.owner();
    String union =
        """
        select 'UNSCHEDULED' issue_type, o.id record_id, o.person_name person_name,
          o.remaining amount, o.currency, null::date due_date
        from obligation_balances o
        where o.owner_id=? and o.state in ('OPEN','PARTIAL') and not exists (
          select 1 from calendar_notices n where n.owner_id=o.owner_id
            and n.obligation_id=o.id and n.status='OPEN')
        union all
        select case when o.state in ('SETTLED','WAIVED','CANCELLED') then 'CLOSED_LINK'
                    else 'OVERDUE' end, n.id, p.full_name,
          coalesce(o.remaining,n.planned_amount), coalesce(o.currency,n.currency), n.due_date
        from calendar_notices n
        join people p on p.owner_id=n.owner_id and p.id=n.person_id
        left join obligation_balances o on o.owner_id=n.owner_id and o.id=n.obligation_id
        where n.owner_id=? and n.status='OPEN' and (
          o.state in ('SETTLED','WAIVED','CANCELLED') or
          (n.due_date<? and (n.obligation_id is null or o.state in ('OPEN','PARTIAL'))))
        union all
        select 'ARCHIVED_LINK',n.id,p.full_name,null::numeric,null::varchar,n.due_date
        from calendar_notices n
        join people p on p.owner_id=n.owner_id and p.id=n.person_id
        left join ceremonies c on c.owner_id=n.owner_id and c.id=n.ceremony_id
        where n.owner_id=? and n.status='OPEN'
          and (p.archived_at is not null or c.archived_at is not null)
        """;
    var args = new ArrayList<Object>(List.of(owner, owner, Store.today(), owner));
    String where = "";
    if (!type.equals("ALL")) {
      where = " where issue_type=?";
      args.add(type);
    }
    long count =
        s.db.queryForObject(
            "select count(*) from (" + union + ") issues" + where, Long.class, args.toArray());
    args.add(20);
    args.add((long) page * 20);
    var rows =
        s.db.queryForList(
            "select * from ("
                + union
                + ") issues"
                + where
                + " order by due_date nulls last,issue_type,record_id limit ? offset ?",
            args.toArray());
    return Map.of(
        "items",
        rows,
        "page",
        page,
        "size",
        20,
        "totalElements",
        count,
        "totalPages",
        (count + 19) / 20);
  }
}
