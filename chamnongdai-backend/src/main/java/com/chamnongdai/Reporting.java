package com.chamnongdai;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
public class Reporting {
  private final Store s;
  private final ObjectMapper json;
  private final PdfRenderer pdf;

  public Reporting(Store s, ObjectMapper json, PdfRenderer pdf) {
    this.s = s;
    this.json = json;
    this.pdf = pdf;
  }

  public record Filter(
      String type,
      LocalDate startDate,
      LocalDate endDate,
      String currency,
      UUID personId,
      UUID ceremonyId,
      String status,
      String direction,
      String purpose,
      boolean includeReversed) {}

  private static final Set<String> TYPES =
      Set.of(
          "CASH",
          "GIVEN",
          "RECEIVED",
          "PAYABLE",
          "RECEIVABLE",
          "SETTLED",
          "PERSON",
          "CEREMONY",
          "MONTHLY",
          "YEARLY");
  private static final List<String> CASH_COLS =
      List.of(
          "reference",
          "person_name",
          "village",
          "ceremony_title",
          "gift_date",
          "direction",
          "purpose",
          "amount",
          "currency",
          "payment_method",
          "note");
  private static final List<String> OBL_COLS =
      List.of(
          "reference",
          "person_name",
          "village",
          "gift_date",
          "kind",
          "expected",
          "returned",
          "waived",
          "remaining",
          "currency",
          "state",
          "settlement_date");
  private static final List<String> GROUP_COLS =
      List.of("period", "currency", "GIVEN", "RECEIVED", "net");

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Map<String, Object> report(Filter f) {
    if (f.type == null
        || !TYPES.contains(f.type)
        || f.startDate != null && f.endDate != null && f.startDate.isAfter(f.endDate))
      throw Problem.bad("INVALID_FILTER");
    if (f.currency != null && !Set.of("USD", "KHR").contains(f.currency))
      throw Problem.bad("INVALID_CURRENCY");
    if (f.status != null && !Set.of("SETTLED", "WAIVED", "CANCELLED", "ALL").contains(f.status))
      throw Problem.bad("INVALID_FILTER");
    if (f.direction != null && !Set.of("GIVEN", "RECEIVED").contains(f.direction)
        || f.purpose != null && !Set.of("ORIGINAL_GIFT", "RETURN_GIFT").contains(f.purpose))
      throw Problem.bad("INVALID_FILTER");
    boolean obligations = Set.of("PAYABLE", "RECEIVABLE", "SETTLED").contains(f.type);
    String table =
        obligations
            ? "(select b.*, case when b.state='CANCELLED' then (select (r.created_at at time zone 'Asia/Phnom_Penh')::date from gift_reversals r where r.gift_id=b.original_id) when b.state='WAIVED' then (select (w.created_at at time zone 'Asia/Phnom_Penh')::date from waivers w where w.obligation_id=b.id and not exists(select 1 from waiver_reversals x where x.waiver_id=w.id) order by w.created_at desc limit 1) when b.state='SETTLED' then (select max(g.gift_date) from gifts g where g.obligation_id=b.id and not exists(select 1 from gift_reversals r where r.gift_id=g.id)) else null end settlement_date from obligation_balances b)"
            : "gifts";
    String where = " where owner_id=?";
    var args = new ArrayList<Object>();
    args.add(s.owner());
    boolean reversed =
        f.includeReversed
            && Set.of("CASH", "GIVEN", "RECEIVED", "PERSON", "CEREMONY").contains(f.type);
    if (!obligations && !reversed)
      where += " and not exists(select 1 from gift_reversals r where r.gift_id=t.id)";
    if (f.direction != null) {
      if (obligations || f.type.equals("GIVEN") || f.type.equals("RECEIVED"))
        throw Problem.bad("INVALID_FILTER");
      where += " and direction=?";
      args.add(f.direction);
    }
    if (f.purpose != null) {
      if (obligations) throw Problem.bad("INVALID_FILTER");
      where += " and purpose=?";
      args.add(f.purpose);
    }
    if (obligations) {
      if (f.type.equals("SETTLED")) {
        String state = f.status == null ? "SETTLED" : f.status;
        if (!state.equals("ALL")) {
          where += " and state=?";
          args.add(state);
        } else where += " and state in ('SETTLED','WAIVED','CANCELLED')";
      } else {
        where += " and kind=? and state in ('OPEN','PARTIAL')";
        args.add(f.type);
      }
    }
    if (f.type.equals("GIVEN") || f.type.equals("RECEIVED")) {
      where += " and direction=?";
      args.add(f.type);
    }
    if (f.type.equals("PERSON") && f.personId == null
        || f.type.equals("CEREMONY") && f.ceremonyId == null) throw Problem.bad("REQUIRED");
    if (f.personId != null) {
      s.person(f.personId);
      where += " and person_id=?";
      args.add(f.personId);
    }
    if (f.ceremonyId != null) {
      s.ceremony(f.ceremonyId);
      where += " and ceremony_id=?";
      args.add(f.ceremonyId);
    }
    if (f.currency != null) {
      where += " and currency=?";
      args.add(f.currency);
    }
    String date = obligations && f.type.equals("SETTLED") ? "settlement_date" : "gift_date";
    if (f.startDate != null) {
      where += " and " + date + ">=?";
      args.add(f.startDate);
    }
    if (f.endDate != null) {
      where += " and " + date + "<=?";
      args.add(f.endDate);
    }
    var raw =
        s.db.queryForList(
            "select t.*"
                + (reversed
                    ? ",exists(select 1 from gift_reversals r where r.gift_id=t.id) as reversed,(select r.reason from gift_reversals r where r.gift_id=t.id) as reversal_reason"
                    : "")
                + " from "
                + table
                + " t"
                + where
                + " order by "
                + date
                + " desc,id limit 10001",
            args.toArray());
    if (raw.size() > 10000) throw Problem.bad("NARROW_REPORT_FILTER");
    var totals = new TreeMap<String, Map<String, BigDecimal>>();
    for (var row : raw) {
      if (Boolean.TRUE.equals(row.get("reversed"))) continue;
      String currency = (String) row.get("currency");
      var sums = totals.computeIfAbsent(currency, k -> new TreeMap<>());
      if (obligations) {
        for (String k : List.of("expected", "returned", "waived", "remaining"))
          sums.merge(k, (BigDecimal) row.get(k), BigDecimal::add);
      } else {
        String direction = (String) row.get("direction");
        sums.merge(direction, (BigDecimal) row.get("amount"), BigDecimal::add);
      }
    }
    if (!obligations)
      for (var sums : totals.values()) {
        sums.putIfAbsent("GIVEN", BigDecimal.ZERO);
        sums.putIfAbsent("RECEIVED", BigDecimal.ZERO);
        sums.put("net", sums.get("RECEIVED").subtract(sums.get("GIVEN")));
      }
    List<Map<String, Object>> rows = raw;
    List<String> columns = obligations ? OBL_COLS : CASH_COLS;
    if (reversed) {
      columns = new ArrayList<>(columns);
      columns.add("reversed");
      columns.add("reversal_reason");
    }
    if (f.type.equals("MONTHLY") || f.type.equals("YEARLY")) {
      var grouped = new TreeMap<String, Map<String, Object>>();
      for (var row : raw) {
        String
            period = row.get("gift_date").toString().substring(0, f.type.equals("MONTHLY") ? 7 : 4),
            currency = (String) row.get("currency");
        var g =
            grouped.computeIfAbsent(
                period + currency,
                k -> {
                  var m = new LinkedHashMap<String, Object>();
                  m.put("period", period);
                  m.put("currency", currency);
                  m.put("GIVEN", BigDecimal.ZERO);
                  m.put("RECEIVED", BigDecimal.ZERO);
                  return m;
                });
        String direction = (String) row.get("direction");
        g.put(direction, ((BigDecimal) g.get(direction)).add((BigDecimal) row.get("amount")));
      }
      for (var g : grouped.values())
        g.put("net", ((BigDecimal) g.get("RECEIVED")).subtract((BigDecimal) g.get("GIVEN")));
      rows = new ArrayList<>(grouped.values());
      columns = GROUP_COLS;
    }
    var result = new LinkedHashMap<String, Object>();
    result.put("type", f.type);
    result.put("rows", rows);
    result.put("columns", columns);
    result.put("totals", totals);
    result.put("count", rows.size());
    result.put(
        "basis",
        obligations
            ? (f.type.equals("SETTLED") ? "final settlement date" : "original gift date")
            : "gift date");
    result.put("owner", s.identity.current().displayName);
    result.put(
        "scope",
        f.personId != null
            ? s.person(f.personId).get("full_name")
            : f.ceremonyId != null
                ? s.ceremony(f.ceremonyId).get("title")
                : s.identity.current().displayName);
    result.put("locale", s.identity.current().locale);
    result.put("filter", f);
    if (f.type.equals("PERSON")) {
      var a = new ArrayList<Object>();
      a.add(s.owner());
      a.add(f.personId);
      String w = " where owner_id=? and person_id=?";
      if (f.currency != null) {
        w += " and currency=?";
        a.add(f.currency);
      }
      result.put(
          "currentObligations",
          s.db.queryForList(
              "select * from obligation_balances" + w + " order by gift_date desc,id",
              a.toArray()));
    }
    result.put("revision", fingerprint(result));
    result.put("generatedAt", Instant.now());
    return result;
  }

  private String fingerprint(Object value) {
    try {
      return HexFormat.of()
          .formatHex(MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(value)));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  public static String csvCell(Object v) {
    String x = v == null ? "" : v.toString();
    if (!(v instanceof Number)
        && (x.matches("(?s)^\\s*[=+@-].*") || x.startsWith("\t") || x.startsWith("\r")))
      x = "'" + x;
    return "\"" + x.replace("\"", "\"\"") + "\"";
  }

  private static final Map<String, String> KM =
      Map.ofEntries(
          Map.entry("CASH", "ចលនាសាច់ប្រាក់"),
          Map.entry("RECEIVED", "បានទទួល"),
          Map.entry("PAYABLE", "ជំពាក់ដៃ"),
          Map.entry("RECEIVABLE", "យកដៃ"),
          Map.entry("SETTLED", "សងរួច"),
          Map.entry("WAIVED", "លើកលែង"),
          Map.entry("CANCELLED", "បោះបង់"),
          Map.entry("OPEN", "នៅសល់"),
          Map.entry("PARTIAL", "សងមួយផ្នែក"),
          Map.entry("PERSON", "របាយការណ៍បុគ្គល"),
          Map.entry("CEREMONY", "របាយការណ៍ពិធី"),
          Map.entry("MONTHLY", "ប្រចាំខែ"),
          Map.entry("YEARLY", "ប្រចាំឆ្នាំ"),
          Map.entry("ORIGINAL_GIFT", "ចំណងដៃដើម"),
          Map.entry("RETURN_GIFT", "សងដៃ"),
          Map.entry("scope", "វិសាលភាព"),
          Map.entry("generated", "បង្កើតនៅ"),
          Map.entry("filters", "តម្រង"),
          Map.entry("totals", "សរុប"),
          Map.entry("count", "ចំនួន"),
          Map.entry("gift date", "ថ្ងៃចំណងដៃ"),
          Map.entry("original gift date", "ថ្ងៃចំណងដៃដើម"),
          Map.entry("final settlement date", "ថ្ងៃសងរួចចុងក្រោយ"),
          Map.entry("expected", "ចំណងដៃដើម"),
          Map.entry("net", "សុទ្ធ"),
          Map.entry("GIVEN", "បានចងគេ"),
          Map.entry("reversed", "បានបញ្ច្រាស"),
          Map.entry("reversal_reason", "មូលហេតុបញ្ច្រាស"),
          Map.entry("reference", "លេខយោង"),
          Map.entry("person_name", "ឈ្មោះ"),
          Map.entry("village", "ភូមិ"),
          Map.entry("ceremony_title", "ពិធី"),
          Map.entry("gift_date", "ថ្ងៃ"),
          Map.entry("direction", "ទិសដៅ"),
          Map.entry("purpose", "ប្រភេទ"),
          Map.entry("amount", "ចំនួន"),
          Map.entry("currency", "រូបិយប័ណ្ណ"),
          Map.entry("payment_method", "វិធីទូទាត់"),
          Map.entry("note", "កំណត់ចំណាំ"),
          Map.entry("kind", "ប្រភេទ"),
          Map.entry("returned", "បានសង"),
          Map.entry("waived", "បានលើកលែង"),
          Map.entry("remaining", "នៅសល់"),
          Map.entry("state", "ស្ថានភាព"),
          Map.entry("settlement_date", "ថ្ងៃសងរួច"),
          Map.entry("period", "រយៈពេល"),
          Map.entry("CASH_METHOD", "សាច់ប្រាក់"),
          Map.entry("BANK_TRANSFER", "ផ្ទេរប្រាក់"),
          Map.entry("OTHER", "ផ្សេងទៀត"));

  private String label(String key, boolean km) {
    return km
        ? KM.getOrDefault(key, key)
        : switch (key) {
          case "GIVEN" -> "Given";
          case "RECEIVED" -> "Received";
          case "ORIGINAL_GIFT" -> "Original gift";
          case "RETURN_GIFT" -> "Return gift";
          case "CASH" -> "Cash movements";
          case "CASH_METHOD" -> "Cash";
          case "PERSON" -> "Person statement";
          case "CEREMONY" -> "Ceremony statement";
          case "MONTHLY" -> "Monthly summary";
          case "YEARLY" -> "Yearly summary";
          case "person_name" -> "Person";
          case "gift_date" -> "Gift date";
          case "ceremony_title" -> "Ceremony";
          default -> key.replace('_', ' ');
        };
  }

  @SuppressWarnings("unchecked")
  public byte[] export(Map<String, Object> report, String format) throws IOException {
    var rows = (List<Map<String, Object>>) report.get("rows");
    var cols = (List<String>) report.get("columns");
    boolean km = "km".equals(report.get("locale"));
    var labels = cols.stream().map(c -> label(c, km)).toList();
    var localized = new ArrayList<Map<String, Object>>();
    for (var row : rows) {
      var line = new LinkedHashMap<String, Object>();
      for (String col : cols) {
        Object v = row.get(col);
        if (v != null
            && Set.of("direction", "purpose", "kind", "state", "payment_method").contains(col))
          v = label(v.toString().equals("CASH") ? "CASH_METHOD" : v.toString(), km);
        line.put(label(col, km), v);
      }
      localized.add(line);
    }
    String title = label(report.get("type").toString(), km);
    Filter f = (Filter) report.get("filter");
    var date =
        ((Instant) report.get("generatedAt"))
            .atZone(ZoneId.of("Asia/Phnom_Penh"))
            .toLocalDateTime();
    String metadata =
        label("scope", km)
            + ": "
            + report.get("scope")
            + " · "
            + label("generated", km)
            + ": "
            + date
            + " · "
            + label("count", km)
            + ": "
            + rows.size()
            + " · "
            + label("filters", km)
            + ": "
            + (f.startDate == null ? "—" : f.startDate)
            + " – "
            + (f.endDate == null ? "—" : f.endDate)
            + " · "
            + (f.currency == null ? (km ? "ទាំងអស់" : "All currencies") : f.currency)
            + " · "
            + (f.direction == null ? "" : label(f.direction, km))
            + " · "
            + (f.purpose == null ? "" : label(f.purpose, km))
            + " · "
            + label(report.get("basis").toString(), km);
    var totalParts = new ArrayList<String>();
    var sums = (Map<String, Map<String, BigDecimal>>) report.get("totals");
    sums.forEach(
        (currency, values) ->
            values.forEach((k, v) -> totalParts.add(currency + " " + label(k, km) + ": " + v)));
    String totals = label("totals", km) + ": " + String.join(" · ", totalParts);
    if (format.equals("pdf")) return pdf.render(title, metadata, labels, localized, totals);
    if (format.equals("csv")) {
      var out = new StringBuilder("\ufeff");
      out.append(String.join(",", labels.stream().map(Reporting::csvCell).toList())).append("\r\n");
      for (var row : localized)
        out.append(String.join(",", labels.stream().map(k -> csvCell(row.get(k))).toList()))
            .append("\r\n");
      out.append("\r\n")
          .append(csvCell(title))
          .append(",")
          .append(csvCell(metadata))
          .append("\r\n")
          .append(csvCell(totals))
          .append("\r\n");
      return out.toString().getBytes(StandardCharsets.UTF_8);
    }
    if (format.equals("xlsx")) {
      try (var wb = new XSSFWorkbook();
          var out = new ByteArrayOutputStream()) {
        var sheet = wb.createSheet("Report");
        var header = sheet.createRow(0);
        for (int i = 0; i < labels.size(); i++) header.createCell(i).setCellValue(labels.get(i));
        for (int r = 0; r < localized.size(); r++) {
          var row = sheet.createRow(r + 1);
          for (int c = 0; c < labels.size(); c++) {
            Object v = localized.get(r).get(labels.get(c));
            row.createCell(c).setCellValue(v == null ? "" : v.toString());
          }
        }
        sheet.createFreezePane(0, 1);
        var info = wb.createSheet("Summary");
        info.createRow(0).createCell(0).setCellValue(title);
        info.createRow(1).createCell(0).setCellValue(metadata);
        info.createRow(2).createCell(0).setCellValue(totals);
        wb.write(out);
        return out.toByteArray();
      }
    }
    throw Problem.bad("INVALID_FORMAT");
  }
}
