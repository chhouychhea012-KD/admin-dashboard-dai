package com.chamnongdai;

import java.time.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class LedgerController {
  private final Store s;
  private final Ledger ledger;

  public LedgerController(Store s, Ledger l) {
    this.s = s;
    ledger = l;
  }

  public record Reason(String reason, Long version) {}

  public record Note(
      String note, long version, com.fasterxml.jackson.databind.JsonNode paperReference) {}

  public record Correction(String reason, Ledger.Gift replacement) {}

  public record ReturnCorrection(String reason, Ledger.ReturnGift replacement) {}

  @PostMapping("/gifts")
  public Object create(@RequestBody Ledger.Gift g, @RequestHeader("Idempotency-Key") UUID key) {
    return ledger.create(g, key);
  }

  @GetMapping("/gifts/{id}")
  public Object gift(@PathVariable UUID id) {
    return ledger.gift(id);
  }

  @PatchMapping("/gifts/{id}/note")
  public Object note(@PathVariable UUID id, @RequestBody Note n) {
    if (n.paperReference != null && !n.paperReference.isNull() && !n.paperReference.isTextual())
      throw Problem.bad("INVALID_INPUT");
    return ledger.note(
        id,
        n.note,
        n.version,
        n.paperReference != null,
        n.paperReference == null || n.paperReference.isNull() ? null : n.paperReference.asText());
  }

  @PostMapping("/gifts/{id}/reverse")
  public void reverse(@PathVariable UUID id, @RequestBody Reason r) {
    ledger.reverse(id, r.reason, r.version);
  }

  @PostMapping("/gifts/{id}/correct")
  public Object correct(
      @PathVariable UUID id,
      @RequestBody Correction r,
      @RequestHeader("Idempotency-Key") UUID key) {
    return ledger.correct(id, r.reason, r.replacement, key);
  }

  @PostMapping("/gifts/{id}/correct-return")
  public Object correctReturn(
      @PathVariable UUID id,
      @RequestBody ReturnCorrection r,
      @RequestHeader("Idempotency-Key") UUID key) {
    return ledger.correctReturn(id, r.reason, r.replacement, key);
  }

  @GetMapping("/obligations/{id}")
  public Object obligation(@PathVariable UUID id) {
    return ledger.obligation(id, false);
  }

  @PostMapping("/obligations/{id}/returns")
  public Object returns(
      @PathVariable UUID id,
      @RequestBody Ledger.ReturnGift r,
      @RequestHeader("Idempotency-Key") UUID key) {
    return ledger.recordReturn(id, r, key);
  }

  @PostMapping("/obligations/{id}/waive")
  public void waive(@PathVariable UUID id, @RequestBody Reason r) {
    if (r.version == null) throw Problem.bad("REQUIRED");
    ledger.waive(id, r.reason, r.version);
  }

  @PostMapping("/waivers/{id}/reverse")
  public void reverseWaiver(@PathVariable UUID id, @RequestBody Reason r) {
    ledger.reverseWaiver(id, r.reason);
  }

  @GetMapping("/gifts")
  public Object gifts(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(required = false) String direction,
      @RequestParam(required = false) String purpose,
      @RequestParam(required = false) String state,
      @RequestParam(required = false) String currency,
      @RequestParam(required = false) LocalDate startDate,
      @RequestParam(required = false) LocalDate endDate,
      @RequestParam(required = false) UUID personId,
      @RequestParam(required = false) UUID ceremonyId,
      @RequestParam(defaultValue = "false") boolean includeReversed,
      @RequestParam(defaultValue = "date_desc") String sort,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    validate(direction, Set.of("GIVEN", "RECEIVED"));
    validate(purpose, Set.of("ORIGINAL_GIFT", "RETURN_GIFT"));
    validate(state, Set.of("OPEN", "PARTIAL", "SETTLED", "WAIVED", "CANCELLED", "GIFT_ONLY"));
    validate(currency, Set.of("USD", "KHR"));
    dates(startDate, endDate);
    String order =
        switch (sort) {
          case "date_desc" -> "gift_date desc,id";
          case "date_asc" -> "gift_date,id";
          case "name" -> "person_name,gift_date desc,id";
          case "amount" -> "currency,amount desc,id";
          default -> throw Problem.bad("INVALID_SORT");
        };
    String w =
        " "
            + """
        where t.owner_id=? and (
          strpos(lower(coalesce(t.paper_reference,'')),lower(?))>0
          or strpos(lower(t.person_name),lower(?))>0 or strpos(lower(t.village),lower(?))>0
          or strpos(lower(t.reference),lower(?))>0 or exists(
            select 1 from people p where p.id=t.person_id and (
              strpos(lower(p.full_name),lower(?))>0 or strpos(lower(coalesce(p.alternate_name,'')),lower(?))>0)))
        """;
    var a = new ArrayList<Object>(List.of(s.owner(), q, q, q, q, q, q));
    if (!includeReversed) w += " and not reversed";
    if (direction != null) {
      w += " and direction=?";
      a.add(direction);
    }
    if (purpose != null) {
      w += " and purpose=?";
      a.add(purpose);
    }
    if (state != null) {
      w += " and linked_state=?";
      a.add(state);
    }
    if (currency != null) {
      w += " and currency=?";
      a.add(currency);
    }
    if (startDate != null) {
      w += " and gift_date>=?";
      a.add(startDate);
    }
    if (endDate != null) {
      w += " and gift_date<=?";
      a.add(endDate);
    }
    if (personId != null) {
      s.person(personId);
      w += " and person_id=?";
      a.add(personId);
    }
    if (ceremonyId != null) {
      s.ceremony(ceremonyId);
      w += " and ceremony_id=?";
      a.add(ceremonyId);
    }
    return s.page("from gift_records t", w, a, page, size, order);
  }

  private void validate(String value, Set<String> allowed) {
    if (value != null && !allowed.contains(value)) throw Problem.bad("INVALID_FILTER");
  }

  private void dates(LocalDate start, LocalDate end) {
    if (start != null && end != null && start.isAfter(end)) throw Problem.bad("INVALID_FILTER");
  }

  @GetMapping("/obligations")
  public Object obligations(
      @RequestParam(required = false) String kind,
      @RequestParam(defaultValue = "") String state,
      @RequestParam(required = false) String currency,
      @RequestParam(required = false) UUID personId,
      @RequestParam(required = false) LocalDate startDate,
      @RequestParam(required = false) LocalDate endDate,
      @RequestParam(defaultValue = "date_desc") String sort,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    validate(kind, Set.of("PAYABLE", "RECEIVABLE"));
    validate(currency, Set.of("USD", "KHR"));
    if (!state.isBlank())
      validate(state, Set.of("OPEN", "PARTIAL", "SETTLED", "WAIVED", "CANCELLED", "CLOSED"));
    dates(startDate, endDate);
    String order =
        switch (sort) {
          case "date_desc" -> "gift_date desc,id";
          case "date_asc" -> "gift_date,id";
          case "name" -> "person_name,gift_date desc,id";
          case "amount" -> "currency,remaining desc,id";
          default -> throw Problem.bad("INVALID_SORT");
        };
    String w =
        " where owner_id=? and (strpos(lower(person_name),lower(?))>0 or strpos(lower(village),lower(?))>0)";
    var a = new ArrayList<Object>(List.of(s.owner(), q, q));
    if (kind != null) {
      w += " and kind=?";
      a.add(kind);
    }
    if (state.equals("CLOSED")) w += " and state in ('SETTLED','WAIVED','CANCELLED')";
    else if (!state.isBlank()) {
      w += " and state=?";
      a.add(state);
    } else w += " and state in ('OPEN','PARTIAL')";
    if (currency != null) {
      w += " and currency=?";
      a.add(currency);
    }
    if (personId != null) {
      s.person(personId);
      w += " and person_id=?";
      a.add(personId);
    }
    if (startDate != null) {
      w += " and gift_date>=?";
      a.add(startDate);
    }
    if (endDate != null) {
      w += " and gift_date<=?";
      a.add(endDate);
    }
    return s.page("from obligation_balances t", w, a, page, size, order);
  }
}
