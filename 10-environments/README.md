# Session 10: Environments: workspaces vs one directory each

**Work from this directory:** `cd 10-environments`

**Goal:** run the same app as **dev** and **prod**, each with its own state,
in the two common ways: **workspaces** (one configuration, several states)
and **one directory per environment** (several small configurations calling
one module). Then compare them and know when to use which.

**Starting state:** nothing from this lab. Ports 3100, 3200, 3300, 3400,
8181 and 8381 free.
**Ending state:** everything destroyed, workspaces deleted.

| Path | What it is |
|---|---|
| `modules/stack/` | the whole app for one environment. Used by both approaches |
| `workspaces/` | approach 1: one configuration, settings chosen by workspace name |
| `envs/dev/`, `envs/prod/` | approach 2: one directory per environment |

Read `modules/stack/main.tf`, then `workspaces/main.tf`, then the two files in `envs/`.

## Golden rule

Before any `apply` or `destroy`, know **which environment** you are about to
change. With workspaces, that means `terraform workspace show`. With
directories, `pwd`.

## Prerequisites

    terraform version          # 1.10 or later
    docker version             # Docker must be running

Each environment builds the app from `../app` and runs its own MongoDB. Prod
has no Mongo Express. In dev, its login is `admin` / `change-me-local-only`
(a module variable), which is fine on your laptop only.

---

## Starting checks

    docker ps -a --filter name=tflab        # nothing
    ls workspaces envs/dev envs/prod        # main.tf only

### Bootstrap (leftovers from an earlier run)

For each of `workspaces/` (in every workspace), `envs/dev/` and `envs/prod/`:
`terraform destroy -auto-approve`. Then:

    docker rm -f $(docker ps -aq --filter name=tflab)
    rm -rf workspaces/.terraform* workspaces/terraform.tfstate.d envs/*/.terraform* envs/*/terraform.tfstate*

---

## Step 1: Workspaces, starting with `default`

**Do**

    cd workspaces
    terraform init
    terraform workspace show
    terraform plan

**Expect**

- `terraform workspace show` prints `default`: every configuration starts in it.
- The plan fails: `Error: Resource precondition failed`,
  `Workspace "default" has no settings. Use: terraform workspace select dev (or prod).`

**Why**

A **workspace** is a named state for the same configuration. The code
reads the name through `terraform.workspace` and looks up that environment's
settings in a map.

The `precondition` on `terraform_data.workspace_guard` makes sure nobody
creates resources in `default` by mistake. Without it, `default` would happily
build a third, unnamed environment.

---

## Step 2: Two environments from one directory

**Do** (in `workspaces/`)

    terraform workspace new dev
    terraform apply              # yes: 9 added
    terraform workspace new prod
    terraform plan
    terraform apply              # yes: 7 added
    terraform workspace list
    find . -name '*.tfstate' -not -path './.terraform/*'
    docker ps --filter name=tflab-ws --format '{{.Names}}\t{{.Ports}}'

**Expect**

- `Created and switched to workspace "dev"!`, then 9 resources (with Mongo Express).
- In `prod`, the plan shows **7 to add**, not "No changes": prod's state is
  empty, even though dev is running.
- `workspace list` shows `default`, `dev` and `* prod` (the `*` marks the current one).
- Two state files: `terraform.tfstate.d/dev/terraform.tfstate` and
  `terraform.tfstate.d/prod/terraform.tfstate`.
- Five containers: dev's on `3100` and `8181`, prod's on `3200`.

**Why**

Each workspace has its **own state**, stored next to the others (here under
`terraform.tfstate.d/`; in S3, under a key prefix). The **code** is shared:
every workspace always runs exactly the same `.tf` files, and only the
lookup in `local.settings` differs.

---

## Step 3: The workspace trap

**Do** (in `workspaces/`, still on `prod`)

    terraform output workspace
    terraform workspace select dev
    terraform workspace delete dev
    terraform workspace select prod
    terraform workspace delete dev

**Expect**

- `"prod"`, then `Switched to workspace "dev".`
- Deleting the current workspace is refused: `You cannot delete the currently active workspace.`
- From `prod`: `Error: Workspace is not empty`. Terraform will not drop a state
  that still tracks resources.

**Why**

The workspace you are on is **invisible**: it lives in
`.terraform/environment`, not in the command you type. `terraform destroy` in
the wrong terminal destroys the wrong environment, and nothing in the command
warns you. That is the main criticism of workspaces for environments. Put
`terraform workspace show` in your shell prompt, or check it every time.

---

## Step 4: One directory per environment

**Do**

    cd ../envs/dev
    terraform init
    terraform apply              # yes: 8 added
    cd ../prod
    terraform init
    terraform apply              # yes: 6 added
    terraform output
    cd ..
    diff dev/main.tf prod/main.tf

**Expect**

- Dev: app on `3300` and Mongo Express on `8381`. Prod: app on `3400` only, and
  `mongo_express_url` is missing from its outputs (it is `null`).
- `diff` shows the **entire** difference between the environments: names,
  ports, and the line for the admin UI. Everything else is in the module.

**Why**

Each directory is an ordinary, separate configuration with its own state
(in a real setup, its own backend key). The shared logic lives in the
module, and each environment's file is small and shows exactly what is
special about that environment.

What this buys you:

- **What you see is what you change.** `pwd` tells you the environment.
- **Environments can differ on purpose:** prod can pin an older module version
  (`source = "git::...?ref=v1.4.0"`) while dev tries `v1.5.0`. Promoting a change
  is a reviewed edit to prod's file.
- **Access can differ:** CI can use different credentials per directory.

The cost: a little repetition (each env repeats the provider and the
backend), and you have to keep the directories aligned.

---

## Step 5: Compare

| | Workspaces | Directory per environment |
|---|---|---|
| Code | identical for all | shared module, small per-env files |
| Which env am I on? | hidden (`workspace show`) | visible (`pwd`) |
| Different module version per env | no | yes |
| Different backend / credentials per env | hard | easy |
| Good for | short-lived copies of the same thing (a test stack per branch or per developer) | long-lived environments like dev, staging and prod |

HashiCorp's own documentation says workspaces are **not** a good fit when
environments need separate credentials or access control. That is almost
always true of production.

---

## End of Session 10: checkpoint

    terraform destroy            # in envs/prod: yes, 6 destroyed
    cd ../dev && terraform destroy          # yes, 8 destroyed
    cd ../../workspaces
    terraform workspace select prod && terraform destroy    # yes, 7 destroyed
    terraform workspace select dev  && terraform destroy    # yes, 9 destroyed
    terraform workspace select default
    terraform workspace delete dev
    terraform workspace delete prod
    docker ps -a --filter name=tflab        # nothing
    cd .. && rm -rf workspaces/.terraform* workspaces/terraform.tfstate.d envs/*/.terraform* envs/*/terraform.tfstate*

Session 11 (`../11-kubernetes-helm/`) moves from Docker to Kubernetes.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Resource precondition failed ... has no settings` | You are in `default` or a typo'd workspace: `terraform workspace list`, then `select` |
| Plan wants to create everything that already runs | Wrong workspace, or wrong directory: each one has its own state |
| `Workspace is not empty` | Destroy its resources first (`select` it, then `destroy`) |
| `port is already allocated` | Another environment or lab uses it: `docker ps --format '{{.Names}} {{.Ports}}'` |
| `Module not installed` | Run `terraform init` in **this** directory. Every directory is initialised separately |

## Done when you can, without looking

- [ ] create, list, select and delete workspaces, and say where their state lives
- [ ] use `terraform.workspace` to choose per-environment settings
- [ ] guard against running in `default`
- [ ] set up one directory per environment around a shared module
- [ ] explain which approach suits long-lived environments, and why

## Stretch ideas

- Add a `staging` environment both ways. Count the files you had to touch.
- In `envs/`, change `modules/stack` (e.g. add a label) and plan **dev only**.
  What would you need so that prod keeps the old module until you promote it?
- Put the current workspace in your shell prompt
  (`[ -f .terraform/environment ] && cat .terraform/environment`).
