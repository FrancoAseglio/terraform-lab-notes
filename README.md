# 🏗️ Terraform Lab Notes

Hands-on Terraform labs that run **entirely on your laptop**: no cloud account, no credit card.      
The labs use providers that manage local things (files, random values), real Docker containers, and a local [kind](https://kind.sigs.k8s.io/) Kubernetes cluster.     
Along the way you deploy the same Node.js + MongoDB app used in my Docker lab notes, this time with Terraform.

Notes from my own learning path. Not perfect, but hopefully useful. Issues and PRs welcome!

## The labs

| # | Lab | What you learn | Runs on |
|---|-----|----------------|---------|
| 1 | [`01-cli-workflow`](01-cli-workflow/) | `init`, `plan`, `apply`, `destroy`, the lock file, the state file, drift | local |
| 2 | [`02-variables-outputs-locals`](02-variables-outputs-locals/) | Variable types and validation, `tfvars` precedence, `sensitive`, outputs, locals | local |
| 3 | [`03-state-basics`](03-state-basics/) | What state holds, drift, `-refresh-only`, state locking, `-target` | local |
| 4 | [`04-state-surgery`](04-state-surgery/) | `import` blocks and generated config, `moved`, `removed`, `state mv`, `-replace` | Docker |
| 5 | [`05-meta-arguments`](05-meta-arguments/) | `count` vs `for_each`, `depends_on`, `lifecycle`, `replace_triggered_by` | local |
| 6 | [`06-expressions-functions`](06-expressions-functions/) | `for` expressions, conditionals, `try` / `lookup`, `templatefile`, `cidrsubnet` | local |
| 7 | [`07-docker-provider`](07-docker-provider/) | Providers, data sources, image builds, `dynamic` blocks: the app as containers | Docker |
| 8 | [`08-modules`](08-modules/) | Writing and calling modules, outputs as interface, Registry modules, versions | Docker |
| 9 | [`09-remote-state-locking`](09-remote-state-locking/) | S3 backend on a local S3 server, migrating state, locking, `terraform_remote_state` | Docker |
| 10 | [`10-environments`](10-environments/) | Workspaces vs one directory per environment | Docker |
| 11 | [`11-kubernetes-helm`](11-kubernetes-helm/) | Kubernetes and Helm providers on kind, a `local-exec` provisioner, kubectl drift | kind |
| 12 | [`12-testing-validation`](12-testing-validation/) | `fmt`, `validate`, conditions, `check` blocks, `terraform test` with mocks, tflint | local |
| 13 | [`13-security`](13-security/) | Secrets in state, ephemeral values, write-only arguments, scanning with Trivy | local, Docker |
| 14 | [`14-real-world-cloud`](14-real-world-cloud/) | Real AWS code without an account: validate, mock tests, scanning; what the cloud adds | reading |

Suggested order: follow the numbers.     
Every lab starts from nothing and describes its own starting state, so you can also jump to a single topic.    
"local" means no Docker needed: only Terraform and an internet connection for `init`.

Test yourself afterwards with the [interactive quiz](quiz/): open `quiz/index.html` in a browser.

## Prerequisites

- [Terraform](https://developer.hashicorp.com/terraform/install) 1.11 or later
- [Docker](https://docs.docker.com/get-docker/) (running), for the labs marked Docker or kind, and for the linter and scanner in labs 12 and 13
- [kind](https://kind.sigs.k8s.io/) and `kubectl`, lab 11 only
- [`jq`](https://jqlang.org/), for reading JSON output (labs 3, 4, 8, 13)
- A shell that supports the commands in the lab (macOS/Linux, or WSL/Git Bash on Windows)

On macOS, Terraform comes from HashiCorp's own Homebrew tap:

    brew tap hashicorp/tap
    brew install hashicorp/tap/terraform

Quick check:

```bash
terraform version
docker version
kind version
kubectl version --client
jq --version
```

`terraform init` downloads providers from the Terraform Registry, so you need internet access the first time you run each lab.

## Before you start

- **Read the plan before every `apply`.** The labs teach you to spot what
  will be created, changed, destroyed or replaced. Get used to doing it every time.
- **Run each lab from its own directory.** Every lab is a separate Terraform
  configuration with its own state.
- **Never commit state or plan files.** They can contain secrets in plain text.
  The repo's [`.gitignore`](.gitignore) excludes them; `.terraform.lock.hcl` is
  committed on purpose.
- **Destroy before you move on.** Each lab ends with a checkpoint that cleans up.
  Labs 7 and 8 use ports `3000` and `8081`, the same as the Docker labs, so stop those first.
- **Credentials here are for local learning only.** Don't reuse them anywhere real.

## Repository structure

```text
.
├── 01-cli-workflow/
├── 02-variables-outputs-locals/
├── 03-state-basics/
├── 04-state-surgery/
├── 05-meta-arguments/
├── 06-expressions-functions/
├── 07-docker-provider/
├── 08-modules/
├── 09-remote-state-locking/
├── 10-environments/
├── 11-kubernetes-helm/
├── 12-testing-validation/
├── 13-security/
├── 14-real-world-cloud/
├── app/                # the Node.js + MongoDB app, shared by labs 7, 8, 10 and 11
├── quiz/               # interactive quiz on all fourteen labs
├── LICENSE
└── README.md
```

Each numbered directory has its own README and `.tf` files.     
Some also have a `snippets/` folder with files you copy in during a step: Terraform does not read subfolders, so they stay inactive until then.

The app in `app/` is a copy of the one in the Docker lab notes, so this repository works on its own.

## Remove everything

The labs end with `terraform destroy`, which removes the containers, networks and volumes Terraform made,     
but never the images it pulled, nor what you started by hand.     
When you finish the series, or need the disk space back, this removes everything the labs created.     
Any lab pulls or builds what it needs again.

```bash
# Lab 11, if it is still installed (Docker Desktop's Kubernetes)
(cd 11-kubernetes-helm && terraform destroy -auto-approve)

# containers, volumes and networks (named tflab..., plus Lab 4's legacy ones)
docker rm -f $(docker ps -aq --filter name=tflab) legacy-web surgery-app
docker volume ls -q --filter name=tflab | xargs docker volume rm
docker volume rm legacy-data
docker network ls -q --filter name=tflab | xargs docker network rm
docker network rm legacy-net
docker volume prune -f            # unused unnamed volumes: MongoDB leaves one per removed container

# images the labs built
docker image ls --format '{{.Repository}}:{{.Tag}}' | grep '^tflab' | xargs docker image rm

# images the labs pulled
docker image rm nginx:1.27-alpine mongo:7 mongo-express:1.0 chrislusf/seaweedfs:4.57 \
  aquasec/trivy:0.77.0 ghcr.io/terraform-linters/tflint:v0.66.0 node:22-alpine
docker image ls --format '{{.Repository}}:{{.Tag}}' | grep traefik | xargs docker image rm   # Lab 11

# build cache
docker builder prune -af
```

Notes:

- An error such as `No such container`, `No such image` or `requires at
  least 1 argument` only means that thing is already gone.
- `node:22-alpine` and `aquasec/trivy:0.77.0` are also used by my other
  lab repos: leave them if you go on with one.
- `docker volume prune` and `docker builder prune` act on the whole
  machine, not only on these labs: volumes still used by a container are
  kept, but all build cache goes.
- The local state files (`terraform.tfstate*`) and `.terraform/` folders
  in each lab are gitignored; delete them too for a fresh start:
  `find . -name 'terraform.tfstate*' -o -name .terraform` lists them. Keep
  `.terraform.lock.hcl`: it is committed on purpose.

Check: `docker ps -a`, `docker volume ls` and `docker network ls` show nothing named `tflab` or `legacy`.

## License

[MIT](LICENSE)
