package com.chamnongdai;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.*;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class Ledger {
  private final Store s;
  private final ObjectMapper json;

  public Ledger(Store s, ObjectMapper json) {
    this.s = s;
    this.json = json;
  }

  public record Gift(
      UUID personId,
      UUID ceremonyId,
      LocalDate giftDate,
      String direction,
      String amount,
      String currency,
      boolean expectReturn,
      String paymentMethod,
      String note,
      boolean confirmDuplicate,
      boolean confirmDateMismatch,
      @JsonInclude(JsonInclude.Include.NON_NULL) String paperReference) {
    public Gift(
        UUID personId,
        UUID ceremonyId,
        LocalDate giftDate,
        String direction,
        String amount,
        String currency,
        boolean expectReturn,
        String paymentMethod,
        String note,
        boolean confirmDuplicate,
        boolean confirmDateMismatch) {
      this(
          personId,
          ceremonyId,
          giftDate,
          direction,
          amount,
          currency,
          expectReturn,
          paymentMethod,
          note,
          confirmDuplicate,
          confirmDateMismatch,
          null);
    }
  }

  public record ReturnGift(
      LocalDate giftDate,
      String amount,
      UUID ceremonyId,
      String paymentMethod,
      String note,
      long version,
      boolean confirmDateMismatch,
      @JsonInclude(JsonInclude.Include.NON_NULL) String paperReference) {
    public ReturnGift(
        LocalDate giftDate,
        String amount,
        UUID ceremonyId,
        String paymentMethod,
        String note,
        long version,
        boolean confirmDateMismatch) {
      this(giftDate, amount, ceremonyId, paymentMethod, note, version, confirmDateMismatch, null);
    }
  }

  public static BigDecimal money(String raw, String currency) {
    if (!Set.of("USD", "KHR").contains(currency == null ? "" : currency) || raw == null)
      throw Problem.bad("INVALID_AMOUNT");
    String n = raw.trim();
    StringBuilder ascii = new StringBuilder();
    for (char c : n.toCharArray()) ascii.append(c >= '០' && c <= '៩' ? (char) ('0' + c - '០') : c);
    n = ascii.toString();
    if (!n.matches(currency.equals("USD") ? "[0-9]+(\\.[0-9]{1,2})?" : "[0-9]+"))
      throw Problem.bad("INVALID_AMOUNT");
    var m = new BigDecimal(n);
    if (m.signum() <= 0
        || m.compareTo(new BigDecimal(currency.equals("USD") ? "999999999999.99" : "999999999999"))
            > 0) throw Problem.bad("INVALID_AMOUNT");
    return m;
  }

  private void date(LocalDate d) {
    if (d == null || d.isAfter(Store.today())) throw Problem.bad("INVALID_DATE");
  }

  private String method(String m) {
    if (m == null || m.isBlank()) return null;
    if (!Set.of("CASH", "BANK_TRANSFER", "OTHER").contains(m)) throw Problem.bad("INVALID_METHOD");
    return m;
  }

  private String hash(Object body) {
    try {
      return HexFormat.of()
          .formatHex(MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(body)));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  private UUID replay(String action, UUID key, Object body) {
    if (key == null) throw Problem.bad("IDEMPOTENCY_REQUIRED");
    s.lock("idem:" + s.owner() + ":" + action + ":" + key);
    var rows =
        s.db.queryForList(
            "select request_hash,resource_id from idempotency_keys where owner_id=? and action=? and key=?",
            s.owner(),
            action,
            key);
    if (rows.isEmpty()) return null;
    if (!hash(body).equals(rows.getFirst().get("request_hash")))
      throw Problem.conflict("IDEMPOTENCY_CONFLICT");
    return (UUID) rows.getFirst().get("resource_id");
  }

  private void remember(String action, UUID key, Object body, UUID id) {
    s.db.update(
        "insert into idempotency_keys(owner_id,action,key,request_hash,resource_id) values(?,?,?,?,?)",
        s.owner(),
        action,
        key,
        hash(body),
        id);
  }

  private String ceremony(UUID id, LocalDate date, boolean confirmed) {
    if (id == null) return null;
    s.lock("ceremony-archive:" + s.owner() + ":" + id);
    var c = s.ceremony(id);
    s.active(c);
    if (!date.toString().equals(c.get("ceremony_date").toString()) && !confirmed)
      throw Problem.conflict("CEREMONY_DATE_MISMATCH");
    return (String) c.get("title");
  }

  public Map<String, Object> gift(UUID id) {
    return s.one(
        "select g.*, exists(select 1 from gift_reversals r where r.gift_id=g.id) reversed from gifts g where g.owner_id=? and g.id=?",
        s.owner(),
        id);
  }

  public Map<String, Object> obligation(UUID id, boolean lock) {
    if (lock)
      s.one("select id from obligations where owner_id=? and id=? for update", s.owner(), id);
    return s.one("select * from obligation_balances where owner_id=? and id=?", s.owner(), id);
  }

  @Transactional
  public Map<String, Object> create(Gift g, UUID key) {
    return create(g, key, "gift");
  }

  private Map<String, Object> create(Gift g, UUID key, String action) {
    UUID old = replay(action, key, g);
    if (old != null) return gift(old);
    date(g.giftDate);
    if (g.personId == null
        || g.direction == null
        || !Set.of("GIVEN", "RECEIVED").contains(g.direction)) throw Problem.bad("INVALID_INPUT");
    var amount = money(g.amount, g.currency);
    UUID owner = s.owner();
    s.lock("person-archive:" + owner + ":" + g.personId);
    var person = s.person(g.personId);
    s.active(person);
    String title = ceremony(g.ceremonyId, g.giftDate, g.confirmDateMismatch);
    s.lock("duplicate:" + owner + ":" + g.personId);
    long dup =
        s.db.queryForObject(
            "select count(*) from gifts g where owner_id=? and person_id=? and gift_date=? and direction=? and purpose='ORIGINAL_GIFT' and currency=? and amount=? and not exists(select 1 from gift_reversals r where r.gift_id=g.id)",
            Long.class,
            owner,
            g.personId,
            g.giftDate,
            g.direction,
            g.currency,
            amount);
    if (dup > 0 && !g.confirmDuplicate) throw Problem.conflict("DUPLICATE_GIFT");
    UUID id =
        insert(
            owner,
            g.personId,
            g.ceremonyId,
            null,
            g.direction,
            "ORIGINAL_GIFT",
            amount,
            g.currency,
            g.giftDate,
            g.expectReturn,
            (String) person.get("full_name"),
            (String) person.get("village"),
            title,
            method(g.paymentMethod),
            Store.text(g.note, 500, false),
            Store.text(g.paperReference, 120, false));
    if (g.expectReturn)
      s.db.update(
          "insert into obligations(id,owner_id,original_id,person_id,kind,currency,expected) values(?,?,?,?,?,?,?)",
          UUID.randomUUID(),
          owner,
          id,
          g.personId,
          g.direction.equals("GIVEN") ? "RECEIVABLE" : "PAYABLE",
          g.currency,
          amount);
    remember(action, key, g, id);
    s.audit.own(owner, "GIFT_CREATED", "GIFT", id);
    return gift(id);
  }

  private UUID insert(
      UUID owner,
      UUID person,
      UUID ceremony,
      UUID obligation,
      String direction,
      String purpose,
      BigDecimal amount,
      String currency,
      LocalDate date,
      boolean expect,
      String name,
      String village,
      String title,
      String method,
      String note,
      String paperReference) {
    UUID id = UUID.randomUUID();
    String ref = "G-" + id.toString().replace("-", "").substring(0, 20).toUpperCase(Locale.ROOT);
    s.db.update(
        "insert into gifts(id,owner_id,reference,person_id,ceremony_id,obligation_id,direction,purpose,amount,currency,gift_date,expect_return,person_name,village,ceremony_title,payment_method,note,paper_reference) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        id,
        owner,
        ref,
        person,
        ceremony,
        obligation,
        direction,
        purpose,
        amount,
        currency,
        date,
        expect,
        name,
        village,
        title,
        method,
        note,
        paperReference);
    return id;
  }

  @Transactional
  public Map<String, Object> recordReturn(UUID id, ReturnGift g, UUID key) {
    return recordReturn(id, g, key, "return:" + id);
  }

  private Map<String, Object> recordReturn(UUID id, ReturnGift g, UUID key, String action) {
    UUID old = replay(action, key, g);
    if (old != null) return gift(old);
    var o = obligation(id, true);
    if (((Number) o.get("version")).longValue() != g.version)
      throw Problem.conflict("STALE_VERSION");
    if (!Set.of("OPEN", "PARTIAL").contains(o.get("state")))
      throw Problem.conflict("OBLIGATION_CLOSED");
    date(g.giftDate);
    if (g.giftDate.isBefore(LocalDate.parse(o.get("gift_date").toString())))
      throw Problem.bad("RETURN_BEFORE_ORIGINAL");
    String currency = (String) o.get("currency");
    var amount = money(g.amount, currency);
    if (amount.compareTo((BigDecimal) o.get("remaining")) > 0)
      throw Problem.bad("EXCEEDS_REMAINING");
    String direction = o.get("kind").equals("PAYABLE") ? "GIVEN" : "RECEIVED";
    UUID gift =
        insert(
            s.owner(),
            (UUID) o.get("person_id"),
            g.ceremonyId,
            id,
            direction,
            "RETURN_GIFT",
            amount,
            currency,
            g.giftDate,
            false,
            (String) o.get("person_name"),
            (String) o.get("village"),
            ceremony(g.ceremonyId, g.giftDate, g.confirmDateMismatch),
            method(g.paymentMethod),
            Store.text(g.note, 500, false),
            Store.text(g.paperReference, 120, false));
    bump(id);
    remember(action, key, g, gift);
    s.audit.own(s.owner(), "RETURN_RECORDED", "GIFT", gift);
    var result = new LinkedHashMap<>(gift(gift));
    result.put("beforeRemaining", o.get("remaining"));
    result.put("afterRemaining", amountFrom(o, "remaining").subtract(amount));
    return result;
  }

  private BigDecimal amountFrom(Map<String, Object> o, String k) {
    return (BigDecimal) o.get(k);
  }

  private void bump(UUID id) {
    s.db.update(
        "update obligations set version=version+1 where owner_id=? and id=?", s.owner(), id);
  }

  // Archive and reopening must serialize on the same person lock.
  private UUID lockObligationPerson(UUID obligationId) {
    UUID personId = (UUID) obligation(obligationId, false).get("person_id");
    s.lock("person-archive:" + s.owner() + ":" + personId);
    return personId;
  }

  private void requireActivePersonForReopening(UUID obligationId) {
    UUID personId = lockObligationPerson(obligationId);
    if (s.person(personId).get("archived_at") != null)
      throw Problem.conflict("RESTORE_PERSON_FIRST");
  }

  @Transactional
  public void waive(UUID id, String reason, long version) {
    var o = obligation(id, true);
    if (((Number) o.get("version")).longValue() != version) throw Problem.conflict("STALE_VERSION");
    if (!Set.of("OPEN", "PARTIAL").contains(o.get("state")))
      throw Problem.conflict("OBLIGATION_CLOSED");
    UUID w = UUID.randomUUID();
    s.db.update(
        "insert into waivers(id,owner_id,obligation_id,amount,reason) values(?,?,?,?,?)",
        w,
        s.owner(),
        id,
        o.get("remaining"),
        Store.text(reason, 500, true));
    bump(id);
    s.audit.own(s.owner(), "WAIVED", "WAIVER", w);
  }

  @Transactional
  public void reverseWaiver(UUID id, String reason) {
    var w = s.one("select * from waivers where owner_id=? and id=?", s.owner(), id);
    UUID oid = (UUID) w.get("obligation_id");
    requireActivePersonForReopening(oid);
    obligation(oid, true);
    if (s.db.queryForObject(
            "select count(*) from waiver_reversals where waiver_id=?", Long.class, id)
        > 0) throw Problem.conflict("ALREADY_REVERSED");
    s.db.update(
        "insert into waiver_reversals(id,owner_id,waiver_id,reason) values(?,?,?,?)",
        UUID.randomUUID(),
        s.owner(),
        id,
        Store.text(reason, 500, true));
    bump(oid);
    s.audit.own(s.owner(), "WAIVER_REVERSED", "WAIVER", id);
  }

  @Transactional
  public void reverse(UUID id, String reason, Long version) {
    if (version == null) throw Problem.bad("REQUIRED");
    reverseLocked(id, reason, version);
  }

  private void reverseLocked(UUID id, String reason, Long version) {
    s.one("select id from gifts where owner_id=? and id=? for update", s.owner(), id);
    var g = gift(id);
    if (version != null && ((Number) g.get("version")).longValue() != version)
      throw Problem.conflict("STALE_VERSION");
    UUID oid = (UUID) g.get("obligation_id");
    var original =
        s.db.queryForList(
            "select id from obligations where owner_id=? and original_id=?", s.owner(), id);
    if (!original.isEmpty()) oid = (UUID) original.getFirst().get("id");
    if (oid != null) {
      if (original.isEmpty()) requireActivePersonForReopening(oid);
      else lockObligationPerson(oid);
      var o = obligation(oid, true);
      if (o.get("state").equals("WAIVED")) throw Problem.conflict("REVERSE_WAIVER_FIRST");
      if (!original.isEmpty()
          && (((BigDecimal) o.get("returned")).signum() > 0
              || ((BigDecimal) o.get("waived")).signum() > 0))
        throw Problem.conflict("DEPENDENT_RETURNS");
    }
    if (s.db.queryForObject("select count(*) from gift_reversals where gift_id=?", Long.class, id)
        > 0) throw Problem.conflict("ALREADY_REVERSED");
    s.db.update(
        "insert into gift_reversals(id,owner_id,gift_id,reason) values(?,?,?,?)",
        UUID.randomUUID(),
        s.owner(),
        id,
        Store.text(reason, 500, true));
    if (oid != null) bump(oid);
    s.audit.own(s.owner(), "GIFT_REVERSED", "GIFT", id);
  }

  @Transactional
  public Object correct(UUID id, String reason, Gift replacement, UUID key) {
    if (reason == null || replacement == null) throw Problem.bad("REQUIRED");
    if (!"ORIGINAL_GIFT".equals(gift(id).get("purpose"))) throw Problem.bad("INVALID_INPUT");
    UUID old = replay("correct:" + id, key, List.of(reason, replacement));
    if (old != null) return gift(old);
    reverseLocked(id, reason, null);
    var result = create(replacement, key, "correct-replacement:" + id);
    remember("correct:" + id, key, List.of(reason, replacement), (UUID) result.get("id"));
    return result;
  }

  @Transactional
  public Object correctReturn(UUID id, String reason, ReturnGift replacement, UUID key) {
    if (reason == null || replacement == null) throw Problem.bad("REQUIRED");
    String action = "correct-return:" + id;
    UUID old = replay(action, key, List.of(reason, replacement));
    if (old != null) return gift(old);
    var g = gift(id);
    UUID obligationId = (UUID) g.get("obligation_id");
    if (obligationId == null || !"RETURN_GIFT".equals(g.get("purpose")))
      throw Problem.bad("INVALID_INPUT");
    reverseLocked(id, reason, null);
    var current = obligation(obligationId, true);
    var adjusted =
        new ReturnGift(
            replacement.giftDate,
            replacement.amount,
            replacement.ceremonyId,
            replacement.paymentMethod,
            replacement.note,
            ((Number) current.get("version")).longValue(),
            replacement.confirmDateMismatch,
            replacement.paperReference);
    var result = recordReturn(obligationId, adjusted, key, "correct-return-replacement:" + id);
    remember(action, key, List.of(reason, replacement), (UUID) result.get("id"));
    return result;
  }

  @Transactional
  public Object note(
      UUID id, String note, long version, boolean updateReference, String paperReference) {
    int n =
        s.db.update(
            "update gifts set note=?,paper_reference=case when ? then ? else paper_reference end,version=version+1 where owner_id=? and id=? and version=?",
            Store.text(note, 500, false),
            updateReference,
            Store.text(paperReference, 120, false),
            s.owner(),
            id,
            version);
    if (n != 1) {
      gift(id);
      throw Problem.conflict("STALE_VERSION");
    }
    s.audit.own(s.owner(), "NOTE_UPDATED", "GIFT", id);
    return gift(id);
  }
}
