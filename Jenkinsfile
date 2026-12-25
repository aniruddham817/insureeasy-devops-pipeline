pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    environment {
        IMAGE_NAME   = 'insureeasy'
        IMAGE_TAG    = "${env.BUILD_NUMBER}"
        REGISTRY     = 'docker.io/aniruddham817'
        DEPLOY_HOST  = 'deploy-target'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Test') {
            steps {
                sh 'node --check src/server.js && node --check src/quote.js'
                sh 'npm test'
            }
        }

        stage('SonarQube Analysis') {
            steps {
                // Requires the SonarQube Scanner plugin and a server named
                // "sonarqube" under Manage Jenkins > System, plus a scanner
                // tool named "sonar-scanner" under Global Tool Configuration.
                withSonarQubeEnv('sonarqube') {
                    sh 'sonar-scanner -Dsonar.projectKey=insureeasy-devops-pipeline'
                }
            }
        }

        stage('Quality Gate') {
            steps {
                timeout(time: 5, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

        stage('Build Docker Image') {
            steps {
                sh "docker build -t ${REGISTRY}/${IMAGE_NAME}:${IMAGE_TAG} -t ${REGISTRY}/${IMAGE_NAME}:latest ."
            }
        }

        stage('Push Image') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dockerhub-credentials',
                    usernameVariable: 'REGISTRY_USER',
                    passwordVariable: 'REGISTRY_PASSWORD')]) {
                    sh 'echo "$REGISTRY_PASSWORD" | docker login -u "$REGISTRY_USER" --password-stdin'
                    sh "docker push ${REGISTRY}/${IMAGE_NAME}:${IMAGE_TAG}"
                    sh "docker push ${REGISTRY}/${IMAGE_NAME}:latest"
                }
            }
        }

        stage('Deploy with Ansible') {
            steps {
                // The deploy host is defined in ansible/inventory.ini and
                // reached over SSH with the key stored in Jenkins credentials.
                sshagent(credentials: ['deploy-ssh-key']) {
                    sh '''
                        ansible-playbook -i ansible/inventory.ini ansible/deploy.yml \
                          -e image_tag=${IMAGE_TAG}
                    '''
                }
            }
        }

        stage('Smoke Test') {
            steps {
                sh "curl -fsS http://${DEPLOY_HOST}:3000/health"
            }
        }
    }

    post {
        always {
            sh 'docker logout || true'
            cleanWs()
        }
        success {
            echo "InsureEasy ${IMAGE_TAG} deployed successfully."
        }
        failure {
            echo 'Pipeline failed - check the stage logs above.'
        }
    }
}
