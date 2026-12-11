# Session 1: The core workflow (init, plan, apply, destroy)

**Work from this directory:** `cd 01-cli-workflow`

**Goal:** run the full Terraform loop on resources that live only on your
laptop, read a plan before trusting it, and see what Terraform keeps on disk
between runs.

**Starting state:** nothing. No `.terraform/`, no state file, no `hello.txt`.
(This session needs nothing from any other session.)    
**Ending state:** everything destroyed and the generated files removed; only
`main.tf`, `README.md` and `.terraform.lock.hcl` remain.

Read `main.tf` before starting. It is short and commented.

## Golden rule

Before any `apply` or `destroy`, know **which directory you are in** and
**read the plan**:

    pwd
    terraform plan

Terraform acts on the configuration in the current directory and on the state that belongs to it.     
Running from the wrong folder, or typing `yes` without reading, are the two most common real-world mistakes.

## Prerequisites

    terraform version

Version 1.10 or later.    
Nothing else is needed: no cloud account, no Docker.    
`init` downloads two providers from the Terraform Registry, so you need internet access the first time.

---

## Starting checks

    ls -a                       # main.tf, README.md, maybe .terraform.lock.hcl
    terraform version           # 1.10 or later

No `.terraform/`, no `terraform.tfstate`, no `hello.txt`? Go straight to Step 1.

### Bootstrap (leftovers from an earlier run)

    terraform destroy -auto-approve      # only if a terraform.tfstate exists
    rm -rf .terraform terraform.tfstate terraform.tfstate.backup tfplan hello.txt

---

## Step 1: `init`, getting the providers

**Do**

    terraform init
    ls -a
    ls .terraform/providers/registry.terraform.io/hashicorp/
    cat .terraform.lock.hcl
    terraform providers

**Expect**

- `init` prints `Installing hashicorp/random v3.x.x...` and
  `Installing hashicorp/local v2.x.x...`, then
  `Terraform has been successfully initialized!`.
- Two new entries: a `.terraform/` directory and a `.terraform.lock.hcl` file.
- Under `.terraform/providers/` there is one folder per provider: these are the
  downloaded plugin binaries.
- The lock file records the **exact** version chosen for each provider and its
  checksums.
- `terraform providers` shows the tree of providers that the configuration needs.

**Why**

Terraform itself knows nothing about files or pet names.     
Every resource type comes from a **provider**, a separate plugin.      
`init` reads the `required_providers` block, picks versions that satisfy the constraints (`~> 3.6` means "3.6 or later, but below 4.0") and downloads them.

- `.terraform/` is a local cache that you can delete and recreate with
  `init`. Never commit it.
- `.terraform.lock.hcl` **should be committed**. It makes sure your teammates
  and CI get the same provider versions you tested with.

**Try**

    terraform init               # run it again: nothing to download
    terraform init -upgrade      # looks for newer versions allowed by the constraints

---

## Step 2: `plan`, reading before acting

**Do**

    terraform fmt -check
    terraform validate
    terraform plan

**Expect**

- `fmt -check` prints nothing (the file is already formatted) and
  `validate` says `Success! The configuration is valid.`
- The plan lists both resources with a green **`+`**:
  `# random_pet.name will be created` and `# local_file.hello will be created`.
- `id` and many other attributes show `(known after apply)`. The content of the
  file shows `(known after apply)` too, because it depends on the pet name.
- The summary line: `Plan: 2 to add, 0 to change, 0 to destroy.`
- `ls` shows **no** `hello.txt` and no state file: `plan` changed nothing.

**Why**

`plan` compares three things: the **configuration** (what you want), the **state** (what Terraform created before) and the **real world** (what exists now).         
The difference becomes a list of actions. There is no state yet, so everything is a create.

Plan symbols to learn now:

| Symbol | Meaning |
|---|---|
| `+` | create |
| `-` | destroy |
| `~` | update in place |
| `-/+` | destroy, then create a replacement |

`(known after apply)` means the value is computed only when the resource is
created. Anything that depends on it is unknown too.

**Try**

Break the file and see who catches what:

- Remove a closing `}` and run `terraform validate`.
- Indent one line badly and run `terraform fmt -check`, then `terraform fmt`.

Undo both before moving on.

---

## Step 3: `apply`, and the state file

**Do**

    terraform apply              # read the plan, then type: yes
    cat hello.txt
    terraform output
    terraform output -raw pet_name; echo
    ls
    terraform state list
    terraform show
    terraform plan

**Expect**

- `apply` shows the **same plan again** and waits for `yes`. Anything else
  cancels it.
- After `yes`: `Apply complete! Resources: 2 added, 0 changed, 0 destroyed.`
  followed by the two outputs.
- `hello.txt` contains `Hello from <adjective>-<animal>!`. Your pet name is
  random and differs from everyone else's.
- A new file, `terraform.tfstate`, appears.
- `state list` prints the two addresses: `local_file.hello` and `random_pet.name`.
- `show` prints every attribute of both resources as Terraform recorded them.
- The final `plan` says
  `No changes. Your infrastructure matches the configuration.`

**Why**

The **state** (`terraform.tfstate`) is Terraform's record of what it manages: it maps each address in your code to a real object.     
Without it, Terraform could not tell "already created" from "needs creating".      
That is why running `plan` again right after `apply` shows nothing to do: Terraform is **declarative** and **idempotent**.    
You describe the end result, not the steps to get there.

Open `terraform.tfstate` in an editor and read it, but never edit it by hand.     
It is JSON, and it stores every attribute in **plain text**, including secrets
when a resource has them. That is why the repo's `.gitignore` excludes it.

**Try**

    terraform graph              # the dependency graph, in DOT format
    terraform console            # type random_pet.name.id, then exit

---

## Step 4: Change the configuration, then read what it costs

**Do**

Edit `main.tf` and change `length = 2` to `length = 3` in `random_pet.name`. Then:

    terraform plan
    terraform plan -out=tfplan
    terraform apply tfplan
    cat hello.txt
    ls

**Expect**

- Both resources are marked **`-/+`** (destroy and create a replacement).
- On `random_pet.name`, the `length` line ends with `# forces replacement`.
- `local_file.hello` is replaced too, even though you did not touch it: its
  `content` depends on the pet name, which becomes `(known after apply)`.
- Summary: `Plan: 2 to add, 0 to change, 2 to destroy.`
- `apply tfplan` does **not** ask for `yes`. It runs the saved plan as it is.
- `hello.txt` now has a three-word name, and a `terraform.tfstate.backup` file
  appeared (the previous state).

**Why**

Some attributes can be changed in place (`~`).     
Others cannot, so the object is destroyed and recreated.     
The provider decides which is which, and the plan tells you with `forces replacement`.     
For a file this does not matter. For a database it would mean losing the data. **Always look for `-/+`.**

Changes also **cascade** through references: replacing one resource can replace
everything that depends on it.

A saved plan (`-out`) is what you approved. `apply tfplan` runs exactly that
and nothing else, which is how CI pipelines separate "review" from "execute".

**Try**

    terraform apply tfplan       # apply the same saved plan a second time

It is refused because the plan is **stale**: the state changed since it was
made. Delete it with `rm tfplan`.

---

## Step 5: Drift, when reality changes behind Terraform's back

**Do**

    rm hello.txt
    terraform plan
    terraform apply -auto-approve
    cat hello.txt

**Expect**

- The plan wants to **create** `local_file.hello` again (`1 to add`), and leaves
  `random_pet.name` alone.
- After the apply, `hello.txt` is back with the **same** pet name as before.

**Why**

Before planning, Terraform **refreshes**: it asks each provider for the current state of every object in the state file.     
The file is gone, so the provider reports it missing and Terraform plans to bring reality back in line with the code.     
Changes made by hand outside Terraform are called **drift**.

The pet name did not change: it lives only in the state, and nothing forced
a replacement.

`-auto-approve` skips the `yes` prompt. It is fine here, but in real
infrastructure a hidden plan is a risk.

**Try**

Instead of deleting the file, edit the text inside `hello.txt`, then run
`terraform plan`. Does Terraform notice a change to the content?

---

## Step 6: `destroy`

**Do**

    terraform plan -destroy
    terraform destroy            # read, then type: yes
    ls
    terraform state list
    cat terraform.tfstate

**Expect**

- Both resources are marked **`-`**: `Plan: 0 to add, 0 to change, 2 to destroy.`
- `Destroy complete! Resources: 2 destroyed.`
- `hello.txt` is gone.
- `state list` prints nothing, but `terraform.tfstate` **still exists**, with an
  empty `resources` list.

**Why**

`destroy` removes **only what is in the state**. Anything you created by hand
is ignored. The empty state file stays because it still belongs to this
configuration.

---

## End of Session 1: checkpoint

    terraform state list         # prints nothing
    ls hello.txt                 # No such file or directory

Then clean up the local files:

    rm -rf .terraform terraform.tfstate terraform.tfstate.backup tfplan
    git status                   # only .terraform.lock.hcl is new (commit it)
    git checkout main.tf         # undo the length change, if you use git

Set `length` back to `2` if you are not using git.     
Session 2 (`../02-variables-outputs-locals/`) starts from scratch and needs nothing from here.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Error: Inconsistent dependency lock file` | Constraints changed after the last `init`. Run `terraform init -upgrade` |
| `Failed to query available provider packages` | No internet or blocked registry. `init` needs to reach `registry.terraform.io` |
| `No configuration files` | Wrong directory: `cd` into this lab's folder |
| `Error: Saved plan is stale` | The state changed after `plan -out`. Plan again |
| `Error acquiring the state lock` | Another `terraform` command is running in this folder. Wait for it, or close the other terminal |
| `apply` did nothing after you typed `y` | Only exactly `yes` is accepted |

## Handy commands

    terraform init               download providers, set up the folder
    terraform fmt                format .tf files (-check to only report)
    terraform validate           syntax and internal consistency
    terraform plan               what would change (-out=FILE to save it)
    terraform apply              plan, then apply after "yes" (or apply FILE)
    terraform destroy            plan a delete of everything in state, then apply
    terraform output             show outputs (-raw NAME for scripts)
    terraform state list         addresses Terraform manages
    terraform show               the full state, human-readable

## Done when you can, without looking

- [ ] say what `init` downloads, where it goes, and which file to commit
- [ ] read a plan and name the four symbols `+`, `-`, `~`, `-/+`
- [ ] explain what the state file is for, and why it is not committed
- [ ] explain why a second `plan` after `apply` shows no changes
- [ ] spot `forces replacement` and explain why a dependent resource is replaced too
- [ ] say what drift is and how Terraform finds it

## Stretch ideas

- Add a `random_integer` resource (min 1, max 100) and put its value in the file.
- Add a second `local_file` that does **not** reference the pet, change
  `length` again, and check that the plan leaves it alone.
- Run `TF_LOG=INFO terraform plan` and find the refresh in the log.
