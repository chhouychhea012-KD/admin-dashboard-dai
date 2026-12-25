FROM maven:3.9.11-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml ./
COPY src ./src
RUN mvn -B -ntp package -DskipTests

FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends openjdk-21-jre-headless chromium ca-certificates curl fonts-dejavu-core && rm -rf /var/lib/apt/lists/* && useradd --system --create-home --uid 10001 cnd
WORKDIR /app
COPY --from=build --chown=cnd:cnd /build/target/chamnongdai-backend-0.1.0.jar /app/app.jar
ENV APP_CHROMIUM_PATH=/usr/bin/chromium APP_CHROMIUM_NO_SANDBOX=true
USER cnd
EXPOSE 8080
ENTRYPOINT ["java","-jar","/app/app.jar"]
