package mx.cafenube;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.util.*;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.*;

@Configuration
class SecurityConfig {
  @Bean
  SecretKey key(@Value("${JWT_SECRET}") String encoded) {
    byte[] bytes = Base64.getDecoder().decode(encoded);
    if (bytes.length < 32) throw new IllegalArgumentException("JWT_SECRET requiere 32 bytes o más");
    return new SecretKeySpec(bytes, "HmacSHA256");
  }

  @Bean
  JwtEncoder encoder(SecretKey key) {
    return new NimbusJwtEncoder(new ImmutableSecret<>(key));
  }

  @Bean
  JwtDecoder decoder(SecretKey key) {
    var decoder = NimbusJwtDecoder.withSecretKey(key).build();
    decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer("cafe-api"));
    return decoder;
  }

  @Bean
  BCryptPasswordEncoder passwords() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  CorsConfigurationSource cors(@Value("${CORS_ORIGINS:http://localhost:8080}") String origins) {
    var config = new CorsConfiguration();
    config.setAllowedOrigins(List.of(origins.split(",")));
    config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
    var source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/api/**", config);
    return source;
  }

  @Bean
  SecurityFilterChain chain(HttpSecurity http, JdbcClient db) throws Exception {
    return http.csrf(c -> c.disable())
        .cors(c -> {})
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(
            a ->
                a.requestMatchers(
                        "/api/auth/**",
                        "/actuator/health",
                        "/swagger-ui/**",
                        "/swagger-ui.html",
                        "/v3/api-docs/**",
                        "/error")
                    .permitAll()
                    .requestMatchers(HttpMethod.GET, "/api/menu")
                    .permitAll()
                    .requestMatchers("/api/admin/**")
                    .hasRole("ADMIN")
                    .requestMatchers(HttpMethod.PATCH, "/api/orders/*/status")
                    .hasAnyRole("ADMIN", "EMPLOYEE")
                    .requestMatchers(HttpMethod.POST, "/api/orders")
                    .hasRole("CUSTOMER")
                    .requestMatchers("/api/orders/**", "/api/orders")
                    .authenticated()
                    .anyRequest()
                    .denyAll())
        .oauth2ResourceServer(
            r ->
                r.jwt(
                    j ->
                        j.jwtAuthenticationConverter(
                            jwt -> {
                              String role =
                                  db.sql("select role from accounts where id=? and active")
                                      .param(Long.valueOf(jwt.getSubject()))
                                      .query(String.class)
                                      .optional()
                                      .orElseThrow(
                                          () ->
                                              new org.springframework.security.oauth2.server
                                                  .resource.InvalidBearerTokenException(
                                                  "Cuenta inactiva"));
                              return new JwtAuthenticationToken(
                                  jwt, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
                            })))
        .build();
  }
}
