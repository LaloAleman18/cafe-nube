pipeline {
    agent any
    options {
        skipDefaultCheckout(true)
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }
    stages {
        stage('Checkout') {
            steps {
                script {
                    def checkoutInfo = checkout scm
                    def branch = checkoutInfo.GIT_BRANCH.replaceFirst('^origin/', '')
                    if (!(branch in ['test', 'prod'])) {
                        error('Solo test y prod pueden ejecutar este pipeline de despliegue')
                    }
                    env.DEPLOY_ENV = branch
                    env.IMAGE_TAG = branch + '-' + sh(script: 'git rev-parse HEAD', returnStdout: true).trim() + '-' + env.BUILD_NUMBER
                    env.ENV_CREDENTIAL = 'cafe-nube-' + branch + '-env'
                }
            }
        }
        stage('Backend CI') {
            steps {
                sh '''
                    docker run --rm --user "$(id -u):$(id -g)" \
                      -e MAVEN_CONFIG=/tmp/maven -v "$WORKSPACE":/src -w /src/backend \
                      maven:3.9-eclipse-temurin-21 \
                      bash -c 'bash /src/ci/test-deploy.sh && mvn -B -ntp -Dmaven.repo.local=/tmp/m2 clean verify'
                '''
            }
        }
        stage('Frontend CI') {
            steps {
                sh '''
                    docker run --rm --user "$(id -u):$(id -g)" -e npm_config_cache=/tmp/npm \
                      -v "$WORKSPACE":/src -w /src/frontend node:22-alpine \
                      sh -c 'npm ci && npm test && npm run build'
                '''
            }
        }
        stage('Construir imagenes del entorno') {
            steps {
                withCredentials([file(credentialsId: env.ENV_CREDENTIAL, variable: 'ENV_FILE')]) {
                    sh 'docker compose -f docker-compose.yml --env-file "$ENV_FILE" build'
                }
            }
        }
        stage('Integracion MySQL') {
            steps { sh 'bash ci/integration.sh' }
        }
        stage('Deploy testing') {
            when { expression { env.DEPLOY_ENV == 'test' } }
            steps {
                withCredentials([file(credentialsId: 'cafe-nube-test-env', variable: 'ENV_FILE')]) {
                    sh 'bash ci/deploy.sh test'
                }
            }
        }
        stage('Deploy produccion') {
            when { expression { env.DEPLOY_ENV == 'prod' } }
            steps {
                withCredentials([file(credentialsId: 'cafe-nube-prod-env', variable: 'ENV_FILE')]) {
                    sh 'bash ci/deploy.sh prod'
                }
            }
        }
    }
    post {
        success { echo 'Validaciones y despliegue saludables' }
        failure { echo 'Fallo de compilacion o despliegue. Revisar consola y recuperacion.' }
    }
}
