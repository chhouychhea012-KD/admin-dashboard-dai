package com.chamnongdai;

import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class StatementController {
  private final Store s;
  private final Ledger ledger;

  public StatementController(Store s, Ledger ledger) {
    this.s = s;
    this.ledger = ledger;
  }

  @GetMapping("/people/{id}/statement")
  public Object person(@PathVariable UUID id) {
    s.person(id);
    return statement(id, false);
  }

  @GetMapping("/ceremonies/{id}/statement")
  public Object ceremony(@PathVariable UUID id) {
    s.ceremony(id);
    return statement(id, true);
  }

  private Object statement(UUID id, boolean ceremony) {
    String col = ceremony ? "ceremony_id" : "person_id";
    var totals =
        s.db.queryForList(
            "select currency,direction,sum(amount) amount,count(*) count,count(distinct person_id) people from gifts g where owner_id=? and "
                + col
                + "=? and not exists(select 1 from gift_reversals r where r.gift_id=g.id) group by currency,direction",
            s.owner(),
            id);
    var rows =
        s.db.queryForList(
            "select g.* from gifts g where owner_id=? and "
                + col
                + "=? and not exists(select 1 from gift_reversals r where r.gift_id=g.id) order by gift_date desc,id limit 20",
            s.owner(),
            id);
    var obligations =
        ceremony
            ? List.of()
            : s.db.queryForList(
                "select * from obligation_balances where owner_id=? and person_id=? order by gift_date desc,id limit 100",
                s.owner(),
                id);
    long people =
        s.db.queryForObject(
            "select count(distinct person_id) from gifts g where owner_id=? and "
                + col
                + "=? and not exists(select 1 from gift_reversals r where r.gift_id=g.id)",
            Long.class,
            s.owner(),
            id);
    return Map.of("totals", totals, "gifts", rows, "obligations", obligations, "people", people);
  }

  @GetMapping("/gifts/{id}/context")
  public Object gift(@PathVariable UUID id) {
    var g = ledger.gift(id);
    var result = new LinkedHashMap<String, Object>();
    var oid = (UUID) g.get("obligation_id");
    if (oid == null) {
      var found =
          s.db.queryForList(
              "select id from obligations where owner_id=? and original_id=?", s.owner(), id);
      if (!found.isEmpty()) oid = (UUID) found.getFirst().get("id");
    }
    if (oid != null) {
      result.put("obligation", ledger.obligation(oid, false));
      result.put("history", history(oid));
    } else result.put("history", List.of());
    return result;
  }

  @GetMapping("/obligations/{id}/history")
  public Object history(@PathVariable UUID id) {
    ledger.obligation(id, false);
    UUID owner = s.owner();
    return s.db.queryForList(
        """
   select x.*,u.display_name actor_name from (
    select g.id,g.purpose event,g.amount,g.currency,g.gift_date event_date,g.created_at,null::text reason,
      exists(select 1 from gift_reversals r where r.gift_id=g.id) reversed
    from gifts g join obligations o on o.id=? and o.owner_id=? where g.owner_id=o.owner_id and (g.id=o.original_id or g.obligation_id=o.id)
    union all
    select r.id,'GIFT_REVERSAL',g.amount,g.currency,(r.created_at at time zone 'Asia/Phnom_Penh')::date,r.created_at,r.reason,false
    from gift_reversals r join gifts g on g.id=r.gift_id join obligations o on o.id=? and o.owner_id=?
    where r.owner_id=o.owner_id and (g.id=o.original_id or g.obligation_id=o.id)
    union all
    select w.id,'WAIVER',w.amount,o.currency,(w.created_at at time zone 'Asia/Phnom_Penh')::date,w.created_at,w.reason,
      exists(select 1 from waiver_reversals r where r.waiver_id=w.id)
    from waivers w join obligations o on o.id=w.obligation_id where o.id=? and o.owner_id=?
    union all
    select r.id,'WAIVER_REVERSAL',w.amount,o.currency,(r.created_at at time zone 'Asia/Phnom_Penh')::date,r.created_at,r.reason,false
    from waiver_reversals r join waivers w on w.id=r.waiver_id join obligations o on o.id=w.obligation_id where o.id=? and o.owner_id=?
   ) x left join users u on u.id=? order by x.created_at,x.id
   """,
        id,
        owner,
        id,
        owner,
        id,
        owner,
        id,
        owner,
        owner);
  }
}
