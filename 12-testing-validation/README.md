# Session 12: Testing and validation

**Work from this directory:** `cd 12-testing-validation`

**Goal:** catch mistakes as early as possible, from formatting up to the rendered result:     
formatting and syntax, variable validation, pre- and postconditions, `check` blocks, a linter,     
and automated tests with `terraform test`, both mocked (unit) and real (integration).

**Starting state:** nothing. (No cluster; Docker is used only for the linter in Step 6.)    
**Ending state:** everything destroyed, generated files removed.

Read `variables.tf`, `main.tf`, `site.conf.tftpl`, then `tests/unit.tftest.hcl` and `tests/integration.tftest.hcl`.

## Golden rule

**Make wrong input fail loudly, early, and with a message that says what to do.**     
Every layer in this session exists to stop a bad change before it reaches `apply`.

## Prerequisites

    terraform version          # 1.10 or later (mock providers need 1.7+)
    docker version             # Step 6 only

---

## Starting checks

    ls -a              # no .terraform/, no state, no out/
    terraform init

### Bootstrap (leftovers from an earlier run)

    terraform destroy -auto-approve
    rm -rf .terraform terraform.tfstate* out

---

## Step 1: The cheap checks: `fmt` and `validate`

**Do**

    terraform fmt -check -recursive
    terraform validate

Now break things on purpose, one at a time, and undo each change:

- Indent a line in `main.tf` badly, then run `terraform fmt -check -recursive` and `terraform fmt -diff`.
- Rename `local.listen` to `local.lsten` in the `output "listen"` block, then run `terraform validate`.

**Expect**

- With clean files, `fmt -check` prints nothing (exit code 0) and `validate`
  prints `Success! The configuration is valid.`
- `fmt -check` prints the name of the badly formatted file, and `-diff` shows the fix.
- `validate` fails with `Reference to undeclared local value`.

**Why**

`fmt` and `validate` need no credentials and no state, and take a second.      
They belong in a pre-commit hook and as the first step of every CI pipeline.     
Note that `validate` checks that the code is **consistent**, not that the values make sense.    
That is the job of the next layers.

---

## Step 2: Validation, and conditions across variables

**Do**

    terraform plan -var port=80
    terraform plan -var site_name=Shop.Lab
    terraform plan -var 'upstreams={app = 70000}'
    terraform plan -var environment=prod
    terraform plan -var environment=prod -var tls=true

**Expect**

- The first three fail with `Invalid value for variable` and their own
  messages (`port must be between 1024 and 65535.`, ...).
- `environment=prod` alone fails differently: `Error: Resource precondition failed`,
  `prod requires tls = true.`
- With `tls=true` as well, the plan succeeds.

**Why**

| Layer | Where | Checks | When |
|---|---|---|---|
| `validation` | in a `variable` | that one variable | before planning |
| `precondition` | in a resource's `lifecycle` | anything: several variables, other resources | before that resource is planned |
| `postcondition` | in a resource's `lifecycle` | the result (`self`) | once the result is known |
| `check` | its own block | anything | after plan and apply, as a **warning** |

"prod requires tls" involves **two** variables, so it cannot be a single variable's `validation`. A `precondition` is the place for it.

---

## Step 3: Postconditions and `check` blocks

**Do**

    terraform apply -var 'upstreams={}'          # yes
    cat out/items.lab.test.conf

Now break the template: in `site.conf.tftpl`, change `server_name ${site_name};` to `server_name localhost;`, then:

    terraform plan

Undo the template change, and keep the state for now.

**Expect**

- The apply **succeeds**, but prints `Warning: Check block assertion failed`,
  `No upstreams: every request to this site will fail with 502.`
  The config file has a `server` block and no `upstream`.
- With the broken template, the plan fails: `Error: Resource postcondition failed`,
  `The rendered config does not contain the expected server_name.`

**Why**

- A **postcondition** checks what was actually produced. Here that is the rendered
  file, which no variable check could see. If it fails, Terraform stops, and
  nothing that depends on this resource is planned.
- A **`check`** block never blocks. It is for things you want to **hear about**
  without stopping a deploy: a certificate expiring soon, an endpoint not
  answering yet, a risky but allowed setting. It runs on every plan and apply,
  so it also catches drift.

---

## Step 4: `terraform test`

**Do**

    terraform destroy -var 'upstreams={}'      # yes: clean up Step 3
    terraform test
    ls

**Expect**

- `tests/integration.tftest.hcl` runs `writes_a_valid_config`, then reports
  **tearing down**, then `pass`.
- `tests/unit.tftest.hcl` runs six `run` blocks, all `pass`.
- `Success! 7 passed, 0 failed.`
- No state file and no config file are left behind. At most an empty `out/`
  folder remains.

**Why**

A test file is a sequence of `run` blocks.      
Each one sets variables, runs `plan` or `apply`, and checks `assert` conditions.     
Look at the two kinds:

- **Unit tests** (`unit.tftest.hcl`): `command = plan` plus `mock_provider "local" {}`.
  The provider is replaced by a fake, so nothing real is touched and no
  credentials are needed. This is how you test logic in code that targets
  AWS or Kubernetes **without** an account or a cluster.
- **`expect_failures`** turns "this must be rejected" into a test. A test
  passes only if the named check (`var.port`, `local_file.nginx_conf`,
  `check.has_upstreams`) **does** fail.
- **Integration tests** (`integration.tftest.hcl`): `command = apply` with the
  real provider. Things are actually created, checked, and **destroyed
  automatically** at the end, in a separate state that never touches yours.

---

## Step 5: A failing test

**Do**

Break the template again (`server_name localhost;`), then:

    terraform test

Undo the change and run it once more:

    terraform test -filter=tests/unit.tftest.hcl

**Expect**

- `run "writes_a_valid_config"... fail` with `Resource postcondition failed`.
- In the unit file, `defaults_are_valid` fails, and the **next five runs are
  `skip`**: runs in one file share state, so after a failure the rest cannot be trusted.
- `Failure! 0 passed, 2 failed, 5 skipped.`
- After the fix, the filtered run gives `Success! 6 passed, 0 failed.`

**Why**

`terraform test` exits non-zero on failure, so a pipeline stops there.      
In CI the usual order is: `fmt -check` → `validate` → lint → `test` (unit) → `plan`.    
Integration tests that create real resources usually run less often, because they take longer and in the cloud they cost money.

---

## Step 6: A linter

**Do**

    docker run --rm -v "$PWD":/data -w /data ghcr.io/terraform-linters/tflint:v0.66.0

**Expect**

- `1 issue(s) found:`, then `Warning: [Fixable] variable "legacy_port" is
  declared but not used (terraform_unused_declarations)`.

**Why**

`validate` accepts anything that is *valid*.      
A linter flags what is valid but probably wrong or untidy: unused declarations, deprecated syntax, missing version constraints.      
With provider plugins (AWS, Azure, Google), it also catches values that the provider would only reject at apply time, like an instance type that does not exist.

Delete the `legacy_port` variable and run the linter again: no issues.    
(Put it back afterwards if you want to repeat the lab.)

---

## End of Session 12: checkpoint

    terraform state list         # prints nothing (Step 4 destroyed it)
    rm -rf .terraform terraform.tfstate* out

Session 13 (`../13-security/`) is about secrets.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `terraform test` finds no tests | Test files must end in `.tftest.hcl` and live in `tests/` (or the root folder) |
| `Provider type "local" ... not available` in tests | Run `terraform init` first: tests use the same providers as the configuration |
| A test passes when it should fail | `expect_failures` must name the exact check: `var.<name>`, the resource address, or `check.<name>` |
| `Missing expected failure` | The check you listed did **not** fail with those variables. Re-read the condition |
| Runs reported as `skip` | An earlier run in the same file failed. Fix that one first |
| `tflint` image not found | Use another tag from `ghcr.io/terraform-linters/tflint`, or `brew install tflint` |

## Done when you can, without looking

- [ ] place a rule in the right layer: `validation`, `precondition`, `postcondition` or `check`
- [ ] explain why a `check` block warns instead of failing
- [ ] write a `run` block with `assert`, and one with `expect_failures`
- [ ] say what `mock_provider` is for, and why it matters when you have no cloud account
- [ ] explain the difference between unit (`plan`) and integration (`apply`) tests
- [ ] list a sensible order of checks for a CI pipeline

## Stretch ideas

- Add a validation that `site_name` contains at least one dot, and a unit test
  for it with `expect_failures`.
- In `unit.tftest.hcl`, add an `override_resource` block that sets
  `local_file.nginx_conf`'s `id` to a fixed value, and assert on it.
- Add a `.tflint.hcl` that enables the `terraform_naming_convention` rule,
  and rename something to trigger it.
