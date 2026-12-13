# Session 6: Expressions and functions

**Work from this directory:** `cd 06-expressions-functions`

**Goal:** reshape data with `for` expressions, choose values with
conditionals, handle missing data without errors, do network math, and render
files from templates. Most of the time you will be in `terraform console`,
the fastest way to try an expression.

**Starting state:** nothing. (No Docker needed.)
**Ending state:** everything destroyed, generated files removed.

Read `variables.tf` (the data), then `main.tf` (the worked examples, one per
comment), then the two files in `templates/`.

## Golden rule

**Try it in the console before you put it in the code.** A wrong expression
in the console costs nothing. In a plan, it can rename or recreate things.

## Prerequisites

    terraform version          # 1.10 or later

---

## Starting checks

    ls -a              # no .terraform/, no state, no out/
    terraform init

### Bootstrap (leftovers from an earlier run)

    terraform destroy -auto-approve
    rm -rf .terraform terraform.tfstate* out

---

## Step 1: `for` expressions

**Do**

    terraform console

Type each line, one at a time:

    var.users
    local.active_names
    local.shout_names
    local.email_by_name
    local.names_by_role
    local.all_names
    [for u in var.users : "${u.name}:${u.role}" if u.role != "admin"]

Leave the console open for the next steps.

**Expect**

- `local.active_names`: `["ana", "bruno", "diego"]`. Only users with `active = true`.
- `local.shout_names`: all five names in capitals.
- `local.email_by_name`: a **map** with four entries. `carla` is missing
  because she has no email and the `if` filtered her out.
- `local.names_by_role`: `admin = ["ana", "elena"]`, `dev = ["bruno", "carla"]`,
  `ops = ["diego"]`.
- `local.all_names`: all five names. It prints as `tolist([...])`, which just
  means "this is a list".
- Your own expression: `["bruno:dev", "carla:dev", "diego:ops"]`.

**Why**

A `for` expression turns one collection into another:

    [for ITEM in LIST : RESULT if CONDITION]        -> a list
    {for ITEM in LIST : KEY => VALUE if CONDITION}  -> a map
    {for KEY, VALUE in MAP : ...}                    -> iterate a map

In a map result, each key must be unique. Ending the value with `...`
(*grouping mode*) collects every value that shares a key into a list. That is
how `names_by_role` works.

`var.users[*].name` (a **splat**) is short for `[for u in var.users : u.name]`.

This is how you prepare data for `for_each` (Session 5): turn a list into a map
whose keys are stable names.

---

## Step 2: Conditionals and missing data

**Do** (still in the console)

    local.replicas
    local.log_mode
    local.carla_email
    local.first_admin
    local.first_auditor
    var.users[2].email
    var.users[9].name
    try(var.users[9].name, "none")
    local.names_by_role.qa
    coalesce("", "fallback")
    can(regex("^[a-z]+$", "Ana"))

Then exit (`exit`) and start it again with a different variable:

    terraform console -var environment=prod

    local.replicas
    local.log_mode

**Expect**

- In `dev`: `replicas = 1`, `log_mode = "debug"`. In `prod`: `3` and `"warn"`.
- `local.carla_email` is `"no-email@example.com"`: `lookup()` found no key and
  used the default.
- `first_admin` is `"ana"`. `first_auditor` is `"nobody"`: there is no `auditor`
  role, and `try()` returned the fallback instead of an error.
- `var.users[2].email` is `tostring(null)`: carla's optional email was never set.
- `var.users[9].name` fails with `Error: Invalid index`.
  `local.names_by_role.qa` fails with `Unsupported attribute`.
- `try(...)` with the bad index returns `"none"`.
- `coalesce("", "fallback")` is `"fallback"`: the first non-empty value.
- `can(regex(...))` is `false`: `can()` turns "this would fail" into a bool,
  which is ideal in `validation` blocks.

**Why**

`CONDITION ? IF_TRUE : IF_FALSE` is how one configuration behaves differently
per environment. Both results must have the same type.

Real data has holes. Choose the tool by what is missing:

| Missing | Tool |
|---|---|
| a key in a map | `lookup(map, key, default)` |
| anything that might error | `try(expr, fallback)` |
| "is this valid?" as true/false | `can(expr)` |
| the first value that is not null or empty | `coalesce(a, b, ...)` |

Use these on purpose, not everywhere. A `try()` around everything hides real mistakes.

---

## Step 3: A tour of common functions

**Do** (in the console)

    length(var.users)
    join(", ", local.all_names)
    split("@", "ana@example.com")[1]
    format("%s-%03d", "web", 7)
    merge({a = 1, b = 2}, {b = 20, c = 30})
    toset(["b", "a", "b"])
    flatten([[1, 2], [3]])
    zipmap(["a", "b"], [1, 2])
    element(["x", "y"], 3)

**Expect**

- `5`, `"ana, bruno, carla, diego, elena"`, `"example.com"`, `"web-007"`.
- `merge` gives `{a = 1, b = 20, c = 30}`: on duplicate keys, the **last** map wins.
- `toset` gives `["a", "b"]`: duplicates removed, and **no order you can rely on**.
- `flatten` gives `[1, 2, 3]`. `zipmap` gives `{a = 1, b = 2}`.
- `element(["x", "y"], 3)` gives `"y"`: `element` **wraps around** (3 mod 2 = 1)
  instead of failing. Plain indexing (`["x", "y"][3]`) would fail.

**Why**

You cannot write your own functions in HCL, so the built-in ones are the whole
toolbox. The full list is in the Terraform docs under *Functions*. You do not
need to memorise it. Remember that `merge` (last wins), `flatten` (to feed
`for_each`) and `try` exist, and look the rest up.

---

## Step 4: Templates

**Do** (exit the console first)

    terraform apply              # yes: 2 added
    cat out/team.html
    cat out/nginx.conf
    terraform apply -var environment=prod      # yes
    grep -E 'error_log|<h1>' out/*

**Expect**

- `team.html` lists five people. Carla and Elena are marked `[inactive]`,
  and the page ends with `3 of 5 people are active.`
- `nginx.conf` has one `upstream` block and one `location` per entry in
  `var.upstreams`, with `error_log /dev/stderr debug;`.
- With `prod`, both files are replaced: the heading says `PROD` and the log
  level becomes `warn`.

**Why**

`templatefile(path, vars)` renders a file with the same `${...}` syntax, plus
**directives**:

    %{ for x in list } ... %{ endfor }
    %{ if condition } ... %{ else } ... %{ endif }

The `~` in `%{ for ... ~}` removes the line break next to the directive, so
the output has no blank lines. Remove one `~` from `nginx.conf.tftpl`, apply,
and compare.

The template only sees the variables you pass in its map. It cannot read
`var.` or `local.` directly. That keeps templates reusable.

---

## Step 5: Network math

**Do**

    terraform output subnets
    terraform console
    cidrsubnet("10.20.0.0/16", 8, 200)
    cidrhost("10.20.1.0/24", 10)
    cidrnetmask("10.20.0.0/16")

**Expect**

- `subnets`: `public = 10.20.0.0/24`, `private = 10.20.1.0/24`, `data = 10.20.2.0/24`.
- `cidrsubnet(..., 8, 200)` is `10.20.200.0/24`. `cidrhost` is `10.20.1.10`.
  `cidrnetmask` is `255.255.0.0`.

**Why**

`cidrsubnet(range, newbits, number)` splits a range: `/16` plus 8 bits gives
`/24` subnets, and `number` picks which one. Every cloud network module uses
it to plan address space. It is pure math, so you can practise it here without
any cloud.

---

## End of Session 6: checkpoint

    terraform destroy -var environment=prod     # yes: 2 destroyed
    rm -rf .terraform terraform.tfstate* out

Session 7 (`../07-docker-provider/`) needs Docker.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Invalid template interpolation value` | A template variable is a list or map where a string is expected. Loop over it, or `join()` it |
| `Duplicate object key` in a `for` | Two items produce the same key. Use `...` to group, or choose a unique key |
| Console prints `(known after apply)` | The value depends on a resource that does not exist yet. Apply first |
| `Unsupported attribute` / `Invalid index` | The key or index does not exist. Check with `keys(...)` / `length(...)`, or use `try()` |
| Blank lines in rendered output | Add `~` to the directive: `%{ for ... ~}` |

## Done when you can, without looking

- [ ] write a `for` expression that filters a list and one that builds a map
- [ ] group values by key with `...`
- [ ] use a conditional to change a value per environment
- [ ] choose between `lookup`, `try`, `can` and `coalesce`
- [ ] render a file with `templatefile`, a loop and a condition
- [ ] split an address range with `cidrsubnet`

## Stretch ideas

- Build `{ for role, names in local.names_by_role : role => length(names) }`:
  how many people per role.
- Add a `yamlencode(local.names_by_role)` output and compare it with `jsonencode`.
- Give the team page a list of active admins' emails only, using one `for`
  expression with two conditions.
