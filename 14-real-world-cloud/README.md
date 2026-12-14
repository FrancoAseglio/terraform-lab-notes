# Session 14: From your laptop to a real cloud

**Work from this directory:** `cd 14-real-world-cloud`

**Goal:** connect everything from Sessions 1–13 to how Terraform is used against     
AWS, Azure and Google Cloud, and be clear about what the local labs **could not** show.     
This is mostly a **reading** session.     
The hands-on part uses real AWS code that you can format, validate, test and scan without an account.

**Starting state:** nothing.    
**Ending state:** nothing created. Only `aws-example/.terraform*` to delete.

## Golden rule

In the cloud, the plan is all you can check before you **spend money** or **break production**.     
Every habit from these labs (read the plan, look for `destroy`, check where you are) matters more there, not less.

## Prerequisites

    terraform version          # 1.11 or later
    docker version             # Step 4 only

No AWS account. `init` downloads the AWS provider (a few hundred MB).

---

## Part 1: Hands-on with code you cannot apply

### Step 1: Read, init, validate

**Do**

Read the four files in `aws-example/`.    
Each block has a comment naming the session where you met the idea. Then:

    cd aws-example
    terraform init
    terraform fmt -check -recursive
    terraform validate

**Expect**

- `init` installs `hashicorp/aws v6.x`. No credentials are needed to download it.
- `fmt` prints nothing, and `validate` says `Success! The configuration is valid.`

**Why**

Nothing in AWS code is new: variables with validation, locals, `cidrsubnet`, `for_each` over a map, `create_before_destroy`, a data source, outputs.     
The provider is different, but the language and the workflow are the same.

`default_tags` in the provider block is AWS-specific: every resource gets those tags without repeating them.     
Tags are how cloud teams track cost and ownership.

---

### Step 2: Test it with a mock provider

**Do** (in `aws-example/`)

    terraform test

**Expect**

- Three runs pass: `subnets_are_planned_per_az`, `rejects_unknown_environment`,
  `admin_port_is_not_public`.
- `Success! 3 passed, 0 failed.`

**Why**

`mock_provider "aws"` replaces AWS with a fake (Session 12). `mock_data "aws_ami"` gives the data source a believable ID.      
You can test your **logic** (subnet maths, validation, "the admin port is never public") on every commit, for free.    
What mocks cannot test is whether AWS **accepts** the configuration.     
That needs a real plan.

---

### Step 3: Try a real plan

**Do** (in `aws-example/`)

    terraform plan -input=false

**Expect**

- `Error: No valid credential sources found`, after a short wait.

**Why**

`plan` is not offline.     
It **refreshes** existing resources and reads **data sources** (the AMI lookup) through the cloud API,     
so it needs credentials even when nothing exists yet. `validate` and `test` with mocks do not.

---

### Step 4: Scan it, and compare with Session 13

**Do** (in `14-real-world-cloud/`)

    docker run --rm -v "$PWD/aws-example":/src aquasec/trivy:0.77.0 config --quiet /src

**Expect**

- `Failures: 1`: `AWS-0178 (MEDIUM): VPC does not have VPC Flow Logs enabled.`
- Compare with the **17** failures of `../13-security/scan-me/`.

**Why**

A clean scan is not the goal. **Knowing why each finding is there** is.     
Flow logs cost money and are a reasonable thing to skip in a dev VPC.      
Teams record that decision as an ignore rule with a comment (for Trivy, a `#trivy:ignore:AWS-0178` comment on the resource) instead of letting findings pile up.

Clean up: `rm -rf aws-example/.terraform aws-example/.terraform.lock.hcl`.

---

## Part 2: What changes in the cloud

### Authentication

Locally, the Docker and kind providers simply used your socket and kubeconfig.    
Cloud providers need an identity, and how you supply it matters more than any `.tf` file:

| Where | Use | Avoid |
|---|---|---|
| Your laptop | short-lived credentials from SSO (`aws sso login`, `az login`, `gcloud auth application-default login`) | long-lived access keys in `~/.aws/credentials` |
| CI/CD | **OIDC**: the pipeline proves who it is and gets temporary credentials | access keys stored as CI secrets |
| More than one account | `assume_role` in the provider block | sharing one admin identity |

Credentials **never** go in `.tf` or `.tfvars` files (Session 13).      
The provider reads them from the environment, exactly like `AWS_ACCESS_KEY_ID` in Session 9.

### State

Session 9 with real services: an S3 bucket with **versioning**, **encryption** and **public access blocked**,      
`use_lockfile = true`, access limited to the people and pipelines that apply.   
Azure uses a Storage Account (`azurerm` backend), and GCP a GCS bucket (`gcs` backend).     
HCP Terraform (and similar services) host the state and runs for you.

Structure state like Session 10: **one state per environment and per layer** (network, data, apps), so one mistake cannot reach everything.     
This is called limiting the **blast radius**.

### What these labs could not show

| In the labs | In the cloud |
|---|---|
| Resources create in seconds | Some take 10–40 minutes (databases, clusters). Providers have `timeouts` blocks |
| The API is always consistent | **Eventual consistency**: a resource just created may not be visible to the next call yet. Providers retry, but not always enough |
| Unlimited API calls | **Rate limits**: huge configurations hit them. Another reason to split states |
| No cost | Everything costs money, some of it per hour. Tools like Infracost estimate the cost of a plan |
| Docker networks | VPCs, subnets, route tables, NAT, peering: dependencies Terraform orders for you, but you must design |
| No permissions | **IAM**: every resource needs permission to create, and often an identity of its own |
| `destroy` deletes a container | `destroy` deletes **data**. Use `prevent_destroy`, the provider's `deletion_protection`, and backups |
| One person | A team: pull requests, reviews, CI, and nobody applying from a laptop |

### The CI/CD workflow

Everything from Sessions 1–13, in the order a pipeline runs it:

1. **On every pull request:** `fmt -check` → `validate` → lint (tflint) →
   scan (Trivy / Checkov) → `test` with mocks → `plan -out=tfplan`, posted as
   a comment on the PR for review.
2. **On merge:** `apply tfplan`, the **saved** plan that was reviewed (Session 1).
   If the state changed in the meantime, it fails as stale, which is what you want.
3. **On a schedule:** `plan -detailed-exitcode` (exit code `2` = changes) to
   detect **drift** (Sessions 3 and 7) and alert someone.

### Optional: an AWS emulator

[LocalStack](https://www.localstack.cloud/) emulates many AWS APIs in a Docker container.     
The AWS provider can point at it with `endpoints` settings, the way Session 9 pointed the S3 backend at SeaweedFS.     
It is useful for trying real AWS resources without an account.     
Before you depend on it, check its current licence and account requirements:     
they have changed over time, and some services need a paid plan. Emulators also behave like AWS only up to a point.     
Treat a successful apply there as a good sign, not as proof.

---

## End of Session 14: checkpoint

    rm -rf aws-example/.terraform aws-example/.terraform.lock.hcl

That is the end of the series. The interactive quiz (if present in this repository) reviews all fourteen sessions.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `init` is slow | The AWS provider is large. It is cached in `.terraform/` after the first run |
| `No valid credential sources found` on `plan` | Expected in Step 3: there is no account |
| `terraform test` tries to reach AWS | `mock_provider "aws"` is missing or misspelled in the test file |
| Trivy shows different IDs or counts | Check rules change between versions. Pin the image tag, as here |

## Done when you can, without looking

- [ ] say which commands work without credentials, and why `plan` does not
- [ ] test cloud code with a mock provider
- [ ] describe how a CI pipeline authenticates without stored keys
- [ ] describe a production state setup: backend, locking, encryption, versioning, layout
- [ ] list what local labs cannot teach: timing, consistency, limits, cost, IAM
- [ ] write down the steps of a pull-request pipeline for Terraform

## Stretch ideas

- Add a NAT gateway and route tables to `aws-example/` and a test that each
  private subnet routes through it. Validate and test without an account.
- Rewrite `aws-example/` using the community module `terraform-aws-modules/vpc/aws`
  (Session 8) and compare the size of the code.
- When you do get a cloud account: apply `aws-example/` in a sandbox, read every
  line of the plan first, and run `terraform destroy` the same day.
