# Session 9: Remote state and locking

**Work from this directory:** `cd 09-remote-state-locking`

**Goal:** move state off your laptop into an S3 bucket, migrate an existing
state without losing it, watch the lock work across machines, and let one
configuration read another's outputs. All of this runs on a local
S3-compatible server, so no cloud account is needed.

**Starting state:** nothing from this lab. Port 8333 free.
**Ending state:** both configurations destroyed, the S3 server and its volume
removed.

This lab has **two configurations** and one shared settings file:

| Path | What it is |
|---|---|
| `network/` | owns a Docker network. Starts with **local** state |
| `web/` | a web server on that network. Reads `network`'s outputs |
| `s3.hcl` | backend settings shared by both |
| `snippets/backend.tf` | the block that moves `network/` to S3 in Step 3 |

Read `s3.hcl`, `network/main.tf`, `snippets/backend.tf` and `web/main.tf` first.

## Golden rule

Before any `apply` or `destroy`, know **which directory you are in** and
**which state it uses**. In this session the same machine has two
configurations, and their state is no longer in the folder.

## Prerequisites

    terraform version          # 1.10 or later (for use_lockfile)
    docker version             # Docker must be running
    lsof -i :8333              # prints nothing

You need **two terminals** for Step 4.

The S3 server is [SeaweedFS](https://github.com/seaweedfs/seaweedfs) (Apache 2.0).
Terraform's `s3` backend talks to it exactly as it would to AWS S3.

---

## Starting checks

    docker ps -a --filter name=tflab        # nothing
    ls network web                          # main.tf only, no state, no backend.tf

### Bootstrap (leftovers from an earlier run)

    docker rm -f tflab-web tflab-s3
    docker network rm tflab-shared-net
    docker volume rm tflab-s3-data
    rm -rf network/.terraform* network/terraform.tfstate* network/backend.tf web/.terraform*

---

## Step 1: The bucket, which Terraform cannot create for itself

**Do**

Start the S3 server, then create the bucket:

    docker run -d --name tflab-s3 -p 8333:8333 -v tflab-s3-data:/data chrislusf/seaweedfs:4.57 server -s3 -dir=/data
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8333       # repeat until 200
    echo "s3.bucket.create -name tfstate" | docker exec -i tflab-s3 weed shell
    curl -s localhost:8333/ | grep -o '<Name>[^<]*'

Every terminal you use for this lab needs credentials in its environment. This
local server accepts any values:

    export AWS_ACCESS_KEY_ID=tflab AWS_SECRET_ACCESS_KEY=tflab

**Expect**

- `curl` returns `200` after a few seconds.
- `created bucket tfstate`, and the listing shows `<Name>tfstate`.

**Why**

The backend stores the state, so it must exist **before** `terraform init`.
That makes it a chicken-and-egg problem: the bucket that holds state cannot
be managed by the configuration that stores its state there. Real teams create
it once, by hand or with a small separate "bootstrap" configuration that keeps
**local** state, and then protect it carefully (versioning, `prevent_destroy`,
strict access).

Credentials come from **environment variables**, never from `.tf` files, so
they stay out of the code and out of the state.

---

## Step 2: Apply with local state

**Do**

    cd network
    terraform init
    terraform apply              # yes: 2 added
    ls

**Expect**

- `Apply complete! Resources: 2 added`: the network and a `time_sleep`.
- `terraform.tfstate` is in the folder, as in every session so far.

**Why**

Local state works for one person on one laptop. It fails as soon as a second
person or a CI pipeline runs the same code: each has its own state, and neither
knows what the other created.

---

## Step 3: Migrate the state to S3

**Do** (in `network/`)

    cp ../snippets/backend.tf .
    terraform plan
    terraform init -migrate-state -backend-config=../s3.hcl      # answer: yes
    ls -la
    curl -s 'localhost:8333/tfstate?list-type=2' | grep -o '<Key>[^<]*'
    terraform state list
    terraform plan

**Expect**

- The first `plan` refuses: `Error: Backend initialization required, please run "terraform init"`.
- `init` asks `Do you want to copy existing state to the new backend?` and,
  after `yes`, reports `Successfully configured the backend "s3"!`.
- In the folder, `terraform.tfstate` is now **0 bytes**, and
  `terraform.tfstate.backup` holds the old copy.
- The bucket holds `network/terraform.tfstate`.
- `state list` still shows both resources, and `plan` says **No changes**.
  Nothing was recreated.

**Why**

The backend decides **where** the state lives. It is not part of what you
manage. Changing it needs `init`, and moving existing state needs
`-migrate-state`, which copies it across after asking first.

`backend "s3" { key = ... }` plus `-backend-config=../s3.hcl` is a
**partial configuration**. The settings shared by every configuration live in
one file, and each configuration only sets its own `key`. Two configurations
with the same key would overwrite each other's state.

After a successful migration, delete the leftovers:
`rm terraform.tfstate terraform.tfstate.backup`. The real state is in the bucket now.

---

## Step 4: The lock, across "machines"

**Do**

In **terminal A** (in `network/`):

    terraform apply -auto-approve -replace=time_sleep.slow -var sleep=30s

While it runs, in **terminal B** (in `network/`, with the same `export`):

    curl -s 'localhost:8333/tfstate?list-type=2' | grep -o '<Key>[^<]*'
    terraform plan -var sleep=30s

**Expect**

- While A runs, the bucket holds a second object,
  **`network/terraform.tfstate.tflock`**.
- B fails: `Error: Error acquiring the state lock`, with
  `StatusCode: 412` and `Path: tfstate/network/terraform.tfstate`, plus the
  lock ID and who holds it.
- When A finishes, the lock is released and B's commands work again.

**Why**

`use_lockfile = true` makes Terraform create the `.tflock` object with a
**conditional write** ("only if it does not exist yet"). A second writer gets
`412 Precondition Failed`, which means the lock is taken. This is what stops two
people, or a person and CI, from applying the same state at once, even from
different machines.

Before Terraform 1.10, the S3 backend needed a separate DynamoDB table for
locking. You will still see that in older code (`dynamodb_table = ...`). Today
it is deprecated in favour of `use_lockfile`.

---

## Step 5: A new laptop, the same state

**Do** (in `network/`)

    rm -rf .terraform
    terraform init -backend-config=../s3.hcl
    terraform state list
    terraform plan

**Expect**

- `init` connects to the bucket again: `Successfully configured the backend "s3"!`.
- `state list` shows both resources, and `plan` says **No changes**.

**Why**

Deleting `.terraform/` is what a fresh clone looks like: no local state at all.
Everything Terraform needs is in the bucket, so any teammate (or CI job) with
the code, the backend settings and credentials sees the same state.
`.terraform/terraform.tfstate` only remembers *which backend* this folder uses.

---

## Step 6: Read another configuration's outputs

**Do**

    cd ../web
    terraform init -backend-config=../s3.hcl
    terraform plan
    terraform apply              # yes: 2 added
    docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' tflab-web
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8092
    curl -s 'localhost:8333/tfstate?list-type=2' | grep -o '<Key>[^<]*'

**Expect**

- The plan starts with `data.terraform_remote_state.network: Reading...` and
  shows `network_used = "tflab-shared-net"`.
- The container joined `tflab-shared-net`, and `curl` returns `200`.
- The bucket now holds two states: `network/terraform.tfstate` and
  `web/terraform.tfstate`.

**Why**

`terraform_remote_state` is a data source that reads the **outputs** of another
state. It can read them but never change them. This is how separate
configurations (network, databases, apps), often owned by different teams,
share values without sharing a state.

The catch: Terraform does **not** see dependencies **between** states. In
`network/`, run `terraform plan -destroy`. It happily plans to destroy the
network that `web` is using.

---

## End of Session 9: checkpoint

Destroy in **reverse dependency order**: consumers first.

    terraform destroy                  # in web/: yes, 2 destroyed
    cd ../network
    terraform destroy                  # yes, 2 destroyed
    cd ..
    docker rm -f tflab-s3
    docker volume rm tflab-s3-data
    rm -rf network/.terraform* network/terraform.tfstate* network/backend.tf web/.terraform*

What happens in the wrong order: destroying `network` first times out
(`timeout while waiting for state to become 'removed'`), because a container
is still attached. Worse, the network's state loses its outputs, so `web` can
no longer even plan (`outputs is object with no attributes`). Recovering means
re-applying `network`, then destroying in the right order.

Session 10 (`../10-environments/`) runs the app twice, as dev and prod.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `No valid credential sources found` | `export AWS_ACCESS_KEY_ID=tflab AWS_SECRET_ACCESS_KEY=tflab` in **this** terminal |
| `connection refused` on `localhost:8333` | The S3 server is not running or still starting: `docker logs tflab-s3` |
| `NoSuchBucket` | Step 1's bucket command was not run (or the volume was deleted) |
| `Backend initialization required` | You added or changed `backend`: `terraform init -backend-config=../s3.hcl` |
| `Error acquiring the state lock` with nothing running | A crashed run left `*.tflock`. Confirm nothing runs, then `terraform force-unlock <ID>` |
| `web` plan: `outputs is object with no attributes` | `network` has no state (destroyed, or never applied). Apply `network` first |
| `chrislusf/seaweedfs:4.57` not found | Use another tag from Docker Hub. The lab needs only the S3 API |

## Done when you can, without looking

- [ ] explain why local state fails for teams
- [ ] configure an S3 backend with a partial configuration and a unique `key`
- [ ] migrate local state to a backend without recreating anything
- [ ] explain how `use_lockfile` locks, and what it replaced
- [ ] read another configuration's outputs with `terraform_remote_state`
- [ ] say why the order of destroys across configurations matters

## Stretch ideas

- Real state buckets always have **versioning** on, so every old state can be
  restored. Run `echo help | docker exec -i tflab-s3 weed shell` and look for
  the bucket commands. Then read the AWS docs on S3 versioning to see what it
  protects against.
- Migrate `network/` **back** to local state: delete `backend.tf` and run
  `terraform init -migrate-state`.
- Replace `terraform_remote_state` in `web/` with a `docker_network` **data source**
  looked up by name. Which approach couples the two configurations less?
