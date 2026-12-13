# Session 4: State surgery: import, moved, removed, replace

**Work from this directory:** `cd 04-state-surgery`

**Goal:** change what Terraform manages **without** recreating things:     
adopt objects created by hand, rename resources in code, stop managing something without deleting it, and force a recreation on purpose.     
Each of these goes through a plan you can review.

**Starting state:** nothing from this lab. No containers named `legacy-web` or `surgery-app`, no volume named `legacy-data`.    
**Ending state:** everything destroyed. The lab's files restored as they were.

Read `versions.tf`, `main.tf`, `import.tf` and the files in `snippets/` before starting.

## Golden rule

Before any `apply`, **read the plan**, and in this session look hardest at one word: **`destroy`**.     
Every step here is meant to end with `0 to destroy` unless the step says otherwise.

## Prerequisites

    terraform version          # 1.10 or later
    docker version             # Docker must be running

Ports **8090** and **8091** must be free.     
`nginx:1.27-alpine` is pulled from Docker Hub the first time.

---

## Starting checks

    docker ps -a --filter name=legacy-web --filter name=surgery-app   # none
    docker volume ls --filter name=legacy-data                        # none
    ls                         # no generated.tf, legacy.tf, moved.tf, removed.tf

### Bootstrap (leftovers from an earlier run)

    terraform destroy -auto-approve
    docker rm -f legacy-web surgery-app
    docker volume rm legacy-data
    rm -rf .terraform terraform.tfstate* generated.tf legacy.tf moved.tf removed.tf

Then restore `main.tf` and `import.tf` (`git checkout -- main.tf import.tf`).

---

## Step 1: Some things already exist

**Do**

Pretend a colleague created these by hand months ago:

    docker volume create --label owner=ops legacy-data
    docker run -d --name legacy-web -p 8090:80 nginx:1.27-alpine

Now apply this lab's own configuration:

    terraform init
    terraform apply              # yes
    terraform state list
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8091
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8090

**Expect**

- `Apply complete! Resources: 2 added`: the image and `surgery-app`.
- `state list` shows `docker_container.app` and `docker_image.nginx`, and
  nothing about `legacy-web` or `legacy-data`.
- Both `curl` commands print `200`. Two web servers are running, but Terraform knows about only one.

**Why**

Terraform manages **only what is in its state**.     
Objects created any other way (by hand, by a script, by another tool) are invisible to it until you **import** them.

---

## Step 2: Import a volume, with generated code

**Do**

In `import.tf`, uncomment the **Step 2** `import` block (the volume). Then:

    terraform plan -generate-config-out=generated.tf
    cat generated.tf
    terraform apply              # yes
    terraform plan

**Expect**

- The plan says `# docker_volume.data will be imported` and
  `# (config will be generated)`: `Plan: 1 to import, 0 to add, 0 to change, 0 to destroy.`
- `generated.tf` holds a `docker_volume "data"` resource written by Terraform,
  including the `owner = ops` label read from Docker.
- `Apply complete! Resources: 1 imported`.
- The last plan says **No changes**: the code and the real volume agree.

**Why**

An `import` block is code: it goes through `plan`, can be reviewed in a pull request, and imports when applied.      
(The older `terraform import` command changes state right away, with no plan.)

`-generate-config-out` writes a first draft of the resource for you.     
Treat it as a draft: it is written by a machine and includes every attribute, defaults too.     
Clean it up and move it into your own files.

---

## Step 3: Import a container, and spot the trap

**Do**

In `import.tf`, uncomment the **Step 3** `import` block (the container).     
It takes the container ID from a variable:

    export TF_VAR_legacy_id=$(docker inspect -f '{{.Id}}' legacy-web)
    terraform plan -generate-config-out=legacy.tf

**Read the plan. Do not apply it.**

**Expect**

- `# docker_container.legacy must be replaced`, then
  `# Warning: this will destroy the imported resource`.
- The cause: `+ env = (known after apply) # forces replacement`.
- `Plan: 1 to import, 1 to add, 0 to change, 1 to destroy.`
- Look in `legacy.tf`: the port mapping `8090 -> 80` is **missing**.

Now replace the generated draft with a hand-written one:

    cp snippets/legacy.tf .
    terraform plan
    terraform apply              # yes
    docker ps --filter name=legacy-web --format '{{.ID}} {{.Ports}}'
    echo $TF_VAR_legacy_id | cut -c1-12

**Expect**

- `# docker_container.legacy will be updated in-place`:
  `Plan: 1 to import, 0 to add, 1 to change, 0 to destroy.`
- After apply, the container **ID is the same** as before (the two lines match),
  and `8090->80` is still published.

**Why**

Import reads whatever the **provider** can read back.      
The Docker provider does not read back a container's `env` or its `ports`.     
With only the draft code, the next plan sees "env must be set" and "ports must be added".     
Changing either one means a new container, so this import plan would have **deleted the thing you were trying to adopt**.

`lifecycle { ignore_changes = [env, ports] }` tells Terraform not to compare those attributes.     
That makes the import safe, at the cost of no longer managing them.     
Every provider has gaps like this: **an import plan must end with `0 to destroy`.**

---

## Step 4: Rename a resource: `moved`

**Do**

In `main.tf`, rename `resource "docker_container" "app"` to
`resource "docker_container" "frontend"`. Change only that label. Then:

    terraform plan

**Expect**

- `# docker_container.app will be destroyed` and
  `# docker_container.frontend will be created`: `1 to add, 1 to destroy`.

Do **not** apply. Tell Terraform it is the same object:

    cp snippets/moved.tf .
    terraform plan
    terraform apply              # yes
    terraform state list

**Expect**

- `# docker_container.app has moved to docker_container.frontend`, and
  `Plan: 0 to add, 0 to change, 0 to destroy.`
- `state list` shows `docker_container.frontend`. The container itself was never touched.

**Why**

Terraform identifies objects **by address**.      
Rename the address and, from Terraform's point of view, the old object is gone and a new one is wanted.      
A `moved` block records the rename in code.     
It shows in the plan, works for everyone who pulls your change, and is how you refactor safely     
(renames, moving resources into modules, `count` to `for_each`).

Leave `moved` blocks in place for a while: anyone whose state still has the old address needs them.

---

## Step 5: The CLI way, and why it is riskier

**Do**

    terraform state mv -dry-run docker_volume.data docker_volume.legacy_data

**Expect**

- `Would move "docker_volume.data" to "docker_volume.legacy_data"`, and nothing
  changes (`-dry-run`).

**Why**

`terraform state mv` and `terraform state rm` edit state **immediately**: no plan, no review, nothing for a teammate to see in the code.      
If the code is not changed to match, the next plan destroys and recreates.     
Prefer `moved`, `removed` and `import` blocks.     
Keep the CLI commands for emergencies, and back up the state first (`terraform state pull > backup.tfstate`).

---

## Step 6: Stop managing without destroying: `removed`

**Do**

The imports are done.     
Delete their blocks and the container's code, then declare the removal:

    rm import.tf legacy.tf
    unset TF_VAR_legacy_id
    cp snippets/removed.tf .
    terraform plan
    terraform apply              # yes
    terraform state list
    docker ps --filter name=legacy-web

**Expect**

- `# docker_container.legacy will no longer be managed by Terraform, but will not be destroyed`
  and `Plan: 0 to add, 0 to change, 0 to destroy.`
- A `Warning: Some objects will no longer be managed by Terraform`.
- `state list` no longer shows `docker_container.legacy`, but `docker ps`
  shows `legacy-web` still **Up**.

**Why**

Deleting the code alone would plan a **destroy**.     
A `removed` block with `destroy = false` says "forget it, leave it running".     
Use this when handing a resource to another team or another configuration.

Without the `removed` block, the CLI equivalent would be
`terraform state rm docker_container.legacy`.

---

## Step 7: Force a recreation: `-replace`

**Do**

    docker ps --filter name=surgery-app --format '{{.ID}}'
    terraform apply -replace=docker_container.frontend      # yes
    docker ps --filter name=surgery-app --format '{{.ID}}'

**Expect**

- `# docker_container.frontend will be replaced, as requested`:
  `1 to add, 0 to change, 1 to destroy`.
- A **different** container ID afterwards.

**Why**

Sometimes an object is broken in a way Terraform cannot see (a corrupted process, a server that needs a fresh boot).     
`-replace` recreates it through a normal, reviewable plan. It replaces the old `terraform taint` command.

---

## End of Session 4: checkpoint

    terraform destroy            # yes: 3 destroyed
    docker volume ls --filter name=legacy-data     # gone: it was managed
    docker ps --filter name=legacy-web             # still running: it was not
    docker rm -f legacy-web

Notice that `destroy` deleted the volume you **imported**.     
Once imported, it belongs to Terraform like everything else.

Then restore the lab files:

    rm -rf .terraform terraform.tfstate* generated.tf moved.tf removed.tf
    git checkout -- main.tf import.tf      # or undo the edits by hand

Session 5 (`../05-meta-arguments/`) starts from scratch.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `The container name "/surgery-app" is already in use` | A leftover from an earlier run: `docker rm -f surgery-app` |
| `Cannot connect to the Docker daemon` | Start Docker Desktop and wait until `docker version` shows a Server |
| `Cannot import non-existent remote object` | The ID is wrong or empty. `echo $TF_VAR_legacy_id`, then set it again |
| `Configuration for import target does not exist` | An `import` block points to a resource that has no code and no `-generate-config-out` |
| `-generate-config-out` refuses: file exists | It never overwrites. Delete the old file first |
| After Step 6 the container is planned for import again | The Step 3 `import` block is still there. Delete `import.tf` |
| Port already allocated | `lsof -i :8090` / `lsof -i :8091` |

## Done when you can, without looking

- [ ] import an existing object with an `import` block, and generate a draft config
- [ ] read an import plan and refuse one that destroys
- [ ] explain why a provider might not read back every attribute, and use `ignore_changes`
- [ ] rename a resource with `moved` and get a plan with no changes
- [ ] stop managing an object with `removed` and `destroy = false`
- [ ] say when `state mv` / `state rm` are still needed, and what to do first
- [ ] recreate one object with `-replace`

## Stretch ideas

- Create a network by hand (`docker network create legacy-net`), import it,
  and compare the generated code with what you would write yourself.
- Turn `docker_container.frontend` into `docker_container.web["frontend"]`
  using `for_each = toset(["frontend"])` and a `moved` block, with no changes
  in the plan.
- Import the volume with the old CLI (`terraform import docker_volume.data legacy-data`)
  and compare: no plan, no review.
