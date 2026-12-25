package com.chamnongdai;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class LedgerUnitTest {
  private final JdbcTemplate db = mock(JdbcTemplate.class);
  private final Identity identity = mock(Identity.class);
  private final Audit audit = mock(Audit.class);
  private final Store store = new Store(db, identity, audit);
  private final Ledger ledger = new Ledger(store, new ObjectMapper());

  @Test
  void missingIdempotencyKeyStopsBeforeDatabaseAccess() {
    var gift =
        new Ledger.Gift(
            UUID.randomUUID(),
            null,
            Store.today(),
            "GIVEN",
            "10",
            "USD",
            true,
            null,
            null,
            false,
            false);
    var error = assertThrows(Problem.class, () -> ledger.create(gift, null));
    assertEquals("IDEMPOTENCY_REQUIRED", error.code);
    verifyNoInteractions(db, identity, audit);
  }

  @Test
  void futureGiftDoesNotWriteOrAudit() {
    UUID owner = UUID.randomUUID();
    when(identity.owner()).thenReturn(owner);
    var gift =
        new Ledger.Gift(
            UUID.randomUUID(),
            null,
            LocalDate.now().plusDays(2),
            "GIVEN",
            "10",
            "USD",
            true,
            null,
            null,
            false,
            false);
    var error = assertThrows(Problem.class, () -> ledger.create(gift, UUID.randomUUID()));
    assertEquals("INVALID_DATE", error.code);
    verify(db).queryForList(anyString(), eq(owner), eq("gift"), any(UUID.class));
    verify(db, never()).update(anyString(), any(Object[].class));
    verifyNoInteractions(audit);
  }

  @Test
  void moneyRejectsUnsupportedCurrencyAndZero() {
    for (var input : List.of("0", "-1", "1.001", "1e3")) {
      assertThrows(Problem.class, () -> Ledger.money(input, "USD"));
    }
    assertThrows(Problem.class, () -> Ledger.money("1", "EUR"));
    assertEquals("12.50", Ledger.money("១២.៥០", "USD").toPlainString());
  }
}
