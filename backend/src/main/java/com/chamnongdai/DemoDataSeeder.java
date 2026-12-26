package com.chamnongdai;

import java.awt.Color;
import java.awt.Font;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Explicit, one-time sample data import. Never enabled during normal application startup. */
@Component
@ConditionalOnProperty(name = "app.demo-seed", havingValue = "true")
public class DemoDataSeeder implements CommandLineRunner {
  private final Store store;
  private final Accounts accounts;
  private final RoleAccess roles;
  private final PasswordEncoder encoder;
  private final DirectoryController directory;
  private final Ledger ledger;
  private final String ownerEmail;

  public DemoDataSeeder(
      Store store,
      Accounts accounts,
      RoleAccess roles,
      PasswordEncoder encoder,
      DirectoryController directory,
      Ledger ledger,
      @Value("${app.demo-owner-email:}") String ownerEmail) {
    this.store = store;
    this.accounts = accounts;
    this.roles = roles;
    this.encoder = encoder;
    this.directory = directory;
    this.ledger = ledger;
    this.ownerEmail = ownerEmail;
  }

  private Account owner() {
    if (!ownerEmail.isBlank()) {
      var a =
          accounts
              .findByEmail(ownerEmail.trim().toLowerCase(Locale.ROOT))
              .orElseThrow(() -> new IllegalStateException("Demo owner was not found"));
      if (!a.active || a.deletedAt != null || !a.role.equals("ADMIN"))
        throw new IllegalStateException("Demo owner must be an active administrator");
      return a;
    }
    var ids =
        store.db.queryForList(
            "select id from users where role='ADMIN' and active=true and deleted_at is null",
            UUID.class);
    if (ids.size() != 1)
      throw new IllegalStateException(
          "Set app.demo-owner-email when there is not exactly one active administrator");
    return accounts.findById(ids.getFirst()).orElseThrow();
  }

  private byte[] avatar(int index) {
    try {
      var image = new BufferedImage(256, 256, BufferedImage.TYPE_INT_ARGB);
      var g = image.createGraphics();
      try {
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(Color.getHSBColor((index * 0.083f + 0.61f) % 1, 0.58f, 0.72f));
        g.fillRoundRect(0, 0, 256, 256, 64, 64);
        g.setColor(Color.WHITE);
        g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 82));
        String label = String.format(Locale.ROOT, "%02d", index + 1);
        var metrics = g.getFontMetrics();
        g.drawString(
            label,
            (256 - metrics.stringWidth(label)) / 2,
            (256 - metrics.getHeight()) / 2 + metrics.getAscent());
      } finally {
        g.dispose();
      }
      var bytes = new ByteArrayOutputStream();
      ImageIO.write(image, "png", bytes);
      return bytes.toByteArray();
    } catch (Exception e) {
      throw new IllegalStateException("Could not create demo avatar", e);
    }
  }

  private void createRole(String code, String name, List<String> permissions, UUID actor) {
    if (roles.exists(code))
      throw new IllegalStateException("Demo role code already exists: " + code);
    store.db.update(
        "insert into app_roles(code,name,description) values(?,?,?)",
        code,
        name,
        "Sample role for the demonstration dataset.");
    for (String p : permissions)
      store.db.update("insert into role_permissions(role_code,permission) values(?,?)", code, p);
    store.audit.security(actor, "ROLE_CREATED", "ROLE", null, code + " · Demo dataset");
  }

  @Override
  @Transactional
  public void run(String... args) {
    store.lock("chamnongdai-demo-seed-v1");
    var owner = owner();
    long existing =
        store.db.queryForObject(
            "select count(*) from audit_events where actor_id=? and action='DEMO_SEEDED'",
            Long.class,
            owner.id);
    if (existing > 0) {
      System.out.println("Demo dataset already exists for this administrator; no changes made.");
      return;
    }
    var previous = SecurityContextHolder.getContext();
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(
        UsernamePasswordAuthenticationToken.authenticated(
            owner.id.toString(), null, roles.authorities(owner.role)));
    SecurityContextHolder.setContext(context);
    try {
      var reader =
          List.of(
              "PROFILE_READ",
              "PROFILE_UPDATE",
              "OWN_AUDIT_READ",
              "LEDGER_READ",
              "CONTACT_READ",
              "CEREMONY_READ",
              "REPORT_READ");
      var editor = new ArrayList<>(reader);
      editor.addAll(
          List.of(
              "LEDGER_WRITE",
              "LEDGER_REVERSE",
              "CONTACT_WRITE",
              "CEREMONY_WRITE",
              "REPORT_EXPORT"));
      createRole("DEMO_READER", "Demo reader", reader, owner.id);
      createRole("DEMO_EDITOR", "Demo editor", editor, owner.id);
      String[] names = {
        "Dara Sok",
        "Sophea Chan",
        "Vannak Lim",
        "Sreyneang Keo",
        "Rithy Hem",
        "Malis Vong",
        "Piseth Noun",
        "Sokha Lay",
        "Bopha Chea",
        "Veasna Ouk"
      };
      String[] khmer = {
        "សុខ ដារ៉ា",
        "ចាន់ សុភា",
        "លឹម វណ្ណៈ",
        "កែវ ស្រីនាង",
        "ហែម រិទ្ធី",
        "វង្ស មាលីស",
        "នួន ពិសិដ្ឋ",
        "ឡាយ សុខា",
        "ជា បុប្ផា",
        "អ៊ុក វាសនា"
      };
      String[] provinces = {
        "Phnom Penh",
        "Kandal",
        "Siem Reap",
        "Battambang",
        "Kampong Cham",
        "Takeo",
        "Kampot",
        "Prey Veng",
        "Kampong Speu",
        "Pursat"
      };
      var random = new SecureRandom();
      for (int i = 0; i < 10; i++) {
        String email = String.format(Locale.ROOT, "demo.cnd.%02d@example.test", i + 1);
        if (accounts.findByEmail(email).isPresent())
          throw new IllegalStateException("A demo account email already exists");
        var account = new Account();
        account.email = email;
        account.displayName = "Demo · " + names[i];
        account.role = i % 2 == 0 ? "DEMO_READER" : "DEMO_EDITOR";
        account.active = false;
        account.locale = i % 2 == 0 ? "km" : "en";
        account.currency = i % 3 == 0 ? "KHR" : "USD";
        byte[] secret = new byte[32];
        random.nextBytes(secret);
        account.passwordHash =
            encoder.encode(Base64.getUrlEncoder().withoutPadding().encodeToString(secret));
        account.avatarRevision = UUID.randomUUID();
        accounts.saveAndFlush(account);
        store.db.update(
            "insert into account_avatars(account_id,image_data) values(?,?)",
            account.id,
            avatar(i));
        store.audit.security(owner.id, "ACCOUNT_CREATED", "ACCOUNT", account.id, "Demo dataset");

        String village = "Demo village " + (i + 1);
        var person =
            directory.create(
                new DirectoryController.Person(
                    "Demo · " + names[i],
                    khmer[i],
                    village,
                    null,
                    "Demo commune",
                    "Demo district",
                    provinces[i],
                    i % 2 == 0 ? "Friend" : "Relative",
                    "Sample dataset v1",
                    null,
                    false));
        UUID personId = (UUID) ((Map<?, ?>) person).get("id");
        LocalDate date = Store.today().minusDays(15L + i * 21L);
        var ceremony =
            directory.create(
                new DirectoryController.Ceremony(
                    "Demo wedding · " + names[i],
                    "OTHER_WEDDING",
                    names[i],
                    date,
                    provinces[i],
                    "Sample dataset v1",
                    null));
        UUID ceremonyId = (UUID) ((Map<?, ?>) ceremony).get("id");
        String currency = i % 3 == 0 ? "KHR" : "USD";
        BigDecimal amount =
            BigDecimal.valueOf(currency.equals("KHR") ? 200000L + i * 20000L : 100L + i * 25L);
        var gift =
            ledger.create(
                new Ledger.Gift(
                    personId,
                    ceremonyId,
                    date,
                    i % 2 == 0 ? "GIVEN" : "RECEIVED",
                    amount.toPlainString(),
                    currency,
                    true,
                    "CASH",
                    "Sample dataset v1",
                    false,
                    false),
                UUID.randomUUID());
        UUID giftId = (UUID) gift.get("id");
        UUID obligation =
            (UUID)
                store
                    .one(
                        "select id from obligations where owner_id=? and original_id=?",
                        owner.id,
                        giftId)
                    .get("id");
        if (i >= 2 && i <= 5 || i == 8) {
          String returned =
              (i == 4 || i == 5 ? amount : amount.multiply(new BigDecimal("0.4")))
                  .stripTrailingZeros()
                  .toPlainString();
          var result =
              ledger.recordReturn(
                  obligation,
                  new Ledger.ReturnGift(
                      date.plusDays(7), returned, null, "CASH", "Sample return v1", 0, false),
                  UUID.randomUUID());
          if (i == 8)
            ledger.reverse(
                (UUID) result.get("id"),
                "Demo return reversal",
                ((Number) result.get("version")).longValue());
        } else if (i == 6 || i == 7) {
          ledger.waive(obligation, "Demo waiver", 0);
          if (i == 7) {
            UUID waiver =
                (UUID)
                    store
                        .one(
                            "select id from waivers where owner_id=? and obligation_id=?",
                            owner.id,
                            obligation)
                        .get("id");
            ledger.reverseWaiver(waiver, "Demo waiver reversal");
          }
        } else if (i == 9)
          ledger.reverse(
              giftId, "Demo original reversal", ((Number) gift.get("version")).longValue());
      }
      store.audit.security(owner.id, "DEMO_SEEDED", "ACCOUNT", owner.id, "Sample dataset v1");
      System.out.println(
          "Demo dataset created: 10 sample accounts, people, ceremonies and original gifts.");
    } finally {
      SecurityContextHolder.setContext(previous);
    }
  }
}
