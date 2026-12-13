# Session 8: Modules

**Work from this directory:** `cd 08-modules`

**Goal:** split the Session 7 app into reusable modules. Write two local
modules, use one of them twice, connect modules through their outputs, use a
module from the public Registry, and see how versions and encapsulation work.

**Starting state:** nothing from this lab. Ports 3000 and 8081 free (destroy
Session 7 first).
**Ending state:** everything destroyed.

Read in this order: `main.tf` (the caller), then `modules/mongo/` and
`modules/service/` (`variables.tf`, `main.tf`, `outputs.tf` in each).

## Golden rule

Before any `apply` or `destroy`, **read the plan**. With modules, also read
the **address**: `module.app.docker_container.this` tells you which call
created what.

## Prerequisites

    terraform version          # 1.10 or later
    docker version             # Docker must be running

`init` downloads one module from the Terraform Registry (`cloudposse/label/null`)
as well as the Docker provider.

---

## Starting checks

    docker ps -a --filter name=tflab        # nothing
    lsof -i :3000 -i :8081                  # nothing

### Bootstrap (leftovers from an earlier run)

    terraform init && terraform destroy -auto-approve
    rm -rf .terraform terraform.tfstate*

---

## Step 1: What `init` does with modules

**Do**

    terraform init
    ls .terraform/modules
    jq -c '.Modules[] | {Key, Source, Version, Dir}' .terraform/modules/modules.json

**Expect**

- `Initializing modules...`, then
  `Downloading registry.terraform.io/cloudposse/label/null 0.25.0 for label...`.
- `- mongo in modules/mongo`, `- app in modules/service`,
  `- mongo_express in modules/service`: local modules are **not** copied.
- `.terraform/modules/` holds only `label` (the downloaded one) and `modules.json`.
- `modules.json` lists every module call: its key, source, version (only for the
  Registry one) and the directory it is loaded from.

**Why**

A **module** is a directory of `.tf` files. The directory you run Terraform in
is the **root module**. Every `module` block calls another one, and gives it
values for its variables.

| Source | Example | Version |
|---|---|---|
| local path | `./modules/mongo` | no: it is your code |
| Terraform Registry | `cloudposse/label/null` | yes, with `version = ...` |
| Git | `git::https://...//path?ref=v1.2.0` | the `ref` |

Changed a `source` or `version`? Run `terraform init` again (or `terraform get`
for modules only).

---

## Step 2: Plan and apply

**Do**

    terraform plan
    terraform apply              # yes: 8 added
    terraform output
    terraform state list
    docker ps --filter label=namespace=tflab --format '{{.Names}}\t{{.Ports}}'
    curl -s -X POST localhost:3000/items -H 'Content-Type: application/json' -d '{"name":"from-a-module"}'; echo

**Expect**

- The same 8 objects as Session 7, now with **module addresses**:
  `module.app.docker_container.this`, `module.mongo.docker_volume.data`,
  `module.mongo_express.docker_image.this`, and the network at the root:
  `docker_network.app`.
- Every name starts with `tflab-dev-items`, built by the `label` module.
- `docker ps --filter label=namespace=tflab` finds all three containers: the
  labels came from the module's `tags` output.
- The app works exactly as before.

**Why**

`module "app"` and `module "mongo_express"` both use `./modules/service`. One
builds its image from `../app` and the other pulls one, because the module
branches on `build_context`. Each call gets its **own** copy of the module's
resources and state, under its own address.

`MONGO_HOST = module.mongo.host` connects two modules: one module's output is
another's input. Terraform orders them from that reference, like it does
for resources.

`module "label"` creates nothing. It is a module that only computes values:
naming rules written once, shared by every team that uses it.

---

## Step 3: Encapsulation, the module's public interface

**Do**

    terraform console

    module.mongo
    module.label.tags
    exit

Then create a file `bad.tf` with:

    output "inside" {
      value = module.mongo.docker_container.mongo.name
    }

and run:

    terraform validate
    rm bad.tf

**Expect**

- `module.mongo` shows **only** its four outputs: `database`, `host`, `port`,
  `volume_name`.
- `module.label.tags`: `Name`, `Namespace`, `Stage`.
- `validate` fails with `Unsupported attribute`:
  `module.mongo is object with 4 attributes`.

**Why**

From outside, a module is its **variables** (inputs) and **outputs** (results).
Its resources are private. That is what makes it reusable: callers depend on
the interface, so you can change the inside (rename resources, add a
healthcheck) without breaking them. To expose something more, add an output.

---

## Step 4: One change in a module, every caller affected

**Do**

In `modules/service/main.tf`, in the container's `dynamic "labels"` block,
change `for_each = var.labels` to:

    for_each = merge(var.labels, { module = "service" })

Then:

    terraform plan

**Expect**

- `# module.app.docker_container.this must be replaced` **and**
  `# module.mongo_express.docker_container.this must be replaced`.
- Nothing under `module.mongo` changes: it does not use this module.
- `Plan: 2 to add, 0 to change, 2 to destroy.`

Undo the edit (`for_each = var.labels`) and check that `terraform plan` shows **No changes**.

**Why**

Changing a module changes **every** place that calls it. With local modules,
that happens on the next plan, for every caller at once. This is why shared
modules usually live in their own repository with **version tags**: each
caller moves to the new version when it is ready, and reads its own plan.

---

## Step 5: Versions

**Do**

In `main.tf`, change the `label` module's version to `"~> 0.26"`, then:

    terraform plan
    terraform init

Put it back to `"0.25.0"` and run `terraform init` again.

**Expect**

- `plan` refuses: `Error: Module version requirements have changed`.
  The installed version no longer matches. Run `init`.
- `init` fails too: `Error: Unresolvable module version constraint`. No published
  version matches `~> 0.26`.
- After restoring `0.25.0`, `init` succeeds.

**Why**

Registry modules are versioned like providers, with the same constraint syntax.
Pin **exact** versions for modules from outside your team (a module's
new version can change resources, not only fix bugs), and upgrade on purpose,
reading the plan. Unlike providers, module versions are **not** recorded in
`.terraform.lock.hcl`. The `version` argument is your only pin.

---

## End of Session 8: checkpoint

    terraform destroy            # yes: 8 destroyed
    docker ps -a --filter name=tflab        # nothing
    rm -rf .terraform terraform.tfstate*

Session 9 (`../09-remote-state-locking/`) moves state off your disk.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Module not installed` | `terraform init`. A failed `init` (Step 5) can leave a module uninstalled |
| `Module version requirements have changed` | You edited `version`: run `terraform init` |
| `Unresolvable module version constraint` | No published version matches. Check the module's page on registry.terraform.io |
| `Unsupported attribute` on `module.x.something` | It is not an output of that module. Add an output, or use one that exists |
| `Unsupported argument` in a `module` block | The module has no variable with that name: check its `variables.tf` |
| `port is already allocated` | Session 7 or the Docker labs are still running |

## Done when you can, without looking

- [ ] explain root module, child module, inputs and outputs
- [ ] call a local module and a Registry module, and say how each is versioned
- [ ] read a module address in a plan
- [ ] pass one module's output to another module
- [ ] explain why module internals are not reachable from outside
- [ ] say why shared modules live in their own repository with tags

## Stretch ideas

- Add a `healthcheck` to `modules/mongo` and expose a new output
  `healthy_command`. No caller needs to change.
- Move the network into a third module, `modules/network`, and use `moved`
  blocks (`from = docker_network.app`, `to = module.network.docker_network.this`)
  so the plan shows no changes.
- Run `terraform plan -var environment=staging` and count what is replaced.
  Session 10 is about why you would not run two environments this way.
