package com.chamnongdai;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.DefaultIndexedColorMap;
import org.apache.poi.xssf.usermodel.XSSFColor;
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
          "paper_reference",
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
              "select * from obligation_balances"
                  + w
                  + " and state in ('OPEN','PARTIAL') order by gift_date desc,id",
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
          Map.entry("current outstanding", "ចំនួននៅសល់បច្ចុប្បន្ន"),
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
          Map.entry("paper_reference", "លេខយោងកំណត់ត្រាក្រដាស"),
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
          case "PAYABLE" -> "To return";
          case "RECEIVABLE" -> "To collect";
          case "OPEN" -> "Open";
          case "PARTIAL" -> "Partial";
          case "SETTLED" -> "Settled";
          case "WAIVED" -> "Waived";
          case "CANCELLED" -> "Cancelled";
          case "ORIGINAL_GIFT" -> "Original gift";
          case "RETURN_GIFT" -> "Return gift";
          case "CASH" -> "Cash movements";
          case "CASH_METHOD" -> "Cash";
          case "PERSON" -> "Person statement";
          case "CEREMONY" -> "Ceremony statement";
          case "MONTHLY" -> "Monthly summary";
          case "YEARLY" -> "Yearly summary";
          case "person_name" -> "Person";
          case "reference" -> "Reference";
          case "village" -> "Village";
          case "direction" -> "Direction";
          case "purpose" -> "Purpose";
          case "amount" -> "Amount";
          case "currency" -> "Currency";
          case "payment_method" -> "Payment method";
          case "note" -> "Note";
          case "kind" -> "Contribution type";
          case "state" -> "Status";
          case "expected" -> "Expected";
          case "returned" -> "Returned";
          case "waived" -> "Waived";
          case "remaining" -> "Outstanding";
          case "settlement_date" -> "Settlement date";
          case "period" -> "Period";
          case "net" -> "Net";
          case "reversed" -> "Reversed";
          case "reversal_reason" -> "Reversal reason";
          case "gift_date" -> "Gift date";
          case "ceremony_title" -> "Ceremony";
          case "paper_reference" -> "Paper record reference";
          default -> key.replace('_', ' ');
        };
  }

  private static final Set<String> DATE_COLUMNS = Set.of("gift_date", "settlement_date");
  private static final Set<String> MONEY_COLUMNS =
      Set.of("amount", "expected", "returned", "waived", "remaining", "GIVEN", "RECEIVED", "net");

  private static class WorkbookStyles {
    private static XSSFColor color(int r, int g, int b) {
      return new XSSFColor(new byte[] {(byte) r, (byte) g, (byte) b}, new DefaultIndexedColorMap());
    }

    final CellStyle header,
        title,
        subtitle,
        label,
        text,
        textAlt,
        wrap,
        wrapAlt,
        number,
        numberAlt,
        integer,
        integerAlt,
        date,
        dateAlt;

    WorkbookStyles(XSSFWorkbook wb, boolean km) {
      var normal = wb.createFont();
      normal.setFontName(km ? "Khmer UI" : "Calibri");
      normal.setFontHeightInPoints((short) 11);
      normal.setColor(color(37, 50, 77));
      var bold = wb.createFont();
      bold.setFontName(km ? "Khmer UI" : "Calibri");
      bold.setFontHeightInPoints((short) 11);
      bold.setBold(true);
      bold.setColor(IndexedColors.WHITE.getIndex());
      header = wb.createCellStyle();
      header.setFont(bold);
      ((org.apache.poi.xssf.usermodel.XSSFCellStyle) header)
          .setFillForegroundColor(color(36, 49, 92));
      header.setFillPattern(FillPatternType.SOLID_FOREGROUND);
      header.setVerticalAlignment(VerticalAlignment.CENTER);
      header.setWrapText(true);
      title = wb.createCellStyle();
      title.cloneStyleFrom(header);
      var large = wb.createFont();
      large.setFontName(km ? "Khmer UI" : "Calibri");
      large.setFontHeightInPoints((short) 16);
      large.setBold(true);
      large.setColor(IndexedColors.WHITE.getIndex());
      title.setFont(large);
      subtitle = wb.createCellStyle();
      subtitle.setFont(normal);
      ((org.apache.poi.xssf.usermodel.XSSFCellStyle) subtitle)
          .setFillForegroundColor(color(241, 244, 250));
      subtitle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
      subtitle.setWrapText(true);
      subtitle.setVerticalAlignment(VerticalAlignment.CENTER);
      label = wb.createCellStyle();
      label.cloneStyleFrom(subtitle);
      var labelFont = wb.createFont();
      labelFont.setFontName(km ? "Khmer UI" : "Calibri");
      labelFont.setBold(true);
      label.setFont(labelFont);
      text = base(wb, normal, false);
      textAlt = base(wb, normal, true);
      wrap = wb.createCellStyle();
      wrap.cloneStyleFrom(text);
      wrap.setWrapText(true);
      wrapAlt = wb.createCellStyle();
      wrapAlt.cloneStyleFrom(textAlt);
      wrapAlt.setWrapText(true);
      var fmt = wb.createDataFormat();
      number = numeric(wb, text, fmt.getFormat("#,##0.00"));
      numberAlt = numeric(wb, textAlt, fmt.getFormat("#,##0.00"));
      integer = numeric(wb, text, fmt.getFormat("#,##0"));
      integerAlt = numeric(wb, textAlt, fmt.getFormat("#,##0"));
      date = numeric(wb, text, fmt.getFormat("dd mmm yyyy"));
      dateAlt = numeric(wb, textAlt, fmt.getFormat("dd mmm yyyy"));
    }

    private static CellStyle base(XSSFWorkbook wb, Font font, boolean alternate) {
      var style = wb.createCellStyle();
      style.setFont(font);
      style.setVerticalAlignment(VerticalAlignment.CENTER);
      style.setBorderBottom(BorderStyle.THIN);
      style.setBottomBorderColor(IndexedColors.GREY_25_PERCENT.getIndex());
      if (alternate) {
        style.setFillForegroundColor(color(246, 248, 252));
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
      }
      return style;
    }

    private static CellStyle numeric(XSSFWorkbook wb, CellStyle base, short format) {
      var style = wb.createCellStyle();
      style.cloneStyleFrom(base);
      style.setDataFormat(format);
      return style;
    }
  }

  private static int displayWidth(String value) {
    int width = 0;
    for (int cp : value.codePoints().toArray()) {
      int type = Character.getType(cp);
      if (type == Character.NON_SPACING_MARK || type == Character.COMBINING_SPACING_MARK) continue;
      width += cp >= 0x1780 && cp <= 0x17ff ? 2 : 1;
    }
    return width;
  }

  private void writeTable(
      Sheet sheet,
      List<String> keys,
      List<String> headings,
      List<Map<String, Object>> rows,
      WorkbookStyles styles,
      boolean km) {
    int[] widths = new int[keys.size()];
    for (int c = 0; c < keys.size(); c++) {
      String key = keys.get(c);
      int max =
          switch (key) {
            case "note", "reversal_reason" -> 52;
            case "person_name", "ceremony_title", "paper_reference", "village" -> 36;
            case "reference" -> 27;
            default -> 26;
          };
      int width = displayWidth(headings.get(c)) + 4;
      for (var row : rows) {
        Object value = row.get(headings.get(c));
        if (value != null)
          for (String line : value.toString().split("\\R", -1))
            width = Math.max(width, displayWidth(line) + 3);
      }
      widths[c] = Math.max(14, Math.min(max, width));
      sheet.setColumnWidth(c, widths[c] * 256);
    }
    var header = sheet.createRow(0);
    header.setHeightInPoints(34);
    for (int c = 0; c < headings.size(); c++) {
      var cell = header.createCell(c);
      cell.setCellValue(headings.get(c));
      cell.setCellStyle(styles.header);
    }
    for (int r = 0; r < rows.size(); r++) {
      var row = sheet.createRow(r + 1);
      boolean alt = r % 2 == 1;
      int lines = 1;
      for (int c = 0; c < keys.size(); c++) {
        String key = keys.get(c);
        Object value = rows.get(r).get(headings.get(c));
        var cell = row.createCell(c);
        if (value != null && DATE_COLUMNS.contains(key)) {
          cell.setCellValue(LocalDate.parse(value.toString().substring(0, 10)));
          cell.setCellStyle(alt ? styles.dateAlt : styles.date);
        } else if (value instanceof Number number) {
          cell.setCellValue(number.doubleValue());
          boolean decimals =
              MONEY_COLUMNS.contains(key) && !"KHR".equals(rows.get(r).get(label("currency", km)));
          cell.setCellStyle(
              decimals
                  ? (alt ? styles.numberAlt : styles.number)
                  : (alt ? styles.integerAlt : styles.integer));
        } else if (value instanceof Boolean bool) {
          cell.setCellValue(bool);
          cell.setCellStyle(alt ? styles.textAlt : styles.text);
        } else {
          String text = value == null ? "" : value.toString();
          cell.setCellValue(text);
          cell.setCellStyle(alt ? styles.wrapAlt : styles.wrap);
          lines = Math.max(lines, (displayWidth(text) + widths[c] - 1) / widths[c]);
        }
      }
      row.setHeightInPoints(Math.min(100, 22 + 15 * (lines - 1)));
    }
    sheet.createFreezePane(0, 1);
    sheet.setAutoFilter(new CellRangeAddress(0, rows.size(), 0, keys.size() - 1));
    sheet.setDisplayGridlines(false);
    sheet.setPrintGridlines(false);
    sheet.getPrintSetup().setLandscape(true);
    sheet.getPrintSetup().setFitWidth((short) 1);
    sheet.getPrintSetup().setFitHeight((short) 0);
    sheet.setFitToPage(true);
    sheet.setRepeatingRows(new CellRangeAddress(0, 0, -1, -1));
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
    var sections = new ArrayList<PdfRenderer.Section>();
    if (report.containsKey("currentObligations")) {
      var obligations = (List<Map<String, Object>>) report.get("currentObligations");
      var obligationCols = OBL_COLS;
      var headings = obligationCols.stream().map(c -> label(c, km)).toList();
      var lines = new ArrayList<Map<String, Object>>();
      var remaining = new TreeMap<String, BigDecimal>();
      for (var row : obligations) {
        var line = new LinkedHashMap<String, Object>();
        for (String col : obligationCols) {
          Object value = row.get(col);
          if (value != null && Set.of("kind", "state").contains(col))
            value = label(value.toString(), km);
          line.put(label(col, km), value);
        }
        lines.add(line);
        remaining.merge(
            row.get("currency").toString(), (BigDecimal) row.get("remaining"), BigDecimal::add);
      }
      var balances =
          remaining.entrySet().stream().map(e -> e.getKey() + " " + e.getValue()).toList();
      sections.add(
          new PdfRenderer.Section(
              label("current outstanding", km), headings, lines, String.join(" · ", balances)));
    }
    if (format.equals("pdf"))
      return pdf.render(title, metadata, labels, localized, totals, sections);
    if (format.equals("csv")) {
      var out = new StringBuilder("\ufeff");
      out.append(String.join(",", labels.stream().map(Reporting::csvCell).toList())).append("\r\n");
      for (var row : localized)
        out.append(String.join(",", labels.stream().map(k -> csvCell(row.get(k))).toList()))
            .append("\r\n");
      return out.toString().getBytes(StandardCharsets.UTF_8);
    }
    if (format.equals("xlsx")) {
      try (var wb = new XSSFWorkbook();
          var out = new ByteArrayOutputStream()) {
        var styles = new WorkbookStyles(wb, km);
        var sheet = wb.createSheet("Report");
        writeTable(sheet, cols, labels, localized, styles, km);
        wb.setActiveSheet(0);
        var info = wb.createSheet("Summary");
        info.setDisplayGridlines(false);
        info.setColumnWidth(0, 22 * 256);
        info.setColumnWidth(1, 30 * 256);
        info.setColumnWidth(2, 22 * 256);
        info.setColumnWidth(3, 18 * 256);
        var titleCell = info.createRow(0).createCell(0);
        titleCell.setCellValue(title);
        titleCell.setCellStyle(styles.title);
        info.getRow(0).setHeightInPoints(36);
        info.addMergedRegion(new CellRangeAddress(0, 0, 0, 3));
        var metaCell = info.createRow(1).createCell(0);
        metaCell.setCellValue(metadata);
        metaCell.setCellStyle(styles.subtitle);
        info.getRow(1).setHeightInPoints(60);
        info.addMergedRegion(new CellRangeAddress(1, 1, 0, 3));
        var countRow = info.createRow(3);
        countRow.createCell(0).setCellValue(label("count", km));
        countRow.getCell(0).setCellStyle(styles.label);
        countRow.createCell(1).setCellValue(rows.size());
        countRow.getCell(1).setCellStyle(styles.integer);
        var sumHeader = info.createRow(5);
        for (int i = 0; i < 3; i++) {
          var cell = sumHeader.createCell(i);
          cell.setCellValue(
              i == 0
                  ? label("currency", km)
                  : i == 1 ? (km ? "មាត្រដ្ឋាន" : "Metric") : (km ? "សរុប" : "Total"));
          cell.setCellStyle(styles.header);
        }
        sumHeader.setHeightInPoints(28);
        int index = 6;
        for (String currency : new TreeSet<>(sums.keySet())) {
          for (String metric : new TreeSet<>(sums.get(currency).keySet())) {
            var row = info.createRow(index++);
            var style = (index % 2 == 0) ? styles.text : styles.textAlt;
            row.createCell(0).setCellValue(currency);
            row.createCell(1).setCellValue(label(metric, km));
            row.createCell(2).setCellValue(sums.get(currency).get(metric).doubleValue());
            row.getCell(0).setCellStyle(style);
            row.getCell(1).setCellStyle(style);
            row.getCell(2).setCellStyle(currency.equals("KHR") ? styles.integer : styles.number);
            row.setHeightInPoints(23);
          }
        }
        info.createFreezePane(0, 6);
        int sectionIndex = 0;
        for (var section : sections) {
          var detail =
              wb.createSheet(sectionIndex++ == 0 ? "Outstanding" : "Detail " + sectionIndex);
          // Section rows use localized headings as keys.
          var sectionKeys =
              section.columns().stream()
                  .map(
                      heading ->
                          OBL_COLS.stream()
                              .filter(k -> label(k, km).equals(heading))
                              .findFirst()
                              .orElse(heading))
                  .toList();
          writeTable(detail, sectionKeys, section.columns(), section.rows(), styles, km);
          var sectionRow = info.createRow(index + 2);
          sectionRow.createCell(0).setCellValue(section.title() + ": " + section.totals());
          sectionRow.getCell(0).setCellStyle(styles.subtitle);
          info.addMergedRegion(new CellRangeAddress(index + 2, index + 2, 0, 3));
        }
        wb.write(out);
        return out.toByteArray();
      }
    }
    throw Problem.bad("INVALID_FORMAT");
  }
}
