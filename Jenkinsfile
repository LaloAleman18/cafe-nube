// cafe-nube pipelines for the shared EC2 Jenkins (host service).
//
// Two Pipeline jobs use this file:
//   - cafe-nube-test : branch `*/test` -> CI only (mvn verify + vitest/tsc/vite build).
//   - cafe-nube-prod : branch `*/prod` -> CI + docker compose build/deploy.
//
// CI runs in containers (the host Jenkins has no Maven/Node toolchains).
// The prod environment is a Jenkins *Secret file* credential named
// `cafe-nube-prod-env` (fileName `.env`), passed to compose with --env-file.
pipeline {
    agent any

    parameters {
        string(
            name: 'DEPLOY_ENV_OVERRIDE',
            defaultValue: '',
            description: 'Set to `prod` to force a deployment from any branch. Leave blank to infer from the branch.'
        )
    }

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }

    environment {
        COMPOSE_PROJECT = 'cafe-nube'
        COMPOSE_FILE = 'docker-compose.yml'
        NODE_IMAGE = 'node:22-alpine'
        MAVEN_IMAGE = 'maven:3.9-eclipse-temurin-21'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                script {
                    env.GIT_SHORT = sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim()
                    env.DEPLOY_ENV = resolveEnv()
                    echo "Commit ${env.GIT_SHORT} | deploy env: ${env.DEPLOY_ENV}"
                }
            }
        }

        stage('Backend CI') {
            steps {
                sh '''
                    docker run --rm \
                        -v "$WORKSPACE":/src -w /src/backend \
                        -v cafe-nube-m2:/root/.m2 \
                        "$MAVEN_IMAGE" \
                        mvn -B -ntp clean verify
                '''
            }
        }

        stage('Frontend CI') {
            steps {
                sh '''
                    docker run --rm \
                        -v "$WORKSPACE":/src -w /src/frontend \
                        -v cafe-nube-npm:/root/.npm \
                        "$NODE_IMAGE" \
                        sh -c 'npm ci && npm test && npm run build'
                '''
            }
        }

        stage('Deploy prod') {
            when { expression { env.DEPLOY_ENV == 'prod' } }
            steps {
                withCredentials([file(credentialsId: 'cafe-nube-prod-env', variable: 'ENV_FILE')]) {
                    sh '''
                        set -eu
                        docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" --env-file "$ENV_FILE" down --remove-orphans || true
                        docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" --env-file "$ENV_FILE" build
                        docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d --force-recreate
                        docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" --env-file "$ENV_FILE" ps
                    '''
                    sh '''
                        set +e
                        for i in $(seq 1 60); do
                            curl -fsS http://127.0.0.1:3003/ >/dev/null 2>&1 \
                                && curl -fsS http://127.0.0.1:3003/api/menu >/dev/null 2>&1 \
                                && exit 0
                            sleep 2
                        done
                        echo "cafe-nube did not become healthy" >&2
                        docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" --env-file "$ENV_FILE" logs --tail=80
                        exit 1
                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'cafe-nube pipeline finalizado correctamente'
        }

        failure {
            echo 'cafe-nube pipeline falló'
        }
    }
}

def resolveEnv() {
    def override = ((params.DEPLOY_ENV_OVERRIDE ?: env.DEPLOY_ENV_OVERRIDE) ?: '').trim()
    if (override == 'prod') {
        return 'prod'
    }
    def branch = env.BRANCH_NAME ?: (env.GIT_BRANCH ?: '')
    branch = branch.replaceFirst('^origin/', '')
    return branch == 'prod' ? 'prod' : 'none'
}
