package mx.cafenube;

import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/orders")
@SecurityRequirement(name = "bearer")
class Orders {
  final JdbcClient db;

  Orders(JdbcClient db) {
    this.db = db;
  }

  enum Mode {
    PICKUP,
    DINE_IN
  }

  enum Status {
    RECEIVED,
    PREPARING,
    READY,
    DELIVERED,
    CANCELLED;

    boolean allows(Status next) {
      return switch (this) {
        case RECEIVED -> next == PREPARING || next == CANCELLED;
        case PREPARING -> next == READY || next == CANCELLED;
        case READY -> next == DELIVERED;
        default -> false;
      };
    }
  }

  record Item(@Positive long productId, @Min(1) @Max(99) int quantity) {}

  record Input(
      @NotNull UUID requestId,
      @NotNull Mode mode,
      @Min(1) @Max(999) Integer tableNumber,
      @NotEmpty @Size(max = 50) List<@NotNull @Valid Item> items) {}

  record Change(@NotNull Status status) {}

  record Header(
      long id,
      long customerId,
      String requestId,
      Mode mode,
      Integer tableNumber,
      Status status,
      LocalDateTime createdAt) {}

  record Line(long productId, String name, BigDecimal price, int quantity) {}

  record Receipt(
      long id,
      Mode mode,
      Integer tableNumber,
      Status status,
      OffsetDateTime createdAt,
      List<Line> items,
      BigDecimal total) {}

  Receipt receipt(Header h) {
    var lines =
        db.sql(
                "select product_id,name,price,quantity from order_lines where order_id=? order by"
                    + " product_id")
            .param(h.id())
            .query(Line.class)
            .list();
    var total =
        lines.stream()
            .map(l -> l.price().multiply(BigDecimal.valueOf(l.quantity())))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    return new Receipt(
        h.id(),
        h.mode(),
        h.tableNumber(),
        h.status(),
        h.createdAt().atOffset(ZoneOffset.UTC),
        lines,
        total);
  }

  @PostMapping
  @Transactional
  @ResponseStatus(HttpStatus.CREATED)
  Receipt create(Authentication auth, @Valid @RequestBody Input body) {
    long owner = Long.parseLong(auth.getName());
    if (body.mode() == Mode.PICKUP && body.tableNumber() != null)
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "La mesa solo aplica para consumo en local.");
    db.sql("select id from accounts where id=? for update").param(owner).query(Long.class).single();
    var previous =
        db.sql("select * from orders where customer_id=? and request_id=?")
            .params(owner, body.requestId().toString())
            .query(Header.class)
            .optional();
    if (previous.isPresent()) return receipt(previous.get());
    var key = new GeneratedKeyHolder();
    db.sql(
            "insert into orders(customer_id,request_id,mode,table_number) values"
                + " (:owner,:request,:mode,:mesa)")
        .param("owner", owner)
        .param("request", body.requestId().toString())
        .param("mode", body.mode().name())
        .param("mesa", body.tableNumber(), java.sql.Types.INTEGER)
        .update(key, "id");
    var header =
        db.sql("select * from orders where id=?")
            .param(key.getKey().longValue())
            .query(Header.class)
            .single();
    var used = new HashSet<Long>();
    for (Item i : body.items()) {
      if (!used.add(i.productId()))
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Producto repetido.");
      int count =
          db.sql(
                  """
                  insert into order_lines(order_id,product_id,name,price,quantity)
                  select ?,id,name,price,? from products where id=? and available for share
                  """)
              .params(header.id(), i.quantity(), i.productId())
              .update();
      if (count == 0)
        throw new ResponseStatusException(
            HttpStatus.CONFLICT, "Un producto ya no está disponible. Revisa tu carrito.");
    }
    return receipt(header);
  }

  boolean customer(Authentication a) {
    return a.getAuthorities().stream().anyMatch(r -> r.getAuthority().equals("ROLE_CUSTOMER"));
  }

  @GetMapping
  @Transactional(readOnly = true)
  List<Receipt> history(
      Authentication auth,
      @RequestParam(required = false) Status status,
      @RequestParam(required = false) LocalDate date) {
    var sql = new StringBuilder("select * from orders where true");
    var args = new ArrayList<Object>();
    if (customer(auth)) {
      sql.append(" and customer_id=?");
      args.add(Long.parseLong(auth.getName()));
    }
    if (status != null) {
      sql.append(" and status=?");
      args.add(status.name());
    }
    if (date != null) {
      var zone = ZoneId.of("America/Mexico_City");
      sql.append(" and created_at>=? and created_at<?");
      args.add(date.atStartOfDay(zone).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime());
      args.add(
          date.plusDays(1)
              .atStartOfDay(zone)
              .withZoneSameInstant(ZoneOffset.UTC)
              .toLocalDateTime());
    }
    return db
        .sql(sql + " order by id desc limit 100")
        .params(args)
        .query(Header.class)
        .list()
        .stream()
        .map(this::receipt)
        .toList();
  }

  @PatchMapping("/{id}/status")
  @Transactional
  Receipt change(@PathVariable long id, @Valid @RequestBody Change change) {
    var old =
        db.sql("select * from orders where id=? for update")
            .param(id)
            .query(Header.class)
            .optional()
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pedido no encontrado."));
    if (!old.status().allows(change.status()))
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "El pedido ya cambió o la transición no está permitida.");
    db.sql("update orders set status=? where id=?").params(change.status().name(), id).update();
    return receipt(
        db.sql("select * from orders where id=?").param(id).query(Header.class).single());
  }
}
