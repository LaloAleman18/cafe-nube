package mx.cafenube;

import static mx.cafenube.Orders.Status.*;
import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class OrderRulesTest {
  @Test
  void transitions() {
    assertTrue(RECEIVED.allows(PREPARING));
    assertTrue(PREPARING.allows(READY));
    assertTrue(READY.allows(DELIVERED));
    assertTrue(RECEIVED.allows(CANCELLED));
    assertTrue(PREPARING.allows(CANCELLED));
    assertFalse(RECEIVED.allows(READY));
    for (var status : Orders.Status.values()) {
      assertFalse(DELIVERED.allows(status));
      assertFalse(CANCELLED.allows(status));
    }
  }

  @Test
  void passwordLengthCountsUtf8Bytes() {
    assertThrows(RuntimeException.class, () -> Auth.validatePassword("á".repeat(37)));
    assertDoesNotThrow(() -> Auth.validatePassword("á".repeat(36)));
  }
}
