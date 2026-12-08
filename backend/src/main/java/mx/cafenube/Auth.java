package mx.cafenube;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
class Auth {
  final JdbcClient db;
  final BCryptPasswordEncoder passwords;
  final JwtEncoder encoder;

  Auth(JdbcClient db, BCryptPasswordEncoder passwords, JwtEncoder encoder) {
    this.db = db;
    this.passwords = passwords;
    this.encoder = encoder;
  }

  record Credentials(
      @NotBlank @Email @Size(max = 200) String email, @NotBlank @Size(max = 72) String password) {}

  record Session(String token, String role, String email) {}

  record Account(long id, String email, String hash, String role, boolean active) {}

  static String email(String value) {
    return value.strip().toLowerCase(Locale.ROOT);
  }

  static void validatePassword(String password) {
    if (password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72)
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Usa al menos 12 caracteres y hasta 72 bytes de contraseña.");
  }

  @Bean
  ApplicationRunner bootstrap(
      @Value("${ADMIN_EMAIL:}") String username, @Value("${ADMIN_PASSWORD:}") String password) {
    return args -> {
      if (username.isBlank() && password.isEmpty()) return;
      if (!username.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))
        throw new IllegalArgumentException("Revisa ADMIN_EMAIL");
      validatePassword(password);
      db.sql(
              "insert into accounts(email,hash,role) values (?,?,'ADMIN') on duplicate key update"
                  + " id=id")
          .params(email(username), passwords.encode(password))
          .update();
    };
  }

  @PostMapping("/register")
  @ResponseStatus(HttpStatus.CREATED)
  @Transactional
  Session register(@Valid @RequestBody Credentials body) {
    validatePassword(body.password());
    var key = new GeneratedKeyHolder();
    db.sql("insert into accounts(email,hash,role) values (?,?,'CUSTOMER')")
        .params(email(body.email()), passwords.encode(body.password()))
        .update(key, "id");
    var account =
        db.sql("select * from accounts where id=?")
            .param(key.getKey().longValue())
            .query(Account.class)
            .single();
    return session(account);
  }

  @PostMapping("/login")
  Session login(@Valid @RequestBody Credentials body) {
    var account =
        db.sql("select * from accounts where email=?")
            .param(email(body.email()))
            .query(Account.class)
            .optional();
    if (account.isEmpty()
        || !account.get().active()
        || !passwords.matches(body.password(), account.get().hash()))
      throw new ResponseStatusException(
          HttpStatus.UNAUTHORIZED, "Correo o contraseña incorrectos.");
    return session(account.get());
  }

  Session session(Account a) {
    Instant now = Instant.now();
    var claims =
        JwtClaimsSet.builder()
            .issuer("cafe-api")
            .subject(Long.toString(a.id()))
            .issuedAt(now)
            .expiresAt(now.plusSeconds(3600))
            .build();
    var header = JwsHeader.with(MacAlgorithm.HS256).build();
    return new Session(
        encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue(),
        a.role(),
        a.email());
  }
}
