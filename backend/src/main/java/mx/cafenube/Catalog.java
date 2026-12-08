package mx.cafenube;

import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class Catalog {
  final JdbcClient db;

  Catalog(JdbcClient db) {
    this.db = db;
  }

  record Category(long id, String name) {}

  record Product(
      long id,
      long categoryId,
      String name,
      String description,
      String image,
      BigDecimal price,
      boolean available) {}

  record Menu(List<Category> categories, List<Product> products) {}

  record CategoryInput(@NotBlank @Size(max = 80) String name) {}

  record ProductInput(
      @Positive long categoryId,
      @NotBlank @Size(max = 100) String name,
      @NotNull @Size(max = 400) String description,
      @NotNull @Size(max = 500) @Pattern(regexp = "(?:|/media/[a-zA-Z0-9_.-]+|https://[^\\s]+)")
          String image,
      @NotNull @DecimalMin("0.01") @Digits(integer = 7, fraction = 2) BigDecimal price,
      @NotNull Boolean available) {}

  enum Role {
    ADMIN,
    EMPLOYEE,
    CUSTOMER
  }

  record User(long id, String email, Role role, boolean active) {}

  record UserInput(@NotNull Role role, @NotNull Boolean active) {}

  Menu menu(boolean all) {
    return new Menu(
        db.sql("select * from categories order by id").query(Category.class).list(),
        db.sql("select * from products " + (all ? "" : "where available") + " order by id")
            .query(Product.class)
            .list());
  }

  @GetMapping("/menu")
  Menu menu() {
    return menu(false);
  }

  @GetMapping("/admin/menu")
  @SecurityRequirement(name = "bearer")
  Menu adminMenu() {
    return menu(true);
  }

  @PostMapping("/admin/categories")
  @SecurityRequirement(name = "bearer")
  @Transactional
  Category add(@Valid @RequestBody CategoryInput c) {
    var key = new GeneratedKeyHolder();
    db.sql("insert into categories(name) values (?)").param(c.name().strip()).update(key, "id");
    return db.sql("select * from categories where id=?")
        .param(key.getKey().longValue())
        .query(Category.class)
        .single();
  }

  @PutMapping("/admin/categories/{id}")
  @SecurityRequirement(name = "bearer")
  void rename(@PathVariable long id, @Valid @RequestBody CategoryInput c) {
    Errors.updated(
        db.sql("update categories set name=? where id=?").params(c.name().strip(), id).update());
  }

  @DeleteMapping("/admin/categories/{id}")
  @SecurityRequirement(name = "bearer")
  void removeCategory(@PathVariable long id) {
    Errors.updated(db.sql("delete from categories where id=?").param(id).update());
  }

  @PostMapping("/admin/products")
  @SecurityRequirement(name = "bearer")
  @Transactional
  Product add(@Valid @RequestBody ProductInput p) {
    var key = new GeneratedKeyHolder();
    db.sql(
            "insert into products(category_id,name,description,image,price,available) values"
                + " (?,?,?,?,?,?)")
        .params(
            p.categoryId(), p.name().strip(), p.description(), p.image(), p.price(), p.available())
        .update(key, "id");
    return db.sql("select * from products where id=?")
        .param(key.getKey().longValue())
        .query(Product.class)
        .single();
  }

  @PutMapping("/admin/products/{id}")
  @SecurityRequirement(name = "bearer")
  void edit(@PathVariable long id, @Valid @RequestBody ProductInput p) {
    Errors.updated(
        db.sql(
                "update products set category_id=?,name=?,description=?,image=?,price=?,available=?"
                    + " where id=?")
            .params(
                p.categoryId(),
                p.name().strip(),
                p.description(),
                p.image(),
                p.price(),
                p.available(),
                id)
            .update());
  }

  @DeleteMapping("/admin/products/{id}")
  @SecurityRequirement(name = "bearer")
  void removeProduct(@PathVariable long id) {
    Errors.updated(db.sql("delete from products where id=?").param(id).update());
  }

  @GetMapping("/admin/users")
  @SecurityRequirement(name = "bearer")
  List<User> users() {
    return db.sql("select id,email,role,active from accounts order by email")
        .query(User.class)
        .list();
  }

  @PatchMapping("/admin/users/{id}")
  @SecurityRequirement(name = "bearer")
  void editUser(Authentication auth, @PathVariable long id, @Valid @RequestBody UserInput u) {
    if (auth.getName().equals(Long.toString(id)))
      throw new ResponseStatusException(
          HttpStatus.CONFLICT, "Tu propia cuenta debe conservar el acceso administrativo.");
    Errors.updated(
        db.sql("update accounts set role=?,active=? where id=?")
            .params(u.role().name(), u.active(), id)
            .update());
  }
}
