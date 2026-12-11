# Session 3: State: what it holds, drift, and locking

**Work from this directory:** `cd 03-state-basics`

**Goal:** look inside the state as Terraform sees it, tell the difference between "fix reality" and "accept reality" when something drifts,
see the state lock stop two runs from colliding, and learn why `-target` is an emergency tool.

**Starting state:** nothing. (This session needs nothing from other sessions.)
**Ending state:** everything destroyed, generated files removed.

Read `main.tf` before starting. There are five resources from three providers.

## Golden rule

Before any `apply` or `destroy`, know **which directory you are in** and **read the plan**.
The state file in that directory decides what Terraform believes exists.

## Prerequisites

    terraform version         # 1.10 or later
    jq --version              # macOS: brew install jq

You need **two terminals** for Step 4, both in this directory.

---

## Starting checks

    ls -a             # main.tf, README.md: no .terraform/, no state, no out/
    terraform init
    terraform apply   # yes: 5 added

### Bootstrap (leftovers from an earlier run)

    terraform destroy -auto-approve
    rm -rf .terraform terraform.tfstate terraform.tfstate.backup out
    terraform init
    terraform apply -auto-approve

---

## Step 1: Inspect the state without opening the file

**Do**

    cat out/inventory.txt
    terraform state list
    terraform state show random_pet.server
    terraform state pull | jq '{version, terraform_version, serial, lineage}'
    terraform show -json | jq -r '.values.root_module.resources[] | "\(.address)  \(.values.id)"'

**Expect**

- `inventory.txt` holds the server name and a creation time.
- `state list` prints five addresses, sorted alphabetically.
- `state show` prints one resource's attributes in HCL form:
  `id`, `length = 2`, `separator = "-"`.
- `state pull` gives the raw JSON: `version: 4` (the file format),
  the `terraform_version` that wrote it, a `serial` number and a `lineage` UUID.
- The last command prints each address next to its real-world ID. For
  `local_file` the ID is a SHA-1 of the content; for `time_static`, a timestamp.

**Why**

The state maps **addresses in your code** (`random_pet.server`) to **real objects** (`eager-elephant`).
Two fields protect it:

- `serial` goes up on every write.
Terraform refuses to overwrite a newer serial with an older one.
- `lineage` is set when a state is first created and never changes.
Two files with different lineages are different states, even if they look alike.

Use `state list`, `state show`, `state pull` and `show -json` to read state.
They work the same way when the state is remote (Session 9), where there is no file to `cat`.

**Try**

    terraform state pull | jq '.resources[] | {type, name, provider}'

---

## Step 2: Drift: fix reality, or accept it?

**Do**

    rm out/notes.txt
    terraform plan -refresh=false
    terraform plan -refresh-only
    terraform plan

**Expect**

- `-refresh=false` says **No changes**.
Without a refresh, Terraform trusts the state, and the state still says the file exists.
- `-refresh-only` prints `Note: Objects have changed outside of Terraform`,
- then `# local_file.notes has been deleted`, and explains that it **will not take any actions to undo these**.
- The normal `plan` says `# local_file.notes will be created`, `Plan: 1 to add, 0 to change, 0 to destroy.`

**Why**

A normal `plan` does two things:
- it **refreshes** (asks providers what is real)
- then **plans** the changes that make reality match the code again.    
When something drifts, you have two honest choices:

| You want | Command |
|---|---|
| put reality back the way the code says | `terraform apply` |
| record the change in state, touching nothing | `terraform apply -refresh-only` |

`-refresh=false` is a third option that skips the check.
It is faster on large configurations but blind to drift, so use it only when you know nothing changed.

---

## Step 3: Accept the drift, then fix it

**Do**

    terraform state pull | jq .serial
    terraform apply -refresh-only       # yes
    terraform state list
    terraform state pull | jq .serial
    ls
    terraform apply                     # yes
    ls out

**Expect**

- After the refresh-only apply, `local_file.notes` is **gone from the state
  list** (4 addresses), and `serial` went up by one. No file was created.
- `terraform.tfstate.backup` exists: it holds the state as it was **before**
  the last write.
- The normal `apply` then creates the file again (`1 added`), because the code
  still declares it.

**Why**

`apply -refresh-only` changed **only the state**.     
Then the next normal plan saw "declared in code, missing from state" and created it.    
In real life, refresh-only is how you accept a change someone made in the console (a bigger disk, a new tag), and then you update the code so the two agree.    

`terraform.tfstate.backup` is one step back, not a history.
Session 9 shows real versioning with a remote backend.

---

## Step 4: The state lock

**Do**

In **terminal A**:

    terraform apply -auto-approve -replace=time_sleep.slow -var sleep=30s

While it is still running (`time_sleep.slow: Still creating...`), in
**terminal B**:

    ls -a
    cat .terraform.tfstate.lock.info | jq
    terraform plan -var sleep=30s
    terraform plan -var sleep=30s -lock-timeout=60s

After both finish, in either terminal:

    ls -a
    terraform plan

**Expect**

- While A runs, a file **`.terraform.tfstate.lock.info`** exists.
It names the `Operation` (`OperationTypeApply`), `Who` holds the lock (user@host) and when it was taken.
- The first plan in B fails at once: `Error: Error acquiring the state lock`, with the same lock ID and owner.
- With `-lock-timeout=60s`, B **waits**, then runs as soon as A finishes and reports no changes.
- Afterwards the lock file is gone.
The last plain `plan` shows `~ create_duration = "30s" -> "1s"` and
`# time_sleep.slow will be updated in-place`, because `sleep` is back to its default.

**Why**

Two runs writing the same state at once would corrupt it, or each would plan against outdated information.     
Every command that can write state takes the **lock** first. With local state the lock is a file.      
Remote backends use their own mechanism (Session 9), but the error looks the same.     

If a run crashes and leaves a stale lock, `terraform force-unlock <ID>` removes it.
Use it **only** when you are sure no other run is alive.

`-var sleep=30s` is in B's commands so that B's plan matches A's.
Without it, B's plan would want to change `create_duration`, and that would distract from the lock.

**Try**

Apply the in-place update (`terraform apply`) and note the plan symbol `~`.
This is the first resource in these labs that changes **without** being replaced.

---

## Step 5: `-target`, the emergency tool

**Do**

    terraform plan -target=local_file.notes -replace=local_file.notes

**Expect**

- Only `local_file.notes` appears: `will be replaced, as requested`.
- A `Warning: Resource targeting is in effect`, ending with *"The -target
  option is not for routine use"*.

**Why**

`-target` limits a plan to some addresses and their dependencies.
It is useful to get out of a broken situation (one resource is failing and blocking the rest),
but a targeted apply leaves the rest of the configuration **unchecked**.
Always follow it with a normal `plan`.

---

## End of Session 3: checkpoint

    terraform destroy           # yes: 5 destroyed
    terraform state list        # prints nothing
    rm -rf .terraform terraform.tfstate terraform.tfstate.backup out

Session 4 (`../04-state-surgery/`) starts from scratch and needs Docker.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Error acquiring the state lock` and nothing else is running | A crashed run left the lock. Check no `terraform` process is alive (`ps aux \| grep terraform`), then `terraform force-unlock <ID>` |
| Step 4: B did not hit the lock | A had already finished. Use a longer sleep (`-var sleep=60s`) |
| `No state file was found!` on `state` commands | Wrong directory, or nothing applied yet |
| `Failed to load plugin schemas` right after `init` | The first launch of a new provider binary can fail on macOS. Run the command again |
| `jq: command not found` | `brew install jq`, or drop the `\| jq ...` part and read the raw JSON |

## Done when you can, without looking

- [ ] read state with `state list`, `state show`, `state pull` and `show -json`
- [ ] explain `serial` and `lineage`
- [ ] explain what `-refresh=false`, `-refresh-only` and a normal plan each do with drift
- [ ] say when to use `apply -refresh-only` instead of `apply`
- [ ] explain what the state lock protects, and when `force-unlock` is safe
- [ ] say why `-target` is not for daily use

## Stretch ideas

- Edit the text inside `out/inventory.txt` (do not delete it) and compare `plan -refresh-only` with `plan`.
- Run `TF_LOG=DEBUG terraform plan 2>&1 | grep -i lock` and find where the lock is taken and released.
- Copy `terraform.tfstate` aside, apply a change, then compare the two `serial` and `lineage` values.
