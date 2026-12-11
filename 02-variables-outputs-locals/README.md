# Session 2: Variables, outputs and locals

**Work from this directory:** `cd 02-variables-outputs-locals`

**Goal:** make one configuration produce different results without editing it:
typed input variables with validation, the places a value can come from and
which one wins, locals for derived values, outputs, and what `sensitive`
does and does **not** protect.

**Starting state:** nothing. (This session needs nothing from Session 1.)     
**Ending state:** everything destroyed, `.terraform/`, state files and `out/` removed.

Read the five `.tf` files and the two `.tfvars` files before starting.     
They are short and commented.

## Golden rule

Before any `apply` or `destroy`, know **which directory you are in** and **read the plan**.     
In this session, also know **which values you passed**: the same code can create `dev` or `prod`.

## Prerequisites

    terraform version         # 1.10 or later

No cloud, no Docker. `init` needs internet access to download the `local` provider.

---

## Starting checks

    ls -a              # *.tf, *.tfvars, README.md: no .terraform/, no out/
    terraform init

### Bootstrap (leftovers from an earlier run)

    terraform destroy -auto-approve
    rm -rf .terraform terraform.tfstate terraform.tfstate.backup out

---

## Step 1: One directory, many files

**Do**

    ls *.tf
    terraform plan
    terraform console

In the console, type each line and press Enter, then `exit`:

    local.name_prefix
    var.features
    local.config.ports.app
    var.db_password
    nonsensitive(var.db_password)

**Expect**

- `plan` creates two resources, `local_file.config` and
  `local_sensitive_file.db_password`, with filenames under `./out/items-dev.*`.
- The `content` of the config file appears as a readable `jsonencode(...)`
  tree. The password file's `content` shows `(sensitive value)`.
- *Changes to Outputs* lists `app_url`, `config_file`, `name_prefix`, and
  `db_password = (sensitive value)`.
- In the console: `"items-dev"`. `var.features` shows **all three** attributes
  even though nothing set them: `debug = false`, `log_level = "info"`,
  `swagger = true` come from the `optional()` defaults. `var.db_password` prints
  `(sensitive value)`; `nonsensitive()` reveals it.

**Why**

Terraform loads **every `.tf` file** in the directory as one configuration. The
split into `versions.tf`, `variables.tf`, `main.tf` and `outputs.tf` is a
convention, not a rule.

| | Set from outside? | Used for |
|---|---|---|
| `variable` | yes | the inputs of a configuration |
| `locals` | no | values derived from inputs, to avoid repeating them |
| `output` | (read from outside) | the results of a configuration |

`environment` has no `default`, yet the plan did not ask for it:
`terraform.tfvars` set it to `dev`, and that file is loaded automatically.

`terraform console` evaluates expressions against the real configuration and
state. It is the quickest way to test an expression before using it.

---

## Step 2: Where a value comes from, and which one wins

**Do**

    TF_VAR_replicas=2 terraform plan | grep replicas
    TF_VAR_replicas=2 terraform plan -var replicas=4 | grep replicas
    TF_VAR_environment=prod terraform plan | grep name_prefix
    terraform plan -var-file=prod.tfvars
    terraform plan -var-file=prod.tfvars -var environment=dev | grep name_prefix

**Expect**

- `TF_VAR_replicas=2` gives `replicas = 2`: an environment variable beats the default.
- Adding `-var replicas=4` gives `replicas = 4`: the command line beats the
  environment.
- `TF_VAR_environment=prod` still gives `name_prefix = "items-dev"`:
  `terraform.tfvars` beats environment variables.
- With `prod.tfvars`: `items-prod` files, `replicas = 3`, `log_level = "warn"`
  (but `debug` and `swagger` keep their optional defaults), and
  `app_url = "http://localhost:80"`.
- `-var-file=prod.tfvars -var environment=dev` gives `items-dev`. When several
  options are passed on the command line, the **last one wins**.

**Why**

From lowest to highest priority:

1. `default` in the `variable` block
2. `TF_VAR_<name>` environment variables
3. `terraform.tfvars`, then `terraform.tfvars.json`
4. `*.auto.tfvars` / `*.auto.tfvars.json`, in alphabetical order
5. `-var` and `-var-file` on the command line, in the order you type them

The usual pattern: put defaults in code, values for each environment in
`<env>.tfvars` files passed with `-var-file`, and secrets in `TF_VAR_*`
variables set by CI, never in a committed file.

**Try**

Create `local.auto.tfvars` containing `replicas = 5` and run `terraform plan | grep replicas`.     
It beats `terraform.tfvars` without being named on the command line.     
Delete it afterwards: auto-loaded files are easy to forget, which is why this repo's `.gitignore` ignores `*.auto.tfvars`.

---

## Step 3: Validation and types

**Do**

    terraform plan -var replicas=9
    terraform plan -var environment=staging
    terraform plan -var app_name=Items
    terraform plan -var replicas=two

Then hide `terraform.tfvars` for a moment:

    mv terraform.tfvars terraform.tfvars.off
    terraform plan                  # type dev at the prompt
    terraform plan -input=false
    mv terraform.tfvars.off terraform.tfvars

**Expect**

- The first three fail with `Error: Invalid value for variable` and **your own**
  `error_message` from the `validation` block.
- `replicas=two` fails earlier, with a type error:
  `Unsuitable value for var.replicas ... a number is required`.
- Without `terraform.tfvars`, Terraform **prompts**:
  `var.environment  Deployment environment.  Enter a value:`.
- With `-input=false` it stops instead: `Error: No value for required variable`.

**Why**

Types and validation catch bad input **before** anything is planned, with a
message written for the person who made the mistake.     
It's cheap to add and saves time on every review.

A prompt is fine when you are learning, but in automation it hangs a pipeline.    
CI should always run with `-input=false`, so that a missing value fails right away.

---

## Step 4: Apply, outputs, and the limits of `sensitive`

**Do**

    terraform apply             # yes
    ls -l out
    cat out/items-dev.json | jq
    terraform output
    terraform output db_password
    terraform output -raw db_password; echo
    terraform output -json | jq .
    grep -n change-me terraform.tfstate

**Expect**

- Two files in `out/`. The password file has mode `-rw-------` (`0600`) from
  `file_permission`.
- The JSON file holds the whole `local.config` object on one line.
- `terraform output` lists every output, but shows `db_password = <sensitive>`.
- Asking for it **by name** prints it anyway: `"change-me-local-only"`, and
  `-raw` prints it without quotes.
- `grep` finds the password **twice** in `terraform.tfstate`, in plain text
  (once as an output, once as the file's content).

**Why**

`sensitive = true` only controls **display**: it keeps the value out of plan output, apply output and logs.    
It does not encrypt anything, and the value is still stored in the state in plain text.    
Protecting state (access control, encryption, a remote backend) is a separate job, covered in Sessions 9 and 13.

Terraform also tracks *sensitivity*: an output built from a sensitive value must be marked `sensitive`, or plan fails.     
Remove `sensitive = true` from the `db_password` output and run `terraform plan` to see the error, then put it back.

`terraform output -raw NAME` is how scripts read results, for example
`curl "$(terraform output -raw app_url)"`.

---

## End of Session 2: checkpoint

    terraform destroy           # yes: 2 destroyed
    terraform state list        # prints nothing
    rm -rf .terraform terraform.tfstate terraform.tfstate.backup out

Session 3 (`../03-state-basics/`) starts from scratch.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| Terraform keeps prompting for `environment` | `terraform.tfvars` is missing or renamed |
| A value is not the one you expect | Walk the precedence list in Step 2, and look for a forgotten `*.auto.tfvars` or `TF_VAR_*` (`env \| grep TF_VAR`) |
| `Output refers to sensitive values` | The output uses a sensitive value: add `sensitive = true` to it |
| `Invalid value for variable` | Read the message: it is the `error_message` of a validation rule |
| Console prints `(sensitive value)` | Expected. Wrap the value in `nonsensitive()` to see it while learning |

## Done when you can, without looking

- [ ] say the difference between a variable, a local and an output
- [ ] list where a variable value can come from, lowest to highest priority
- [ ] write a `validation` block with a useful error message
- [ ] use `object()` with `optional()` attributes and defaults
- [ ] explain what `sensitive` hides, and where the value is still visible

## Stretch ideas

- Add a `list(string)` variable `admins` and validate that it is not empty
  (`length(var.admins) > 0`).
- Add a `dev.tfvars` and move `environment = "dev"` there, then delete
  `terraform.tfvars`. What do you now have to type every time?
- Use `terraform plan -var-file=prod.tfvars -out=prod.tfplan`, then
  `terraform show prod.tfplan`: the variable values are saved inside the plan file.
