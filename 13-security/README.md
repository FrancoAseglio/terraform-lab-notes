# Session 13: Security: secrets, state, and scanning

**Work from this directory:** `cd 13-security`

**Goal:** find every place a secret leaks to when it passes through Terraform,    
keep one out of state with **ephemeral** values and **write-only** arguments,    
see what Terraform refuses to do with them, and scan code for insecure settings without deploying anything.

**Starting state:** nothing from this lab.     
**Ending state:** everything destroyed, generated files removed.

Read `versions.tf` and `main.tf` (Part 1 is the classic way, Part 2 the newer way), then `snippets/misuse.tf` and `scan-me/main.tf`.

## Golden rule

**Anything Terraform can read back is in the state.**      
Treat the state as a secret, whatever `sensitive` says.     
And never put a secret in a `.tf` or `.tfvars` file that goes to git.

## Prerequisites

    terraform version          # 1.11 or later (write-only arguments)
    docker version             # Docker must be running

---

## Starting checks

    docker ps -a --filter name=tflab-sec    # nothing
    terraform init

### Bootstrap (leftovers from an earlier run)

    rm -f misuse.tf
    terraform destroy -auto-approve
    docker rm -f tflab-sec-mongo
    rm -rf .terraform terraform.tfstate*

---

## Step 1: Plan: what `sensitive` hides

**Do**

    terraform plan

**Expect**

- `ephemeral.tls_private_key.ephemeral: Opening...` and `Closing...`.
  Ephemeral resources are not in the plan's list of changes.
- `random_password.db`: `result = (sensitive value)`.
  `tls_private_key.in_state`: `private_key_pem = (sensitive value)`.
- `tls_self_signed_cert.write_only`:
  `private_key_pem_wo = (write-only attribute)` and `private_key_pem_wo_version = 1`.
- `Plan: 6 to add, 0 to change, 0 to destroy.`

**Why**

Providers mark attributes like passwords and keys as **sensitive**, and Terraform carries that mark into anything built from them (the container's `env` too).      
The plan output is safe to paste into a pull request. That says nothing yet about the **state**.

---

## Step 2: Apply, then find the password everywhere

**Do**

    terraform apply              # yes: 6 added
    PW=$(terraform output -raw db_password)
    grep -c "$PW" terraform.tfstate
    terraform state show docker_container.mongo | grep 'env '
    docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' tflab-sec-mongo | grep ROOT_PASSWORD
    docker exec tflab-sec-mongo mongosh -u root -p "$PW" --quiet --eval 'db.runCommand({ping:1}).ok'

**Expect**

- `grep -c` finds the password **3** times in the state: the `random_password`
  result, the container's `env`, and the `db_password` output.
- `state show` prints `env = (sensitive value)`: hidden from the screen, but stored.
- `docker inspect` shows `MONGO_INITDB_ROOT_PASSWORD=...` **in clear text**: anyone
  who can talk to the Docker daemon can read it.
- `mongosh` prints `1`: the password works.

**Why**

A secret that passes through Terraform the classic way ends up in **three** places you have to protect:

1. **The state**, in plain text, always (`sensitive` only hides it on screen).
2. **The target system's own metadata** (here, the container config). This
   is not Terraform's fault, but Terraform put it there.
3. **Outputs and logs**, if you expose it.

So: store state in a backend with **encryption and strict access**      
(Session 9's bucket, with encryption at rest and as few readers as possible),     
and pass secrets into containers as files or through a secrets manager, not as environment variables.

---

## Step 3: Ephemeral values and write-only arguments

**Do**

    grep -c 'BEGIN PRIVATE KEY' terraform.tfstate
    terraform state pull | jq -r '.resources[] | select(.type=="tls_self_signed_cert") | "\(.name): key in state = \(.instances[0].attributes.private_key_pem != null and .instances[0].attributes.private_key_pem != "")"'
    terraform state pull | jq '[.resources[] | select(.mode=="ephemeral")] | length'
    terraform plan

**Expect**

- `BEGIN PRIVATE KEY` appears **3** times, all from the **`in_state`** pair
  (the key resource stores it twice, and the certificate resource that used
  it stores it once more).
- `in_state: key in state = true`, `write_only: key in state = false`. Both
  certificates exist in state, but only one has its key there.
- `0` ephemeral resources in state.
- The second plan says **No changes**, even though the ephemeral key is new on
  every run.

**Why**

- An **`ephemeral`** resource is opened during a run, used, and closed. It is
  never written to the plan or state. Here it generates a key, and in real life it
  usually *reads* a secret (from Vault, AWS Secrets Manager, ...).
- A **write-only** argument (name ending `_wo`) accepts an ephemeral value.
  The provider receives it, and Terraform does not store it.
- Terraform has no stored value to compare, so it cannot detect a change. That
  is why it said "No changes" despite a fresh key. The **`_wo_version`**
  argument is how you tell it to send a new value: bump `1` to `2` to rotate.

The pattern for real secrets is:     
`ephemeral` (read or generate) → `*_wo` argument (for example `aws_db_instance.password_wo`, `kubernetes_secret_v1.data_wo`) → nothing in state.

**Try**

Change `private_key_pem_wo_version = 1` to `2` and run `terraform plan`.     
The plan shows `~ private_key_pem_wo_version = 1 -> 2 # forces replacement`:      
the version number is the only change Terraform can see. Set it back to `1`.

---

## Step 4: What Terraform refuses

**Do**

    cp snippets/misuse.tf .
    terraform plan
    rm misuse.tf

**Expect**

- `Error: Invalid use of ephemeral value`:
  `Ephemeral values are not valid for "env", because it is not a write-only attribute`.

**Why**

Terraform tracks ephemerality like it tracks sensitivity, but **strictly**.     
An ephemeral value can only flow into places that are never persisted:     
write-only arguments, provider configuration, provisioners, other ephemeral resources, and locals or outputs that are themselves ephemeral.      
If the target cannot take it safely, the plan fails. It does not quietly store the value.

Write-only arguments only exist where a provider has added them.      
The Docker provider has none yet, so a container env var can only take a normal value (Part 1).

---

## Step 5: Scan code without deploying it

**Do**

    docker run --rm -v "$PWD/scan-me":/src aquasec/trivy:0.77.0 config --quiet /src

**Expect**

- `Tests: 17 (SUCCESSES: 0, FAILURES: 17)`, with findings such as
  `AWS-0107 (HIGH): Security group rule allows unrestricted ingress from any IP address.`,
  `AWS-0180 (HIGH): Instance has Public Access enabled`,
  `AWS-0080 (HIGH): Instance does not have storage encryption enabled.`,
  and `AWS-0090 (MEDIUM): Bucket does not have versioning enabled`.
- **Not** in the list: the hard-coded `password = "SuperSecret123!"`.

**Why**

A static scanner reads the `.tf` files and compares them with a library of known bad settings.      
It needs **no account, no credentials and no `init`**, which makes it one of the few ways to practise cloud security with no cloud at all.     
Run it in CI next to `validate` and the linter (Session 12).

It also has limits. It missed a plain-text password in the code.      
Secret detection is a separate tool (a secret scanner such as gitleaks, or a pre-commit hook), and scanners do not replace review.

**Try**

Fix one finding in `scan-me/main.tf` (for example, change `cidr_blocks` on the SSH rule to `["10.0.0.0/8"]`) and scan again. One fewer failure.

---

## Step 6: Keep secrets out of git

**Do** (once the repository exists)

    git check-ignore -v terraform.tfstate .terraform/ secret.tfvars local.auto.tfvars
    git status --short

**Expect**

- Each path is matched by a line in the repository's `.gitignore`.
- `git status` shows no state files and no `.terraform/`.

**Why**

The most common Terraform leak is not clever. It is a state file or a `.tfvars` with real passwords committed by accident.      
The `.gitignore` at the root of this repository excludes state, plans, `.terraform/`, `*.auto.tfvars` and `secret.tfvars`.      
In your own projects, set it up **before** the first commit.     
Removing a secret from git history afterwards is painful, and you have to rotate the secret anyway.

---

## End of Session 13: checkpoint

    terraform destroy            # yes: 6 destroyed
    docker ps -a --filter name=tflab-sec    # nothing
    rm -rf .terraform terraform.tfstate*

Session 14 (`../14-real-world-cloud/`) maps everything so far onto real clouds.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Unsupported argument "private_key_pem_wo"` | Provider too old: `terraform init -upgrade`. Terraform must be 1.11+ |
| `Invalid use of ephemeral value` | Expected in Step 4. Elsewhere: the target argument is not write-only |
| `mongosh` fails to authenticate | Mongo was still initialising. Wait a few seconds and retry |
| `grep -c` prints `0` | `$PW` is empty: run `terraform output -raw db_password` alone |
| Trivy image tag not found | Use another tag from `aquasec/trivy`, or `brew install trivy` and run `trivy config scan-me` |

## Done when you can, without looking

- [ ] list where a secret ends up when passed through Terraform the classic way
- [ ] explain what `sensitive` does and does not protect
- [ ] explain ephemeral resources and write-only arguments, and why `_wo_version` exists
- [ ] predict when Terraform rejects an ephemeral value
- [ ] scan Terraform code with no cloud account, and say what scanners miss
- [ ] set up `.gitignore` for a new Terraform repository

## Stretch ideas

- Make the database password an **ephemeral input variable**
  (`variable "db_password" { ephemeral = true }`) and see where Terraform lets you use it.
- Run `docker run --rm -v "$PWD":/src aquasec/trivy:0.77.0 fs --scanners secret /src`
  on this folder and compare it with the `config` scan.
- Move the Mongo password from `env` to a file in the container using the
  `upload` block and `MONGO_INITDB_ROOT_PASSWORD_FILE`. Is it still in state?
