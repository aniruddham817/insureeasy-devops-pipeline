# InsureEasy - Insurance Quote App with a Full DevOps Pipeline

A small insurance quote web app, built by **Aniruddha Mule**
([@aniruddham817](https://github.com/aniruddham817)) to practise an end-to-end
delivery pipeline: **Jenkins CI -> SonarQube quality gate -> Docker image ->
Ansible deployment**, with Kubernetes manifests as an alternative runtime.

The app itself is intentionally tiny (plain Node.js, zero dependencies) so the
focus stays on the pipeline around it, not on framework boilerplate.

## Screenshots

![InsureEasy quote form running locally](docs/screenshots/quote-app.png)

*InsureEasy quote form running locally.*

![Quote result from the live local API: Health Cover premium calculated](docs/screenshots/quote-result.png)

*Quote result from the live local API: Health Cover premium calculated.*

![Application and deployment architecture](docs/screenshots/architecture.png)

*Application and deployment architecture.*

![Delivery pipeline with tests, SonarQube, Docker and deployment](docs/screenshots/pipeline-stages.png)

*Delivery pipeline with tests, SonarQube, Docker and deployment.*

## Architecture

```mermaid
flowchart LR
    DEV[Developer] -->|git push| GH[GitHub repo]
    GH -->|webhook| JENKINS[Jenkins pipeline]
    JENKINS --> TEST[Syntax check + unit tests]
    TEST --> SONAR[SonarQube analysis]
    SONAR --> GATE{Quality gate}
    GATE -->|pass| BUILD[Docker build]
    GATE -->|fail| STOP[Pipeline stops]
    BUILD --> HUB[(Docker Hub)]
    HUB --> ANSIBLE[Ansible playbook]
    ANSIBLE --> HOST[App server<br/>Docker container :3000]
    HUB -.->|alternative| K8S[Kubernetes<br/>Deployment + Service + Ingress]
    USER[User browser] --> HOST
    USER -.-> K8S
```

## Tech stack

| Layer | Tool |
|---|---|
| App | Node.js 20 (plain `http` module, no dependencies) |
| Tests | Node built-in test runner (`node --test`) |
| CI | Jenkins (declarative pipeline) |
| Code quality | SonarQube + quality gate |
| Packaging | Docker (Alpine, non-root user, healthcheck) |
| Deployment | Ansible (`community.docker`) |
| Orchestration (alt) | Kubernetes manifests in `k8s/` |

## How it works

1. A user opens the quote form, picks a plan (health / term life / motor),
   enters age, coverage and term, and submits.
2. The browser calls `POST /api/quote`. The pricing logic in `src/quote.js`
   validates the input and returns an annual and monthly premium estimate
   (base rate x age factor x term factor x lifestyle factor).
3. `GET /health` powers the Docker healthcheck, the Ansible wait task and the
   Kubernetes readiness/liveness probes.
4. On every push, Jenkins checks syntax, runs the unit tests, sends the code
   to SonarQube, and only builds/pushes the Docker image if the quality gate
   passes. Ansible then pulls the new image on the app server, recreates the
   container and waits for `/health` to return 200 before the pipeline runs a
   final smoke test.

### API

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | Quote form |
| `GET` | `/health` | Health status JSON |
| `GET` | `/api/plans` | List of available plans |
| `POST` | `/api/quote` | `{"plan":"health","age":30,"coverage":1000000,"termYears":20,"smoker":false}` |

## Run it locally

```bash
npm test          # unit tests for the pricing logic
npm start         # http://localhost:3000
```

Or with Docker:

```bash
docker build -t insureeasy .
docker run --rm -p 3000:3000 insureeasy
curl http://localhost:3000/health
```

## Deploy with the pipeline

Prerequisites: a Jenkins controller with the SonarQube Scanner, SSH Agent and
Docker Pipeline plugins, Docker and Ansible on the agent, a SonarQube server,
and an Ubuntu/Debian app server reachable over SSH.

1. **SonarQube** - create a project with key `insureeasy-devops-pipeline`
   (see `sonar-project.properties`). In Jenkins, add the server as
   `sonarqube` under *Manage Jenkins > System* and a scanner tool named
   `sonar-scanner` under *Global Tool Configuration*.
2. **Jenkins credentials** - add `dockerhub-credentials` (username/password)
   and `deploy-ssh-key` (SSH private key for the app server).
3. **Ansible inventory** - copy `ansible/inventory.ini.example` to
   `ansible/inventory.ini` and set your host, then install the collection:
   `ansible-galaxy collection install -r ansible/requirements.yml`.
4. **Jenkins job** - create a Pipeline job pointing at this repo's
   `Jenkinsfile`, add a GitHub webhook, and push. The stages run tests,
   SonarQube analysis, the quality gate, image build/push, the Ansible
   deploy, and a smoke test against `/health`.

To deploy manually instead of through Jenkins:

```bash
ansible-playbook -i ansible/inventory.ini ansible/deploy.yml -e image_tag=latest
```

## Deploy on Kubernetes (alternative)

```bash
kubectl apply -f k8s/
kubectl rollout status deployment/insureeasy
kubectl port-forward svc/insureeasy 8080:80
# then open http://localhost:8080
```

Update the image name in `k8s/deployment.yaml` and the host in
`k8s/ingress.yaml` for your registry and domain.

## Project structure

```text
.
|-- src/server.js            # HTTP server and routes
|-- src/quote.js             # Premium calculation + validation
|-- public/index.html        # Quote form UI
|-- test/quote.test.js       # Unit tests
|-- Dockerfile
|-- Jenkinsfile              # CI/CD pipeline with SonarQube stage
|-- sonar-project.properties
|-- ansible/
|   |-- deploy.yml           # Pull image, run container, wait for health
|   |-- inventory.ini.example
|   `-- requirements.yml
`-- k8s/
    |-- configmap.yaml
    |-- deployment.yaml
    |-- service.yaml
    `-- ingress.yaml
```

## What I learned

- Writing a declarative Jenkins pipeline where each stage has one job, and
  failing fast: tests and the SonarQube quality gate run *before* any image
  is built, so bad code never reaches the registry.
- Wiring SonarQube into Jenkins (`withSonarQubeEnv`, `waitForQualityGate`)
  and why the gate, not just the scan, is what protects the deploy.
- Keeping a Docker image small and safe: Alpine base, zero dependencies,
  non-root user, and a `HEALTHCHECK` that every deploy tool can reuse.
- Idempotent deployment with Ansible: the same playbook installs Docker,
  pulls the exact image tag Jenkins built, recreates the container and
  verifies health, so re-running it is safe.
- Tagging images with the Jenkins build number, which makes rollbacks a
  one-variable change (`-e image_tag=<previous>`).
- The same container runs unchanged under Kubernetes; only the surrounding
  manifests (probes, resources, service, ingress) are new concepts.

## Inspiration & Credits

This project was inspired by the idea of the
[Project-InsureMe](https://github.com/abhipraydhoble/Project-InsureMe)
repository - an insurance application delivered through a Jenkins/SonarQube/
Ansible pipeline. This is Aniruddha's own implementation, written from scratch
for learning: the application code, pricing logic, pipeline, playbook and
manifests here are original and no code or assets were copied from the
original project. Credit to the original author for the project concept.

## License

MIT - see the app disclaimer: premium figures are indicative estimates from a
learning project, not real insurance quotes.
