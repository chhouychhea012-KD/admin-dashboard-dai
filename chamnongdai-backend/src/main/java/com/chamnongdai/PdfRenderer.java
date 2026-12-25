package com.chamnongdai;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class PdfRenderer {
  public record Section(
      String title, List<String> columns, List<Map<String, Object>> rows, String totals) {}

  private final String executable;
  private final boolean noSandbox;
  private final Semaphore slots = new Semaphore(2);

  public PdfRenderer(
      @Value("${app.chromium-path:}") String executable,
      @Value("${app.chromium-no-sandbox:false}") boolean noSandbox) {
    this.executable = executable;
    this.noSandbox = noSandbox;
  }

  private String font(String name) throws IOException {
    try (var in = getClass().getResourceAsStream("/fonts/" + name + ".woff2.b64")) {
      if (in == null) throw new IOException("Missing report font");
      return new String(in.readAllBytes(), StandardCharsets.US_ASCII).trim();
    }
  }

  private String brandLogo() throws IOException {
    try (var in = getClass().getResourceAsStream("/brand-logo.png")) {
      if (in == null) throw new IOException("Missing report logo");
      return Base64.getEncoder().encodeToString(in.readAllBytes());
    }
  }

  public static String escape(Object value) {
    return value == null
        ? ""
        : value
            .toString()
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#39;");
  }

  public byte[] render(
      String title,
      String metadata,
      List<String> columns,
      List<Map<String, Object>> rows,
      String totals,
      List<Section> sections)
      throws IOException {
    if (executable.isBlank()) throw Problem.conflict("PDF_RENDERER_UNAVAILABLE");
    if (!slots.tryAcquire()) throw Problem.conflict("PDF_RENDERER_BUSY");
    Path dir = null;
    Process process = null;
    try {
      dir = Files.createTempDirectory("cnd-report-");
      Path html = dir.resolve("report.html"), pdf = dir.resolve("report.pdf");
      var h =
          new StringBuilder(
              "<!doctype html><html lang=\"km\"><head><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:\"><style>");
      h.append("@font-face{font-family:CND;src:url(data:font/woff2;base64,")
          .append(font("khmer"))
          .append(") format('woff2');unicode-range:U+1780-17FF,U+19E0-19FF,U+200C-200D,U+25CC;}");
      h.append("@font-face{font-family:CND;src:url(data:font/woff2;base64,")
          .append(font("latin"))
          .append(") format('woff2');unicode-range:U+0000-024F,U+2000-206F;}");
      h.append(
          "@page{size:A4 landscape;margin:12mm}body{font-family:CND,sans-serif;font-size:10pt;line-height:1.7;color:#172033}table{border-collapse:collapse;width:100%;table-layout:auto}th,td{border:1px solid #ccd2dc;padding:5px;overflow-wrap:anywhere;text-align:left}thead{display:table-header-group}tr{break-inside:avoid}h1{font-size:18pt}small{color:#455}</style></head><body><img alt=\"ChamNongDai\" style=\"width:160px;height:auto\" src=\"data:image/png;base64,");
      h.append(brandLogo()).append("\"><h1>");
      h.append(escape(title))
          .append("</h1><p>")
          .append(escape(metadata))
          .append("</p><p>")
          .append(escape(totals))
          .append("</p><table><thead><tr>");
      for (String col : columns) h.append("<th>").append(escape(col)).append("</th>");
      h.append("</tr></thead><tbody>");
      for (var row : rows) {
        h.append("<tr>");
        for (String col : columns) h.append("<td>").append(escape(row.get(col))).append("</td>");
        h.append("</tr>");
      }
      h.append("</tbody></table>");
      for (var section : sections) {
        h.append("<h2>")
            .append(escape(section.title()))
            .append("</h2><p>")
            .append(escape(section.totals()))
            .append("</p><table><thead><tr>");
        for (String col : section.columns()) h.append("<th>").append(escape(col)).append("</th>");
        h.append("</tr></thead><tbody>");
        for (var row : section.rows()) {
          h.append("<tr>");
          for (String col : section.columns())
            h.append("<td>").append(escape(row.get(col))).append("</td>");
          h.append("</tr>");
        }
        h.append("</tbody></table>");
      }
      h.append(
          "<p>Designed &amp; developed by DataDropX · https://datadropx.net</p></body></html>");
      Files.writeString(html, h, StandardCharsets.UTF_8);
      var cmd =
          new ArrayList<>(
              List.of(
                  executable,
                  "--headless",
                  "--disable-gpu",
                  "--no-first-run",
                  "--disable-background-networking",
                  "--disable-extensions",
                  "--disable-sync",
                  "--no-default-browser-check",
                  "--host-resolver-rules=MAP * ~NOTFOUND",
                  "--user-data-dir=" + dir.resolve("profile"),
                  "--no-pdf-header-footer",
                  "--print-to-pdf=" + pdf));
      if (noSandbox) cmd.add("--no-sandbox");
      cmd.add(html.toUri().toString());
      process =
          new ProcessBuilder(cmd)
              .redirectErrorStream(true)
              .redirectOutput(ProcessBuilder.Redirect.DISCARD)
              .start();
      if (!process.waitFor(45, TimeUnit.SECONDS) || process.exitValue() != 0 || !Files.exists(pdf))
        throw Problem.conflict("PDF_RENDERER_UNAVAILABLE");
      return Files.readAllBytes(pdf);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IOException(e);
    } finally {
      if (process != null && process.isAlive()) process.destroyForcibly();
      if (dir != null) {
        try (var paths = Files.walk(dir)) {
          for (var p : paths.sorted(Comparator.reverseOrder()).toList())
            try {
              Files.deleteIfExists(p);
            } catch (IOException ignored) {
            }
        }
      }
      slots.release();
    }
  }
}
