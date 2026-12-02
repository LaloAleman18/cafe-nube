FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN --mount=type=secret,id=build_ca if [ -s /run/secrets/build_ca ]; then keytool -importcert -noprompt -cacerts -storepass changeit -alias build-network-ca -file /run/secrets/build_ca; fi
RUN mvn -B -ntp dependency:go-offline
COPY src src
RUN mvn -B -ntp clean verify
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /src/target/cafeteria-1.0.0.jar app.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
