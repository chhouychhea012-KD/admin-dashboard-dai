package com.chamnongdai;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.*;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class LedgerIntegrationTest {
  @Container static PostgreSQLContainer<?> pg = new PostgreSQLContainer<>("postgres:16-alpine");

  @DynamicPropertySource
  static void props(DynamicPropertyRegistry r) {
    r.add("spring.datasource.url", pg::getJdbcUrl);
    r.add("spring.datasource.username", pg::getUsername);
    r.add("spring.datasource.password", pg::getPassword);
    r.add("app.bootstrap-email", () -> "test-admin@example.test");
    r.add("app.bootstrap-secret", () -> "test-only-password-123");
    if (System.getenv("CND_TEST_CHROMIUM") != null)
      r.add("app.chromium-path", () -> System.getenv("CND_TEST_CHROMIUM"));
  }

  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired org.springframework.jdbc.core.JdbcTemplate db;
  static MockHttpSession admin;

  @BeforeEach
  void setup() throws Exception {
    if (admin == null) admin = login();
  }

  MockHttpSession login() throws Exception {
    var initial =
        mvc.perform(
                post("/api/v1/auth/login")
                    .with(csrf())
                    .characterEncoding("UTF-8")
                    .contentType("application/json")
                    .content(
                        "{\"email\":\"test-admin@example.test\",\"password\":\"test-only-password-123\"}"))
            .andExpect(status().isOk())
            .andReturn();
    var temp = (MockHttpSession) initial.getRequest().getSession(false);
    mvc.perform(
            post("/api/v1/auth/change-password")
                .session(temp)
                .with(csrf())
                .characterEncoding("UTF-8")
                .contentType("application/json")
                .content(
                    "{\"currentPassword\":\"test-only-password-123\",\"newPassword\":\"test-changed-password-456\"}"))
        .andExpect(status().isOk());
    var r =
        mvc.perform(
                post("/api/v1/auth/login")
                    .with(csrf())
                    .characterEncoding("UTF-8")
                    .contentType("application/json")
                    .content(
                        "{\"email\":\"test-admin@example.test\",\"password\":\"test-changed-password-456\"}"))
            .andExpect(status().isOk())
            .andReturn();
    return (MockHttpSession) r.getRequest().getSession(false);
  }

  String postJson(String path, MockHttpSession session, Object body, String key) throws Exception {
    var req =
        post("/api/v1" + path)
            .session(session)
            .with(csrf())
            .characterEncoding("UTF-8")
            .contentType("application/json")
            .content(json.writeValueAsString(body));
    if (key != null) req.header("Idempotency-Key", key);
    return mvc.perform(req)
        .andExpect(status().isOk())
        .andReturn()
        .getResponse()
        .getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
  }

  @Test
  void authenticationAndLedger() throws Exception {
    mvc.perform(get("/api/v1/people")).andExpect(status().isUnauthorized());
    mvc.perform(
            post("/api/v1/auth/login")
                .characterEncoding("UTF-8")
                .contentType("application/json")
                .content("{}"))
        .andExpect(status().isForbidden());
    var session = admin;
    String person =
        postJson("/people", session, Map.of("fullName", "សុភា", "village", "ភ្នំពេញ"), null);
    String pid = json.readTree(person).get("id").asText();
    var gift = new HashMap<String, Object>();
    gift.put("personId", pid);
    gift.put("giftDate", Store.today().toString());
    gift.put("direction", "GIVEN");
    gift.put("amount", "100");
    gift.put("currency", "USD");
    gift.put("expectReturn", true);
    String key = UUID.randomUUID().toString();
    String first = postJson("/gifts", session, gift, key);
    Assertions.assertEquals(
        json.readTree(first).get("id"),
        json.readTree(postJson("/gifts", session, gift, key)).get("id"));
    var list =
        mvc.perform(get("/api/v1/obligations").session(session).param("kind", "RECEIVABLE"))
            .andExpect(status().isOk())
            .andReturn();
    var ob =
        json.readTree(
                list.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8))
            .get("items")
            .get(0);
    Assertions.assertEquals("100.00", ob.get("remaining").asText());
    String id = ob.get("id").asText();
    postJson(
        "/obligations/" + id + "/returns",
        session,
        Map.of("giftDate", Store.today().toString(), "amount", "40", "version", 0),
        UUID.randomUUID().toString());
    var partial =
        mvc.perform(get("/api/v1/obligations/" + id).session(session))
            .andExpect(status().isOk())
            .andReturn();
    var data =
        json.readTree(
            partial.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
    Assertions.assertEquals("PARTIAL", data.get("state").asText());
    Assertions.assertEquals("60.00", data.get("remaining").asText());
    postJson(
        "/obligations/" + id + "/returns",
        session,
        Map.of("giftDate", Store.today().toString(), "amount", "60", "version", 1),
        UUID.randomUUID().toString());
    var settled = mvc.perform(get("/api/v1/obligations/" + id).session(session)).andReturn();
    Assertions.assertEquals(
        "SETTLED",
        json.readTree(
                settled.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8))
            .get("state")
            .asText());
  }

  @Test
  void invalidMoney() {
    Assertions.assertThrows(Problem.class, () -> Ledger.money("1.001", "USD"));
    Assertions.assertThrows(Problem.class, () -> Ledger.money("1.5", "KHR"));
    Assertions.assertThrows(Problem.class, () -> Ledger.money("-1", "USD"));
    Assertions.assertEquals("100", Ledger.money("១០០", "KHR").toString());
  }

  record User(String id, String email, String password, MockHttpSession session) {}

  MockHttpSession signIn(String email, String password) throws Exception {
    var r =
        mvc.perform(
                post("/api/v1/auth/login")
                    .with(csrf())
                    .characterEncoding("UTF-8")
                    .contentType("application/json")
                    .content(json.writeValueAsString(Map.of("email", email, "password", password))))
            .andExpect(status().isOk())
            .andReturn();
    return (MockHttpSession) r.getRequest().getSession(false);
  }

  User user(String role) throws Exception {
    String email = UUID.randomUUID() + "@example.test";
    var created =
        json.readTree(
            postJson(
                "/users", admin, Map.of("name", "Test user", "email", email, "role", role), null));
    String id = created.get("account").get("id").asText(),
        temp = created.get("temporaryPassword").asText();
    var restricted = signIn(email, temp);
    mvc.perform(get("/api/v1/people").session(restricted)).andExpect(status().isForbidden());
    String password = "test-only-new-password-789";
    postJson(
        "/auth/change-password",
        restricted,
        Map.of("currentPassword", temp, "newPassword", password),
        null);
    return new User(id, email, password, signIn(email, password));
  }

  com.fasterxml.jackson.databind.JsonNode getJson(String path, MockHttpSession session)
      throws Exception {
    var r =
        mvc.perform(get("/api/v1" + path).session(session)).andExpect(status().isOk()).andReturn();
    return json.readTree(
        r.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
  }

  String person(MockHttpSession session, String name, String village) throws Exception {
    return json.readTree(
            postJson("/people", session, Map.of("fullName", name, "village", village), null))
        .get("id")
        .asText();
  }

  Map<String, Object> gift(
      String person, String direction, String amount, String currency, boolean expect) {
    var g = new HashMap<String, Object>();
    g.put("personId", person);
    g.put("giftDate", Store.today().toString());
    g.put("direction", direction);
    g.put("amount", amount);
    g.put("currency", currency);
    g.put("expectReturn", expect);
    return g;
  }

  int postStatus(String path, MockHttpSession session, Object body, String key) throws Exception {
    var req =
        post("/api/v1" + path)
            .session(session)
            .with(csrf())
            .contentType("application/json")
            .content(json.writeValueAsString(body));
    if (key != null) req.header("Idempotency-Key", key);
    return mvc.perform(req).andReturn().getResponse().getStatus();
  }

  @Test
  void accessAndDirectoryIsolation() throws Exception {
    var a = user("USER");
    var b = user("USER");
    mvc.perform(get("/api/v1/users").session(a.session)).andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/roles").session(a.session)).andExpect(status().isForbidden());
    mvc.perform(
            post("/api/v1/people").session(a.session).contentType("application/json").content("{}"))
        .andExpect(status().isForbidden());
    String p = person(a.session, "សុភា", "ភ្នំពេញ");
    String other = person(a.session, "សុភា", "កណ្ដាល");
    Assertions.assertNotEquals(p, other);
    Assertions.assertEquals(
        409,
        postStatus("/people", a.session, Map.of("fullName", "សុភា", "village", "ភ្នំពេញ"), null));
    postJson(
        "/people",
        a.session,
        Map.of("fullName", "សុភា", "village", "ភ្នំពេញ", "confirmDuplicate", true),
        null);
    mvc.perform(get("/api/v1/people").session(a.session).param("q", "សុភា"))
        .andExpect(status().isOk());
    mvc.perform(get("/api/v1/people/" + p).session(b.session)).andExpect(status().isNotFound());
    Assertions.assertEquals(
        404,
        postStatus(
            "/gifts",
            b.session,
            gift(p, "GIVEN", "10", "USD", true),
            UUID.randomUUID().toString()));
    Assertions.assertEquals(
        404,
        mvc.perform(
                get("/api/v1/reports/preview")
                    .session(b.session)
                    .param("type", "PERSON")
                    .param("personId", p))
            .andReturn()
            .getResponse()
            .getStatus());
    Assertions.assertEquals(0, getJson("/gifts", b.session).get("totalElements").asInt());
  }

  @Test
  void ledgerReconciliationAndReversals() throws Exception {
    var u = user("USER");
    var s = u.session;
    String p = person(s, "Dara", "Village"), q = person(s, "Sopha", "Village");
    String original =
        json.readTree(
                postJson(
                    "/gifts",
                    s,
                    gift(p, "GIVEN", "100", "USD", true),
                    UUID.randomUUID().toString()))
            .get("id")
            .asText();
    postJson("/gifts", s, gift(q, "RECEIVED", "50", "USD", true), UUID.randomUUID().toString());
    postJson("/gifts", s, gift(p, "GIVEN", "20", "USD", false), UUID.randomUUID().toString());
    postJson("/gifts", s, gift(p, "GIVEN", "100000", "KHR", false), UUID.randomUUID().toString());
    var receivable = getJson("/obligations?kind=RECEIVABLE", s).get("items").get(0);
    var payable = getJson("/obligations?kind=PAYABLE", s).get("items").get(0);
    String r = receivable.get("id").asText(),
        w = payable.get("id").asText(),
        date = Store.today().toString();
    String ret =
        json.readTree(
                postJson(
                    "/obligations/" + r + "/returns",
                    s,
                    Map.of("giftDate", date, "amount", "40", "version", 0),
                    UUID.randomUUID().toString()))
            .get("id")
            .asText();
    Assertions.assertEquals("60.00", getJson("/obligations/" + r, s).get("remaining").asText());
    Assertions.assertEquals(
        409, postStatus("/gifts/" + original + "/reverse", s, Map.of("reason", "test"), null));
    Assertions.assertEquals(
        400,
        postStatus(
            "/obligations/" + r + "/returns",
            s,
            Map.of("giftDate", date, "amount", "61", "version", 1),
            UUID.randomUUID().toString()));
    String last =
        json.readTree(
                postJson(
                    "/obligations/" + r + "/returns",
                    s,
                    Map.of("giftDate", date, "amount", "60", "version", 1),
                    UUID.randomUUID().toString()))
            .get("id")
            .asText();
    Assertions.assertEquals("SETTLED", getJson("/obligations/" + r, s).get("state").asText());
    postJson(
        "/obligations/" + w + "/returns",
        s,
        Map.of("giftDate", date, "amount", "50", "version", 0),
        UUID.randomUUID().toString());
    postJson("/gifts/" + last + "/reverse", s, Map.of("reason", "test reversal"), null);
    var reopened = getJson("/obligations/" + r, s);
    Assertions.assertEquals("PARTIAL", reopened.get("state").asText());
    Assertions.assertEquals("60.00", reopened.get("remaining").asText());
    postJson(
        "/obligations/" + r + "/waive", s, Map.of("reason", "test waiver", "version", 3), null);
    Assertions.assertEquals("WAIVED", getJson("/obligations/" + r, s).get("state").asText());
    var history = getJson("/obligations/" + r + "/history", s);
    String waiver = "";
    for (var e : history)
      if (e.get("event").asText().equals("WAIVER")) waiver = e.get("id").asText();
    Assertions.assertFalse(waiver.isEmpty());
    postJson("/waivers/" + waiver + "/reverse", s, Map.of("reason", "test undo"), null);
    Assertions.assertEquals("PARTIAL", getJson("/obligations/" + r, s).get("state").asText());
    var summary = getJson("/dashboard/summary", s);
    Assertions.assertEquals(
        2,
        summary.get("cash").findValues("currency").stream()
            .map(n -> n.asText())
            .distinct()
            .count());
    Assertions.assertTrue(getJson("/dashboard/trend", s).size() > 0);
    Assertions.assertEquals(
        409, postStatus("/people/" + p + "/archive?version=0", s, Map.of(), null));
  }

  @Test
  void validationAndIdempotency() throws Exception {
    var u = user("USER");
    var s = u.session;
    String p = person(s, "Person", "Village");
    for (String amount : List.of("0", "-1", "1.001"))
      Assertions.assertEquals(
          400,
          postStatus(
              "/gifts", s, gift(p, "GIVEN", amount, "USD", true), UUID.randomUUID().toString()));
    Assertions.assertEquals(
        400,
        postStatus(
            "/gifts", s, gift(p, "GIVEN", "1.5", "KHR", true), UUID.randomUUID().toString()));
    var future = gift(p, "GIVEN", "10", "USD", true);
    future.put("giftDate", Store.today().plusDays(1).toString());
    Assertions.assertEquals(400, postStatus("/gifts", s, future, UUID.randomUUID().toString()));
    var g = gift(p, "GIVEN", "10", "USD", true);
    String key = UUID.randomUUID().toString();
    String first = postJson("/gifts", s, g, key);
    Assertions.assertEquals(
        json.readTree(first).get("id"), json.readTree(postJson("/gifts", s, g, key)).get("id"));
    g.put("amount", "11");
    Assertions.assertEquals(409, postStatus("/gifts", s, g, key));
    g.put("amount", "10");
    Assertions.assertEquals(409, postStatus("/gifts", s, g, UUID.randomUUID().toString()));
    String oid = getJson("/obligations", s).get("items").get(0).get("id").asText();
    Assertions.assertEquals(
        400,
        postStatus(
            "/obligations/" + oid + "/returns",
            s,
            Map.of(
                "giftDate",
                Store.today().toString(),
                "amount",
                "1",
                "version",
                0,
                "currency",
                "KHR"),
            UUID.randomUUID().toString()));
  }

  @Test
  void correctionAndArchive() throws Exception {
    var u = user("USER");
    var s = u.session;
    String p = person(s, "Archive", "Village");
    String id =
        json.readTree(
                postJson(
                    "/gifts", s, gift(p, "GIVEN", "10", "USD", true), UUID.randomUUID().toString()))
            .get("id")
            .asText();
    var replacement = gift(p, "GIVEN", "0", "USD", true);
    Assertions.assertEquals(
        400,
        postStatus(
            "/gifts/" + id + "/correct",
            s,
            Map.of("reason", "fix", "replacement", replacement),
            UUID.randomUUID().toString()));
    Assertions.assertFalse(getJson("/gifts/" + id, s).get("reversed").asBoolean());
    replacement.put("amount", "12");
    postJson(
        "/gifts/" + id + "/correct",
        s,
        Map.of("reason", "fix", "replacement", replacement),
        UUID.randomUUID().toString());
    Assertions.assertTrue(getJson("/gifts/" + id, s).get("reversed").asBoolean());
    var o = getJson("/obligations?kind=RECEIVABLE", s).get("items").get(0);
    postJson(
        "/gifts/" + o.get("original_id").asText() + "/reverse",
        s,
        Map.of("reason", "cancel"),
        null);
    postJson("/people/" + p + "/archive?version=0", s, Map.of(), null);
    Assertions.assertEquals(0, getJson("/people", s).get("totalElements").asInt());
    Assertions.assertEquals(1, getJson("/people?archived=true", s).get("totalElements").asInt());
    postJson("/people/" + p + "/restore?version=1", s, Map.of(), null);
  }

  @Test
  void reportsAndExports() throws Exception {
    var u = user("USER");
    var s = u.session;
    String p = person(s, "=FORMULA(1)", "ភ្នំពេញ");
    for (int i = 1; i <= 23; i++)
      postJson(
          "/gifts",
          s,
          gift(p, "GIVEN", String.valueOf(i), "USD", false),
          UUID.randomUUID().toString());
    Assertions.assertEquals(23, getJson("/reports/preview?type=CASH", s).get("count").asInt());
    var csv =
        mvc.perform(
                get("/api/v1/reports/export")
                    .session(s)
                    .param("type", "CASH")
                    .param("format", "csv"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsByteArray();
    String text = new String(csv, java.nio.charset.StandardCharsets.UTF_8);
    Assertions.assertTrue(text.startsWith("\ufeff"));
    Assertions.assertTrue(text.contains("'=FORMULA"));
    var xlsx =
        mvc.perform(
                get("/api/v1/reports/export")
                    .session(s)
                    .param("type", "CASH")
                    .param("format", "xlsx"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsByteArray();
    try (var wb =
        org.apache.poi.ss.usermodel.WorkbookFactory.create(
            new java.io.ByteArrayInputStream(xlsx))) {
      Assertions.assertEquals(24, wb.getSheetAt(0).getPhysicalNumberOfRows());
    }
    var preview = getJson("/reports/preview?type=MONTHLY", s);
    Assertions.assertEquals(1, preview.get("count").asInt());
    mvc.perform(get("/api/v1/gifts").session(s).param("size", "101"))
        .andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/gifts").session(s).param("sort", "drop table"))
        .andExpect(status().isBadRequest());
  }

  @Test
  void concurrentReturnsAndRetries() throws Exception {
    var u = user("USER");
    var s = u.session;
    String p = person(s, "Concurrent", "Village");
    String key = UUID.randomUUID().toString();
    var g = gift(p, "GIVEN", "100", "USD", true);
    try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      var a = pool.submit(() -> postStatus("/gifts", s, g, key));
      var b = pool.submit(() -> postStatus("/gifts", s, g, key));
      Assertions.assertEquals(200, a.get());
      Assertions.assertEquals(200, b.get());
      String id = getJson("/obligations", s).get("items").get(0).get("id").asText();
      var body = Map.of("giftDate", Store.today().toString(), "amount", "100", "version", 0);
      var c =
          pool.submit(
              () ->
                  postStatus(
                      "/obligations/" + id + "/returns", s, body, UUID.randomUUID().toString()));
      var d =
          pool.submit(
              () ->
                  postStatus(
                      "/obligations/" + id + "/returns", s, body, UUID.randomUUID().toString()));
      var codes = List.of(c.get(), d.get());
      Assertions.assertTrue(codes.contains(200));
      Assertions.assertTrue(codes.contains(409));
      Assertions.assertEquals("0.00", getJson("/obligations/" + id, s).get("remaining").asText());
    }
  }

  @Test
  void accountRevocationAndReauthentication() throws Exception {
    admin.removeAttribute("reauthAt");
    var u = user("USER");
    String path = "/users/" + u.id;
    var account = getJson(path, admin);
    var patch =
        Map.of(
            "name",
            "Test user",
            "email",
            u.email,
            "role",
            "USER",
            "active",
            false,
            "reason",
            "test disable",
            "version",
            account.get("version").asLong());
    mvc.perform(
            patch("/api/v1" + path)
                .session(admin)
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(patch)))
        .andExpect(status().isForbidden());
    postJson("/auth/reauthenticate", admin, Map.of("password", "test-changed-password-456"), null);
    mvc.perform(
            patch("/api/v1" + path)
                .session(admin)
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(patch)))
        .andExpect(status().isOk());
    mvc.perform(get("/api/v1/people").session(u.session)).andExpect(status().isUnauthorized());
    mvc.perform(
            post("/api/v1/auth/login")
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(Map.of("email", u.email, "password", u.password))))
        .andExpect(status().isUnauthorized());
    var self = getJson("/profile", admin);
    var selfChange =
        Map.of(
            "name",
            self.get("name").asText(),
            "email",
            self.get("email").asText(),
            "role",
            "USER",
            "active",
            true,
            "reason",
            "test",
            "version",
            self.get("version").asLong());
    mvc.perform(
            patch("/api/v1/users/" + self.get("id").asText())
                .session(admin)
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(selfChange)))
        .andExpect(status().isConflict());
  }

  @Test
  void logoutAndPrivateActivity() throws Exception {
    var a = user("USER");
    var b = user("USER");
    String p = person(a.session, "Private", "Village");
    Assertions.assertTrue(getJson("/my-activity", a.session).get("totalElements").asInt() > 0);
    mvc.perform(get("/api/v1/audit").session(a.session)).andExpect(status().isForbidden());
    var rows = getJson("/my-activity", b.session).get("items");
    for (var row : rows) Assertions.assertNotEquals(p, row.path("entity_id").asText());
    postJson("/auth/logout", a.session, Map.of(), null);
    Assertions.assertTrue(a.session.isInvalid());
  }

  @Test
  void correctReturnAndReportRevision() throws Exception {
    var u = user("USER");
    var session = u.session;
    String person = person(session, "Correction", "Village");
    postJson(
        "/gifts",
        session,
        gift(person, "RECEIVED", "50", "USD", true),
        UUID.randomUUID().toString());
    var obligation = getJson("/obligations", session).get("items").get(0);
    String oid = obligation.get("id").asText();
    String ret =
        json.readTree(
                postJson(
                    "/obligations/" + oid + "/returns",
                    session,
                    Map.of("giftDate", Store.today().toString(), "amount", "20", "version", 0),
                    UUID.randomUUID().toString()))
            .get("id")
            .asText();
    var preview = getJson("/reports/preview?type=CASH", session);
    var replacement = Map.of("giftDate", Store.today().toString(), "amount", "25", "version", 1);
    postJson(
        "/gifts/" + ret + "/correct-return",
        session,
        Map.of("reason", "Amount correction", "replacement", replacement),
        UUID.randomUUID().toString());
    Assertions.assertEquals(
        "25.00", getJson("/obligations/" + oid, session).get("remaining").asText());
    mvc.perform(
            get("/api/v1/reports/export")
                .session(session)
                .param("type", "CASH")
                .param("format", "csv")
                .param("revision", preview.get("revision").asText()))
        .andExpect(status().isConflict());
  }

  @Test
  void khmerPdfEmbedsTheKhmerFont() throws Exception {
    Assumptions.assumeTrue(
        System.getenv("CND_TEST_CHROMIUM") != null,
        "Set CND_TEST_CHROMIUM to verify PDF rendering");
    var u = user("USER");
    String person = person(u.session, "សុភា", "ភ្នំពេញ");
    postJson(
        "/gifts",
        u.session,
        gift(person, "GIVEN", "100", "USD", false),
        UUID.randomUUID().toString());
    byte[] bytes =
        mvc.perform(
                get("/api/v1/reports/export")
                    .session(u.session)
                    .param("type", "CASH")
                    .param("format", "pdf"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsByteArray();
    String pdf = new String(bytes, java.nio.charset.StandardCharsets.ISO_8859_1);
    Assertions.assertTrue(pdf.startsWith("%PDF"));
    Assertions.assertTrue(pdf.contains("NotoSansKhmer"), "Khmer font must be embedded");
    Assertions.assertTrue(pdf.contains("/FontFile"), "PDF must embed its font");
  }

  @Test
  void reportReversalHistoryAndDirectoryFilters() throws Exception {
    var u = user("USER");
    String p = person(u.session, "សុភា Search", "ភ្នំពេញ");
    var created =
        json.readTree(
            postJson(
                "/gifts",
                u.session,
                gift(p, "GIVEN", "100", "USD", false),
                UUID.randomUUID().toString()));
    postJson(
        "/gifts/" + created.get("id").asText() + "/reverse",
        u.session,
        Map.of("reason", "Duplicate entry"),
        null);
    var normal = getJson("/reports/preview?type=CASH", u.session);
    var history = getJson("/reports/preview?type=CASH&includeReversed=true", u.session);
    Assertions.assertEquals(0, normal.get("count").asInt());
    Assertions.assertEquals(1, history.get("count").asInt());
    Assertions.assertTrue(history.get("rows").get(0).get("reversed").asBoolean());
    Assertions.assertEquals(0, history.get("totals").size());
    Assertions.assertEquals(1, getJson("/people?q=Search", u.session).get("totalElements").asInt());
    postJson(
        "/ceremonies",
        u.session,
        Map.of(
            "title",
            "Wedding",
            "type",
            "OTHER_WEDDING",
            "hostName",
            "Dara",
            "location",
            "Kandal",
            "ceremonyDate",
            Store.today().toString()),
        null);
    Assertions.assertEquals(
        1,
        getJson("/ceremonies?q=Kandal&type=OTHER_WEDDING", u.session).get("totalElements").asInt());
    Assertions.assertEquals(
        0, getJson("/ceremonies?q=Kandal&type=MY_WEDDING", u.session).get("totalElements").asInt());
    Assertions.assertTrue(
        getJson("/my-activity?type=PERSON", u.session).get("totalElements").asInt() > 0);
  }

  @Test
  void accountFiltersAndSessionRotation() throws Exception {
    var u = user("USER");
    var filtered = getJson("/users?role=USER&active=true&q=" + u.email, admin);
    Assertions.assertEquals(1, filtered.get("totalElements").asInt());
    var initial = new MockHttpSession();
    String before = initial.getId();
    var r =
        mvc.perform(
                post("/api/v1/auth/login")
                    .session(initial)
                    .with(csrf())
                    .contentType("application/json")
                    .content(
                        json.writeValueAsString(Map.of("email", u.email, "password", u.password))))
            .andExpect(status().isOk())
            .andReturn();
    var after = (MockHttpSession) r.getRequest().getSession(false);
    Assertions.assertNotEquals(before, after.getId());
    Assertions.assertTrue(initial.isInvalid());
    mvc.perform(get("/api/v1/people").session(after)).andExpect(status().isOk());
  }

  @Test
  void concurrentAdminDemotionsPreserveAnActiveAdmin() throws Exception {
    postJson("/auth/reauthenticate", admin, Map.of("password", "test-changed-password-456"), null);
    var a = user("ADMIN");
    var b = user("ADMIN");
    postJson("/auth/reauthenticate", a.session, Map.of("password", a.password), null);
    postJson("/auth/reauthenticate", b.session, Map.of("password", b.password), null);
    long av = getJson("/users/" + a.id, admin).get("version").asLong();
    long bv = getJson("/users/" + b.id, admin).get("version").asLong();
    db.update("update users set role='USER' where email='test-admin@example.test'");
    try {
      var pool = java.util.concurrent.Executors.newFixedThreadPool(2);
      var gate = new java.util.concurrent.CountDownLatch(1);
      try {
        java.util.concurrent.Callable<Integer> first =
            () -> {
              gate.await();
              return mvc.perform(
                      patch("/api/v1/users/" + b.id)
                          .session(a.session)
                          .with(csrf())
                          .contentType("application/json")
                          .content(
                              json.writeValueAsString(
                                  Map.of(
                                      "name",
                                      "Test user",
                                      "email",
                                      b.email,
                                      "role",
                                      "USER",
                                      "active",
                                      true,
                                      "version",
                                      bv,
                                      "reason",
                                      "Test"))))
                  .andReturn()
                  .getResponse()
                  .getStatus();
            };
        java.util.concurrent.Callable<Integer> second =
            () -> {
              gate.await();
              return mvc.perform(
                      patch("/api/v1/users/" + a.id)
                          .session(b.session)
                          .with(csrf())
                          .contentType("application/json")
                          .content(
                              json.writeValueAsString(
                                  Map.of(
                                      "name",
                                      "Test user",
                                      "email",
                                      a.email,
                                      "role",
                                      "USER",
                                      "active",
                                      true,
                                      "version",
                                      av,
                                      "reason",
                                      "Test"))))
                  .andReturn()
                  .getResponse()
                  .getStatus();
            };
        var f = pool.submit(first);
        var g = pool.submit(second);
        gate.countDown();
        int x = f.get(), y = g.get();
        Assertions.assertTrue(
            (x == 200) != (y == 200), "Only one demotion may succeed: " + x + ", " + y);
        Assertions.assertTrue(
            db.queryForObject(
                    "select count(*) from users where active and role='ADMIN'", Long.class)
                >= 1);
      } finally {
        pool.shutdownNow();
      }
    } finally {
      db.update("update users set role='ADMIN' where email='test-admin@example.test'");
    }
  }

  @Test
  void invalidFiltersDatesAndSnapshots() throws Exception {
    var u = user("USER");
    var session = u.session;
    String p = person(session, "<script>Test</script>", "Kandal");
    var g = gift(p, "GIVEN", "30", "USD", true);
    String id =
        json.readTree(postJson("/gifts", session, g, UUID.randomUUID().toString()))
            .get("id")
            .asText();
    var person = getJson("/people/" + p, session);
    var edit =
        Map.of(
            "fullName", "Updated", "village", "Kandal", "version", person.get("version").asLong());
    mvc.perform(
            patch("/api/v1/people/" + p)
                .session(session)
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(edit)))
        .andExpect(status().isOk());
    Assertions.assertEquals(
        "<script>Test</script>", getJson("/gifts/" + id, session).get("person_name").asText());
    mvc.perform(get("/api/v1/gifts").session(session).param("sort", "amount; drop table gifts"))
        .andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/gifts").session(session).param("size", "9999"))
        .andExpect(status().isBadRequest());
    mvc.perform(
            get("/api/v1/gifts")
                .session(session)
                .param("startDate", "2026-12-31")
                .param("endDate", "2026-01-01"))
        .andExpect(status().isBadRequest());
    String oid = getJson("/obligations", session).get("items").get(0).get("id").asText();
    Assertions.assertEquals(
        400,
        postStatus(
            "/obligations/" + oid + "/returns",
            session,
            Map.of("giftDate", Store.today().minusDays(1).toString(), "amount", "1", "version", 0),
            UUID.randomUUID().toString()));
    Assertions.assertEquals(
        0,
        getJson("/gifts?startDate=" + Store.today().plusDays(1), session)
            .get("totalElements")
            .asInt());
  }

  @Test
  void auditFailureRollsBackFinancialWrite() throws Exception {
    var u = user("USER");
    String p = person(u.session, "Rollback", "Village");
    db.execute(
        "alter table audit_events add constraint qa_reject_gift_audit check (action <> 'GIFT_CREATED') not valid");
    try {
      Assertions.assertEquals(
          500,
          postStatus(
              "/gifts",
              u.session,
              gift(p, "GIVEN", "10", "USD", true),
              UUID.randomUUID().toString()));
      Assertions.assertEquals(0, getJson("/gifts", u.session).get("totalElements").asInt());
      Assertions.assertEquals(0, getJson("/obligations", u.session).get("totalElements").asInt());
    } finally {
      db.execute("alter table audit_events drop constraint qa_reject_gift_audit");
    }
  }

  @Test
  void loginAndReauthenticationAreThrottled() throws Exception {
    String email = UUID.randomUUID() + "@example.test";
    for (int i = 0; i < 8; i++) {
      mvc.perform(
              post("/api/v1/auth/login")
                  .with(csrf())
                  .contentType("application/json")
                  .content(
                      json.writeValueAsString(Map.of("email", email, "password", "incorrect"))))
          .andExpect(status().isUnauthorized());
    }
    mvc.perform(
            post("/api/v1/auth/login")
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(Map.of("email", email, "password", "incorrect"))))
        .andExpect(status().isTooManyRequests());
    var u = user("USER");
    for (int i = 0; i < 8; i++)
      Assertions.assertEquals(
          403,
          postStatus("/auth/reauthenticate", u.session, Map.of("password", "incorrect"), null));
    Assertions.assertEquals(
        429, postStatus("/auth/reauthenticate", u.session, Map.of("password", u.password), null));
  }

  @Test
  void passwordResetRevokesSessionsAndRequiresReauthentication() throws Exception {
    var u = user("USER");
    var path = "/users/" + u.id + "/reset-password";
    admin.removeAttribute("reauthAt");
    Assertions.assertEquals(403, postStatus(path, admin, Map.of("reason", "test reset"), null));
    postJson("/auth/reauthenticate", admin, Map.of("password", "test-changed-password-456"), null);
    String temporary =
        json.readTree(postJson(path, admin, Map.of("reason", "test reset"), null))
            .get("temporaryPassword")
            .asText();
    mvc.perform(get("/api/v1/people").session(u.session)).andExpect(status().isUnauthorized());
    var restricted = signIn(u.email, temporary);
    mvc.perform(get("/api/v1/people").session(restricted)).andExpect(status().isForbidden());
    postJson(
        "/auth/change-password",
        restricted,
        Map.of("currentPassword", temporary, "newPassword", "replacement-test-password"),
        null);
    var fresh = signIn(u.email, "replacement-test-password");
    mvc.perform(get("/api/v1/people").session(fresh)).andExpect(status().isOk());
  }

  @Test
  void emptyLedgersIndependentNamesAndDatePagination() throws Exception {
    var a = user("USER");
    var b = user("USER");
    Assertions.assertEquals(0, getJson("/dashboard/summary", a.session).get("cash").size());
    Assertions.assertEquals(0, getJson("/dashboard/summary", a.session).get("people").asInt());
    String pa = person(a.session, "Same Name", "Same Village");
    String pb = person(b.session, "Same Name", "Same Village");
    Assertions.assertNotEquals(pa, pb);
    for (int i = 1; i <= 23; i++) {
      var g = gift(pa, "GIVEN", String.valueOf(i), "USD", false);
      g.put("giftDate", Store.today().minusDays(i).toString());
      postJson("/gifts", a.session, g, UUID.randomUUID().toString());
    }
    var day = Store.today().minusDays(5);
    Assertions.assertEquals(
        1,
        getJson("/gifts?startDate=" + day + "&endDate=" + day, a.session)
            .get("totalElements")
            .asInt());
    var first = getJson("/gifts?sort=date_desc&size=10&page=0", a.session);
    var second = getJson("/gifts?sort=date_desc&size=10&page=1", a.session);
    var third = getJson("/gifts?sort=date_desc&size=10&page=2", a.session);
    Assertions.assertEquals(23, first.get("totalElements").asInt());
    Assertions.assertEquals(10, first.get("items").size());
    Assertions.assertEquals(10, second.get("items").size());
    Assertions.assertEquals(3, third.get("items").size());
    Assertions.assertNotEquals(
        first.get("items").get(0).get("id"), second.get("items").get(0).get("id"));
    Assertions.assertEquals(0, getJson("/gifts", b.session).get("totalElements").asInt());
    mvc.perform(get("/api/v1/people/" + pa).session(b.session)).andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/actuator/env").session(b.session)).andExpect(status().isNotFound());
  }

  @Test
  void historicalReportsAndForeignCeremonies() throws Exception {
    var a = user("USER");
    var b = user("USER");
    var date = Store.today().minusYears(3);
    String pa = person(a.session, "Historical", "Village");
    String pb = person(b.session, "Other", "Village");
    String ceremony =
        json.readTree(
                postJson(
                    "/ceremonies",
                    a.session,
                    Map.of(
                        "title",
                        "Old wedding",
                        "type",
                        "OTHER_WEDDING",
                        "ceremonyDate",
                        date.toString()),
                    null))
            .get("id")
            .asText();
    var foreign = gift(pb, "GIVEN", "100", "USD", true);
    foreign.put("ceremonyId", ceremony);
    Assertions.assertEquals(
        404, postStatus("/gifts", b.session, foreign, UUID.randomUUID().toString()));
    var historical = gift(pa, "GIVEN", "100", "USD", true);
    historical.put("giftDate", date.toString());
    historical.put("ceremonyId", ceremony);
    String id =
        json.readTree(postJson("/gifts", a.session, historical, UUID.randomUUID().toString()))
            .get("id")
            .asText();
    var current = getJson("/dashboard/summary?startDate=" + Store.today().minusDays(1), a.session);
    Assertions.assertEquals(0, current.get("cash").size());
    Assertions.assertEquals("100.00", current.get("outstanding").get(0).get("amount").asText());
    var report =
        getJson("/reports/preview?type=CASH&startDate=" + date + "&endDate=" + date, a.session);
    Assertions.assertEquals(1, report.get("count").asInt());
    Assertions.assertEquals("100.00", report.get("totals").get("USD").get("GIVEN").asText());
    postJson("/ceremonies/" + ceremony + "/archive?version=0", a.session, Map.of(), null);
    Assertions.assertEquals(0, getJson("/ceremonies", a.session).get("totalElements").asInt());
    Assertions.assertEquals(
        1, getJson("/ceremonies?archived=true", a.session).get("totalElements").asInt());
    Assertions.assertEquals(
        "Old wedding", getJson("/gifts/" + id, a.session).get("ceremony_title").asText());
    mvc.perform(
            get("/api/v1/reports/export")
                .session(b.session)
                .param("type", "CEREMONY")
                .param("ceremonyId", ceremony)
                .param("format", "csv"))
        .andExpect(status().isNotFound());
  }
}
