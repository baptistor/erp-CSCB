# --- Build ---
FROM eclipse-temurin:25-jdk AS build
WORKDIR /app

# Dépendances Maven en cache tant que pom.xml ne change pas
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline

COPY src/ src/
# Les tests (Testcontainers) tournent en local/CI, pas dans le build d'image
RUN ./mvnw -B -q package -DskipTests && cp target/*.jar app.jar

# --- Runtime ---
FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system --uid 1001 spring
COPY --from=build /app/app.jar app.jar
USER spring

ENV SPRING_PROFILES_ACTIVE=prod \
    TZ=Europe/Paris
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
