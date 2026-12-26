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
  @Autowired Store store;
  @Autowired Accounts accounts;
  @Autowired RoleAccess roleAccess;
  @Autowired org.springframework.security.crypto.password.PasswordEncoder encoder;
  @Autowired DirectoryController directory;
  @Autowired Ledger ledger;
  @Autowired org.springframework.transaction.support.TransactionTemplate transactions;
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
  void personEditsCheckDuplicatesWithoutBlockingUnrelatedChanges() throws Exception {
    var u = user("USER");
    String first = person(u.session, "First person", "Village");
    String second = person(u.session, "Second person", "Village");
    long version = getJson("/people/" + second, u.session).get("version").asLong();
    var edit = new HashMap<String, Object>();
    edit.put("fullName", "First person");
    edit.put("village", "Village");
    edit.put("version", version);
    mvc.perform(
            patch("/api/v1/people/" + second)
                .session(u.session)
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(edit)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("DUPLICATE_PERSON"));
    edit.put("confirmDuplicate", true);
    mvc.perform(
            patch("/api/v1/people/" + second)
                .session(u.session)
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(edit)))
        .andExpect(status().isOk());
    edit.put("version", version + 1);
    edit.remove("confirmDuplicate");
    edit.put("note", "Updated note");
    mvc.perform(
            patch("/api/v1/people/" + second)
                .session(u.session)
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(edit)))
        .andExpect(status().isOk());
    Assertions.assertNotEquals(first, second);
  }

  @Test
  void workflowLookupsRespectPermissionsAndOwnership() throws Exception {
    var u = user("USER");
    String person = person(u.session, "Lookup linked", "Village");
    String unused = person(u.session, "Lookup unused", "Village");
    person(u.session, "Lookup private", "Village");
    String foreign = person(admin, "Foreign lookup", "Village");
    String ceremony =
        json.readTree(
                postJson(
                    "/ceremonies",
                    u.session,
                    Map.of(
                        "title",
                        "Lookup wedding",
                        "type",
                        "MY_WEDDING",
                        "ceremonyDate",
                        Store.today().toString()),
                    null))
            .get("id")
            .asText();
    var gift = gift(person, "GIVEN", "10", "USD", false);
    gift.put("ceremonyId", ceremony);
    postJson("/gifts", u.session, gift, UUID.randomUUID().toString());

    String code =
        "LOOKUP_" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT);
    postJson("/auth/reauthenticate", admin, Map.of("password", "test-changed-password-456"), null);
    postJson(
        "/roles",
        admin,
        Map.of(
            "role",
            code,
            "name",
            "Lookup test",
            "permissions",
            List.of("PROFILE_READ", "LEDGER_WRITE", "REPORT_READ"),
            "reason",
            "Test scoped choices"),
        null);
    db.update("update users set role=? where id=?", code, UUID.fromString(u.id));

    mvc.perform(get("/api/v1/people").session(u.session)).andExpect(status().isForbidden());
    var choices = getJson("/lookup/people", u.session);
    Assertions.assertEquals(3, choices.get("totalElements").asInt());
    Assertions.assertFalse(choices.get("items").get(0).has("phone"));
    Assertions.assertEquals(
        ceremony, getJson("/lookup/ceremonies/" + ceremony, u.session).get("id").asText());
    mvc.perform(get("/api/v1/lookup/people/" + foreign).session(u.session))
        .andExpect(status().isNotFound());
    postJson(
        "/gifts",
        u.session,
        gift(unused, "GIVEN", "12", "USD", false),
        UUID.randomUUID().toString());

    db.update("delete from role_permissions where role_code=? and permission='LEDGER_WRITE'", code);
    Assertions.assertEquals(2, getJson("/lookup/people", u.session).get("totalElements").asInt());
    Assertions.assertEquals(
        ceremony, getJson("/lookup/ceremonies", u.session).get("items").get(0).get("id").asText());
    mvc.perform(get("/api/v1/lookup/people/" + foreign).session(u.session))
        .andExpect(status().isNotFound());
    db.update("delete from role_permissions where role_code=? and permission='REPORT_READ'", code);
    mvc.perform(get("/api/v1/lookup/people").session(u.session)).andExpect(status().isForbidden());
    mvc.perform(
            get("/api/v1/dashboard/summary")
                .session(admin)
                .param("startDate", "2026-02-02")
                .param("endDate", "2026-02-01"))
        .andExpect(status().isBadRequest());
  }

  @Test
  void demoDatasetIsRelatedAndRepeatable() {
    transactions.executeWithoutResult(
        transaction -> {
          var owner = accounts.findByEmail("test-admin@example.test").orElseThrow();
          var seeder =
              new DemoDataSeeder(
                  store,
                  accounts,
                  roleAccess,
                  encoder,
                  directory,
                  ledger,
                  "test-admin@example.test");
          long peopleBefore =
              db.queryForObject(
                  "select count(*) from people where owner_id=?", Long.class, owner.id);
          long giftsBefore =
              db.queryForObject(
                  "select count(*) from gifts where owner_id=?", Long.class, owner.id);
          seeder.run();
          Assertions.assertEquals(
              peopleBefore + 10,
              db.queryForObject(
                  "select count(*) from people where owner_id=?", Long.class, owner.id));
          Assertions.assertEquals(
              giftsBefore + 15,
              db.queryForObject(
                  "select count(*) from gifts where owner_id=?", Long.class, owner.id));
          Assertions.assertEquals(
              10,
              db.queryForObject(
                  "select count(*) from users where email like 'demo.cnd.%@example.test' and active=false",
                  Long.class));
          Assertions.assertEquals(
              10,
              db.queryForObject(
                  "select count(*) from account_avatars a join users u on u.id=a.account_id where u.email like 'demo.cnd.%@example.test'",
                  Long.class));
          var states =
              db.queryForList(
                  "select state from obligation_balances where owner_id=? and original_id in (select id from gifts where owner_id=? and note='Sample dataset v1')",
                  String.class,
                  owner.id,
                  owner.id);
          Assertions.assertEquals(10, states.size());
          Assertions.assertTrue(
              states.containsAll(List.of("OPEN", "PARTIAL", "SETTLED", "WAIVED", "CANCELLED")));
          seeder.run();
          Assertions.assertEquals(
              giftsBefore + 15,
              db.queryForObject(
                  "select count(*) from gifts where owner_id=?", Long.class, owner.id));
          transaction.setRollbackOnly();
        });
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
  void loginSessionExpiresAfterTwentyFourHours() throws Exception {
    var session = user("USER").session;
    long now = System.currentTimeMillis();
    session.setAttribute("issuedAt", now - java.time.Duration.ofHours(23).toMillis());
    var me =
        mvc.perform(get("/api/v1/auth/me").session(session))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    Assertions.assertEquals(
        now + java.time.Duration.ofHours(1).toMillis(),
        json.readTree(me).get("expiresAt").asLong());
    session.setAttribute("issuedAt", now - java.time.Duration.ofHours(24).toMillis() - 1000);
    mvc.perform(get("/api/v1/auth/me").session(session)).andExpect(status().isUnauthorized());
    Assertions.assertTrue(session.isInvalid());
    var expired = user("USER").session;
    expired.setAttribute("issuedAt", now - java.time.Duration.ofHours(25).toMillis());
    mvc.perform(get("/api/v1/auth/csrf").session(expired)).andExpect(status().isOk());
    Assertions.assertTrue(expired.isInvalid());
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
        409,
        postStatus(
            "/gifts/" + original + "/reverse", s, Map.of("reason", "test", "version", 0), null));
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
    postJson(
        "/gifts/" + last + "/reverse", s, Map.of("reason", "test reversal", "version", 0), null);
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
  void archivedPersonMustBeRestoredBeforeReopeningObligations() throws Exception {
    var s = user("USER").session;
    String p = person(s, "Archive return", "Village");
    String date = Store.today().toString();
    postJson("/gifts", s, gift(p, "GIVEN", "10", "USD", true), UUID.randomUUID().toString());
    String obligation =
        getJson("/obligations?kind=RECEIVABLE", s).get("items").get(0).get("id").asText();
    String returned =
        json.readTree(
                postJson(
                    "/obligations/" + obligation + "/returns",
                    s,
                    Map.of("giftDate", date, "amount", "10", "version", 0),
                    UUID.randomUUID().toString()))
            .get("id")
            .asText();
    postJson("/people/" + p + "/archive?version=0", s, Map.of(), null);
    Assertions.assertEquals(
        409,
        postStatus(
            "/gifts/" + returned + "/reverse", s, Map.of("reason", "fix", "version", 0), null));
    Assertions.assertEquals(
        "SETTLED", getJson("/obligations/" + obligation, s).get("state").asText());
    postJson("/people/" + p + "/restore?version=1", s, Map.of(), null);
    Assertions.assertEquals(
        409,
        postStatus(
            "/gifts/" + returned + "/reverse", s, Map.of("reason", "fix", "version", 99), null));
    Assertions.assertEquals(
        400, postStatus("/gifts/" + returned + "/reverse", s, Map.of("reason", "fix"), null));
    postJson("/gifts/" + returned + "/reverse", s, Map.of("reason", "fix", "version", 0), null);
    Assertions.assertEquals("OPEN", getJson("/obligations/" + obligation, s).get("state").asText());

    postJson(
        "/obligations/" + obligation + "/waive", s, Map.of("reason", "waive", "version", 2), null);
    String waiver = "";
    for (var event : getJson("/obligations/" + obligation + "/history", s))
      if (event.get("event").asText().equals("WAIVER")) waiver = event.get("id").asText();
    Assertions.assertFalse(waiver.isEmpty());
    postJson("/people/" + p + "/archive?version=2", s, Map.of(), null);
    Assertions.assertEquals(
        409, postStatus("/waivers/" + waiver + "/reverse", s, Map.of("reason", "fix"), null));
    postJson("/people/" + p + "/restore?version=3", s, Map.of(), null);
    postJson("/waivers/" + waiver + "/reverse", s, Map.of("reason", "fix"), null);
    Assertions.assertEquals("OPEN", getJson("/obligations/" + obligation, s).get("state").asText());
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
  void calendarNoticesTrackWeddingAndLiveRepaymentBalance() throws Exception {
    var session = user("USER").session;
    var other = user("USER").session;
    String person = person(session, "Calendar host", "Village");
    String otherPerson = person(session, "Other host", "Village");
    String today = Store.today().toString();
    String wedding = Store.today().plusDays(5).toString();
    String due = Store.today().plusDays(7).toString();
    postJson(
        "/gifts", session, gift(person, "GIVEN", "100", "USD", true), UUID.randomUUID().toString());
    String obligation =
        getJson("/obligations?kind=RECEIVABLE", session).get("items").get(0).get("id").asText();
    var input = new HashMap<String, Object>();
    input.put("personId", person);
    input.put("obligationId", obligation);
    input.put("direction", "THEY_REPAY");
    input.put("notifiedOn", today);
    input.put("weddingDate", wedding);
    input.put("dueDate", due);
    input.put("status", "OPEN");
    input.put("announcedBy", "Invitation messenger");
    String id =
        json.readTree(postJson("/calendar/notices", session, input, null)).get("id").asText();
    var events = getJson("/calendar?startDate=" + today + "&endDate=" + due, session);
    Assertions.assertEquals(3, events.size());
    Assertions.assertEquals(1, getJson("/calendar/attention", session).size());
    Assertions.assertEquals(0, getJson("/calendar/attention", other).size());
    Assertions.assertEquals(
        0, getJson("/calendar?startDate=" + today + "&endDate=" + due, other).size());
    mvc.perform(get("/api/v1/calendar/notices/" + id).session(other))
        .andExpect(status().isNotFound());
    Assertions.assertEquals(
        "100.00", getJson("/calendar/notices/" + id, session).get("linked_remaining").asText());
    postJson(
        "/obligations/" + obligation + "/returns",
        session,
        Map.of("giftDate", today, "amount", "40", "version", 0),
        UUID.randomUUID().toString());
    Assertions.assertEquals(
        "60.00", getJson("/calendar/notices/" + id, session).get("linked_remaining").asText());
    input.put("personId", otherPerson);
    Assertions.assertEquals(400, postStatus("/calendar/notices", session, input, null));
    input.put("personId", person);
    input.put("version", 0);
    input.put("status", "COMPLETED");
    var request =
        patch("/api/v1/calendar/notices/" + id)
            .session(session)
            .with(csrf())
            .contentType("application/json")
            .content(json.writeValueAsString(input));
    mvc.perform(request).andExpect(status().isOk());
    mvc.perform(
            patch("/api/v1/calendar/notices/" + id)
                .session(session)
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(input)))
        .andExpect(status().isConflict());
    Assertions.assertEquals(
        "COMPLETED", getJson("/calendar/notices/" + id, session).get("status").asText());
    Assertions.assertEquals(0, getJson("/calendar/attention", session).size());
  }

  @Test
  void paperReferencesAndReviewFollowLinkedRecords() throws Exception {
    var session = user("USER").session;
    var other = user("USER").session;
    String person = person(session, "Paper entry", "Village");
    var gift = gift(person, "GIVEN", "100", "USD", true);
    gift.put("paperReference", "BOOK-7-P12-L3");
    String giftId =
        json.readTree(postJson("/gifts", session, gift, UUID.randomUUID().toString()))
            .get("id")
            .asText();
    Assertions.assertEquals(
        "BOOK-7-P12-L3", getJson("/gifts/" + giftId, session).get("paper_reference").asText());
    mvc.perform(
            patch("/api/v1/gifts/" + giftId + "/note")
                .session(session)
                .with(csrf())
                .contentType("application/json")
                .content(
                    json.writeValueAsString(
                        Map.of(
                            "note", "Verified", "version", 0, "paperReference", "BOOK-7-P12-L4"))))
        .andExpect(status().isOk());
    Assertions.assertEquals(
        "BOOK-7-P12-L4", getJson("/gifts/" + giftId, session).get("paper_reference").asText());
    Assertions.assertEquals(
        1, getJson("/gifts?q=BOOK-7-P12-L4", session).get("totalElements").asInt());
    Assertions.assertEquals(
        1, getJson("/record-review?type=UNSCHEDULED", session).get("totalElements").asInt());
    Assertions.assertEquals(0, getJson("/record-review", other).get("totalElements").asInt());
    String obligation =
        getJson("/obligations?kind=RECEIVABLE", session).get("items").get(0).get("id").asText();
    var notice = new HashMap<String, Object>();
    notice.put("personId", person);
    notice.put("obligationId", obligation);
    notice.put("direction", "THEY_REPAY");
    notice.put("notifiedOn", Store.today().toString());
    notice.put("weddingDate", Store.today().toString());
    notice.put("dueDate", Store.today().minusDays(1).toString());
    notice.put("status", "OPEN");
    postJson("/calendar/notices", session, notice, null);
    Assertions.assertEquals(
        0, getJson("/record-review?type=UNSCHEDULED", session).get("totalElements").asInt());
    Assertions.assertEquals(
        1, getJson("/record-review?type=OVERDUE", session).get("totalElements").asInt());
    postJson(
        "/obligations/" + obligation + "/returns",
        session,
        Map.of(
            "giftDate",
            Store.today().toString(),
            "amount",
            "100",
            "version",
            0,
            "paperReference",
            "BOOK-7-P13-L1"),
        UUID.randomUUID().toString());
    Assertions.assertEquals(
        1, getJson("/record-review?type=CLOSED_LINK", session).get("totalElements").asInt());
    Assertions.assertEquals(
        1, getJson("/gifts?q=BOOK-7-P13-L1", session).get("totalElements").asInt());
  }

  @Test
  void correctionCannotReuseAnUnrelatedCreateResult() throws Exception {
    var session = user("USER").session;
    String person = person(session, "Correction isolation", "Village");
    var original = gift(person, "GIVEN", "10", "USD", true);
    String originalId =
        json.readTree(postJson("/gifts", session, original, UUID.randomUUID().toString()))
            .get("id")
            .asText();
    var replacement = gift(person, "GIVEN", "12", "USD", true);
    replacement.put("confirmDuplicate", true);
    String sharedKey = UUID.randomUUID().toString();
    String unrelatedId =
        json.readTree(postJson("/gifts", session, replacement, sharedKey)).get("id").asText();
    var body = Map.of("reason", "Correct amount", "replacement", replacement);
    String path = "/gifts/" + originalId + "/correct";
    String correctedId = json.readTree(postJson(path, session, body, sharedKey)).get("id").asText();
    Assertions.assertNotEquals(unrelatedId, correctedId);
    Assertions.assertTrue(getJson("/gifts/" + originalId, session).get("reversed").asBoolean());
    Assertions.assertFalse(getJson("/gifts/" + correctedId, session).get("reversed").asBoolean());
    Assertions.assertEquals(
        correctedId, json.readTree(postJson(path, session, body, sharedKey)).get("id").asText());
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
        Map.of("reason", "cancel", "version", 0),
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
    Assertions.assertEquals(24, text.lines().count());
    Assertions.assertFalse(text.contains("All currencies"));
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
      var amount = wb.getSheetAt(0).getRow(1).getCell(7);
      Assertions.assertEquals(org.apache.poi.ss.usermodel.CellType.NUMERIC, amount.getCellType());
      Assertions.assertTrue(amount.getNumericCellValue() >= 1);
      var sheet = wb.getSheetAt(0);
      Assertions.assertEquals(1, sheet.getPaneInformation().getHorizontalSplitPosition());
      Assertions.assertTrue(sheet.getColumnWidth(1) >= 14 * 256);
      Assertions.assertEquals(
          org.apache.poi.ss.usermodel.FillPatternType.SOLID_FOREGROUND,
          sheet.getRow(0).getCell(0).getCellStyle().getFillPattern());
      Assertions.assertTrue(
          org.apache.poi.ss.usermodel.DateUtil.isCellDateFormatted(sheet.getRow(1).getCell(4)));
      Assertions.assertEquals(
          org.apache.poi.ss.usermodel.CellType.NUMERIC,
          wb.getSheet("Summary").getRow(6).getCell(2).getCellType());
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
  void customRolesRetainOwnProfileAccess() throws Exception {
    postJson("/auth/reauthenticate", admin, Map.of("password", "test-changed-password-456"), null);
    String code =
        "PROFILE_" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT);
    var created =
        json.readTree(
            postJson(
                "/roles",
                admin,
                Map.of(
                    "role",
                    code,
                    "name",
                    "Profile test",
                    "permissions",
                    List.of("LEDGER_READ"),
                    "reason",
                    "Test baseline"),
                null));
    Assertions.assertTrue(created.get("permissions").toString().contains("PROFILE_READ"));
    Assertions.assertTrue(created.get("permissions").toString().contains("PROFILE_UPDATE"));
    var status =
        mutationStatus(
            "PATCH",
            "/roles/" + code,
            admin,
            Map.of(
                "name",
                "Profile test",
                "permissions",
                List.of("LEDGER_READ"),
                "version",
                created.get("version").asLong(),
                "reason",
                "Test baseline edit"));
    Assertions.assertEquals(200, status);
    Assertions.assertTrue(
        getJson("/roles/" + code, admin).get("permissions").toString().contains("PROFILE_UPDATE"));
  }

  @Test
  void deletingAnAccountDoesNotRequirePasswordRecheck() throws Exception {
    postJson("/auth/reauthenticate", admin, Map.of("password", "test-changed-password-456"), null);
    var target = user("USER");
    var freshAdmin = signIn("test-admin@example.test", "test-changed-password-456");
    var account = getJson("/users/" + target.id, freshAdmin);
    var action = Map.of("version", account.get("version").asLong(), "reason", "Test deletion");
    Assertions.assertEquals(
        403, mutationStatus("DELETE", "/users/" + target.id, target.session, action));
    Assertions.assertEquals(
        200, mutationStatus("DELETE", "/users/" + target.id, freshAdmin, action));
    mvc.perform(get("/api/v1/auth/me").session(target.session))
        .andExpect(status().isUnauthorized());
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
        Map.of("reason", "Duplicate entry", "version", 0),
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
    mvc.perform(get("/api/v1/actuator/env").session(b.session)).andExpect(status().isForbidden());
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

  int mutationStatus(String method, String path, MockHttpSession session, Object body)
      throws Exception {
    var request =
        switch (method) {
          case "PATCH" -> patch("/api/v1" + path);
          case "DELETE" -> delete("/api/v1" + path);
          default -> throw new IllegalArgumentException(method);
        };
    return mvc.perform(
            request
                .session(session)
                .with(csrf())
                .contentType("application/json")
                .content(json.writeValueAsString(body)))
        .andReturn()
        .getResponse()
        .getStatus();
  }

  @Test
  void delegatedRoleManagersCannotGrantPermissionsTheyDoNotHave() throws Exception {
    postJson("/auth/reauthenticate", admin, Map.of("password", "test-changed-password-456"), null);
    String code = "MGR_" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT);
    var role =
        Map.of(
            "role",
            code,
            "name",
            "Delegated manager",
            "description",
            "Test",
            "permissions",
            List.of("PROFILE_READ", "ROLE_READ", "ROLE_MANAGE"),
            "reason",
            "Test");
    postJson("/roles", admin, role, null);
    var manager = user(code);
    postJson("/auth/reauthenticate", manager.session, Map.of("password", manager.password), null);
    var escalation =
        Map.of(
            "role",
            "ESC_" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT),
            "name",
            "Escalation",
            "permissions",
            List.of("SYSTEM_AUDIT_READ"),
            "reason",
            "Test");
    Assertions.assertEquals(403, postStatus("/roles", manager.session, escalation, null));
    mvc.perform(get("/api/v1/users").session(manager.session)).andExpect(status().isForbidden());
    Assertions.assertEquals(
        409,
        mutationStatus(
            "DELETE", "/roles/ADMIN", manager.session, Map.of("version", 0, "reason", "Test")));
  }

  @Test
  void roleAndAccountLifecycleEnforcesPermissionsAndRevokesSessions() throws Exception {
    String code = "QA_" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT);
    var input = new HashMap<String, Object>();
    input.put("role", code);
    input.put("name", "Ledger reviewer");
    input.put("description", "Read-only ledger access");
    input.put("permissions", List.of("PROFILE_READ", "LEDGER_READ"));
    input.put("reason", "Integration test");
    admin.removeAttribute("reauthAt");
    Assertions.assertEquals(403, postStatus("/roles", admin, input, null));
    postJson("/auth/reauthenticate", admin, Map.of("password", "test-changed-password-456"), null);
    var role = json.readTree(postJson("/roles", admin, input, null));
    Assertions.assertFalse(role.get("system").asBoolean());
    var u = user(code);
    mvc.perform(get("/api/v1/dashboard/summary").session(u.session)).andExpect(status().isOk());
    mvc.perform(get("/api/v1/users").session(u.session)).andExpect(status().isForbidden());
    Assertions.assertEquals(
        403, postStatus("/people", u.session, Map.of("fullName", "X", "village", "Y"), null));
    Assertions.assertEquals(
        409,
        mutationStatus(
            "DELETE",
            "/roles/" + code,
            admin,
            Map.of("version", role.get("version").asLong(), "reason", "Test")));
    input.put("version", role.get("version").asLong());
    input.put("permissions", List.of("PROFILE_READ"));
    Assertions.assertEquals(200, mutationStatus("PATCH", "/roles/" + code, admin, input));
    mvc.perform(get("/api/v1/profile").session(u.session)).andExpect(status().isUnauthorized());
    var fresh = signIn(u.email, u.password);
    mvc.perform(get("/api/v1/dashboard/summary").session(fresh)).andExpect(status().isForbidden());
    var account = getJson("/users/" + u.id, admin);
    Assertions.assertEquals(
        200,
        mutationStatus(
            "DELETE",
            "/users/" + u.id,
            admin,
            Map.of("version", account.get("version").asLong(), "reason", "Test deletion")));
    mvc.perform(get("/api/v1/profile").session(fresh)).andExpect(status().isUnauthorized());
    Assertions.assertEquals(0, getJson("/users?q=" + u.email, admin).get("totalElements").asInt());
    account = getJson("/users/" + u.id, admin);
    Assertions.assertNotNull(account.get("deletedAt").textValue());
    postJson(
        "/users/" + u.id + "/restore",
        admin,
        Map.of("version", account.get("version").asLong(), "reason", "Test restore"),
        null);
    account = getJson("/users/" + u.id, admin);
    Assertions.assertEquals(
        200,
        mutationStatus(
            "PATCH",
            "/users/" + u.id,
            admin,
            Map.of(
                "name",
                "Test user",
                "email",
                u.email,
                "role",
                "USER",
                "active",
                true,
                "locale",
                "en",
                "version",
                account.get("version").asLong(),
                "reason",
                "Reassign")));
    Assertions.assertEquals("en", getJson("/users/" + u.id, admin).get("locale").asText());
    role = getJson("/roles/" + code, admin);
    Assertions.assertEquals(
        200,
        mutationStatus(
            "DELETE",
            "/roles/" + code,
            admin,
            Map.of("version", role.get("version").asLong(), "reason", "Test cleanup")));
    Assertions.assertEquals(
        409,
        mutationStatus(
            "DELETE", "/roles/ADMIN", admin, Map.of("version", 0, "reason", "Protected")));
  }

  @Test
  void personStatementIncludesCurrentOutstandingInExports() throws Exception {
    var u = user("USER");
    String p = person(u.session, "Statement", "Village");
    postJson(
        "/gifts", u.session, gift(p, "GIVEN", "100", "USD", true), UUID.randomUUID().toString());
    var report = getJson("/reports/preview?type=PERSON&personId=" + p, u.session);
    Assertions.assertEquals(1, report.get("currentObligations").size());
    var bytes =
        mvc.perform(
                get("/api/v1/reports/export")
                    .session(u.session)
                    .param("type", "PERSON")
                    .param("personId", p)
                    .param("format", "xlsx"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsByteArray();
    try (var workbook =
        org.apache.poi.ss.usermodel.WorkbookFactory.create(
            new java.io.ByteArrayInputStream(bytes))) {
      Assertions.assertNotNull(workbook.getSheet("Outstanding"));
      Assertions.assertEquals(2, workbook.getSheet("Outstanding").getPhysicalNumberOfRows());
    }
  }
}
