# Session 5: Meta-arguments: count, for_each, depends_on, lifecycle

**Work from this directory:** `cd 05-meta-arguments`

**Goal:** create many instances from one block and choose the right way to
identify them, add an ordering Terraform cannot infer, and control *how*
Terraform replaces, ignores, or protects resources.

**Starting state:** nothing. (No Docker needed.)
**Ending state:** everything destroyed, generated files removed.

Read `variables.tf` and `main.tf` before starting. `main.tf` has one commented
section for each meta-argument.

## Golden rule

Before any `apply` or `destroy`, know **which directory you are in** and
**read the plan**. With `count` and `for_each`, one small edit can touch many
instances: count the `#` lines.

## Prerequisites

    terraform version          # 1.10 or later

`terraform_data` is built into Terraform. The only provider is `local`.

---

## Starting checks

    ls -a              # no .terraform/, no state, no out/, no precious.tf
    terraform init
    terraform apply    # yes: 13 added

### Bootstrap (leftovers from an earlier run)

    rm -f precious.tf
    terraform destroy -auto-approve
    rm -rf .terraform terraform.tfstate* out
    terraform init && terraform apply -auto-approve

---

## Step 1: Many instances, two kinds of address

**Do**

    terraform state list
    terraform output
    ls out
    cat out/site-shop.conf out/site-blog.conf

**Expect**

- `local_file.by_index[0]`, `[1]`, `[2]`: addresses by **position**.
- `local_file.by_name["alpha"]`, `["bravo"]`, `["charlie"]`: addresses by **key**.
- `local_file.site["blog"]`, `["shop"]`: keys come from the map in `var.sites`.
- `count_files` is a **list** (from the splat `[*]`); `each_files` is a **map**
  (built with a `for` expression).
- `site-shop.conf` says `listen 8080 ssl;`. `site-blog.conf` has no `ssl`, because
  `tls` was left out and its `optional()` default is `false`.

**Why**

`count` and `for_each` turn one block into many instances. Inside the block:

| | `count` | `for_each` |
|---|---|---|
| Accepts | a number | a map, or a set of strings |
| Inside the block | `count.index` | `each.key`, `each.value` |
| Instance address | `res[0]` | `res["key"]` |

They look interchangeable here. Step 2 shows the difference that matters.

---

## Step 2: Remove one from the middle

**Do**

    terraform plan -var 'servers=["alpha","charlie"]'

**Expect**

- `# local_file.by_index[1] must be replaced`: its content changes
  `bravo` to `charlie` (`# forces replacement`).
- `# local_file.by_index[2] will be destroyed`,
  `(because index [2] is out of range for count)`.
- `# local_file.by_name["bravo"] will be destroyed`,
  `(because key ["bravo"] is not in for_each map)`, and nothing else in
  `by_name` changes.
- `Plan: 1 to add, 0 to change, 3 to destroy.`

**Why**

With `count`, every item after the removed one **shifts position**. `charlie`
was `[2]` and is now `[1]`, so Terraform rewrites `[1]` and deletes `[2]`. Here
that only rewrites a few files. With servers or disks it would replace real
machines that did not need to change.

`for_each` identifies instances by **key**, so removing `bravo` removes only `bravo`.

**Rule of thumb:** use `count` for "N identical copies" or for "0 or 1"
(`count = var.enabled ? 1 : 0`). Use `for_each` whenever the items have
identities.

Do not apply. Moving existing `count` instances to `for_each` without
recreating them is a job for `moved` blocks (Session 4).

---

## Step 3: `depends_on`, for the dependency you cannot see

**Do**

    terraform graph | grep -E 'app_ready|db_migration'

**Expect**

- An edge `"local_file.app_ready" -> "terraform_data.db_migration"`.

**Why**

Terraform orders work from **references**: if B uses an attribute of A, A comes
first. `app_ready` uses nothing from `db_migration`, yet must wait for it, so
`depends_on` adds the edge by hand.

Use it sparingly. A reference is better whenever one exists, because it also
carries the value. `depends_on` makes the whole resource wait, and can make
plans show more `(known after apply)` values than needed.

---

## Step 4: Replacement order, and chain reactions

**Do**

    terraform plan -var release=1.1.0
    terraform apply -var release=1.1.0 -parallelism=1     # yes
    cat out/banner.txt

**Expect**

In the plan:
- `# terraform_data.db_migration must be replaced`, marked **`-/+`**
  (destroy and then create replacement).
- `# terraform_data.release must be replaced`, marked **`+/-`**
  (create replacement and then destroy).
- `# local_file.deploy_marker will be replaced due to changes in replace_triggered_by`.
- `local_file.banner` is **not** in the plan.
- `Plan: 3 to add, 0 to change, 3 to destroy.`

In the apply log:
- `db_migration`: `Destroying...` comes **before** `Creating...`.
- `release`: `Creating...` comes first, and much later
  `terraform_data.release (deposed object ...): Destroying...`.

`banner.txt` still says `Deployed release 1.0.0`.

**Why**

- **Default (`-/+`):** destroy first, then create. Simple, but there is a gap
  where the object does not exist.
- **`create_before_destroy` (`+/-`):** the new object exists before the old one
  goes. The old one is kept as a **deposed** object until the end. Use it for
  anything that must not go missing during a change. The new and the old
  object must be able to exist **at the same time**, so unique names have to
  vary (for example with a random suffix).
- **`replace_triggered_by`:** replace this resource whenever another one
  changes, even though no attribute of this one changed.
- **`ignore_changes`:** set the value once, then never compare it again. That
  is why the banner kept its old text.

`-parallelism=1` only makes the log easier to read. It is not needed in practice.

---

## Step 5: What `ignore_changes` is for

**Do**

    echo "edited by the ops team" > out/banner.txt
    terraform plan -var release=1.1.0

**Expect**

- A plan to **create** `local_file.banner` again. The `local` provider treats a
  changed file as a missing file, and `ignore_changes` cannot help with that.

**Why**

`ignore_changes` stops Terraform from comparing **the values you set in code**
with the values in state. It does not stop the provider from deciding the
object is gone. It is the right tool when someone or something else is
expected to change an attribute (an autoscaler changing a size, a tool adding
tags), as you saw with the Docker import in Session 4.

Restore the file with `terraform apply -var release=1.1.0 -auto-approve`.

---

## Step 6: `prevent_destroy`, and its limit

**Do**

    cp snippets/precious.tf .
    terraform apply -var release=1.1.0          # yes: 1 added
    terraform destroy -var release=1.1.0
    rm precious.tf
    terraform plan -var release=1.1.0

**Expect**

- `destroy` fails before doing anything: `Error: Instance cannot be destroyed`,
  `Resource local_file.precious has lifecycle.prevent_destroy set`.
- After deleting `precious.tf`, the plan says
  `# local_file.precious will be destroyed`,
  `(because local_file.precious is not in configuration)`.

**Why**

`prevent_destroy` makes any plan that would destroy the resource **fail**. It is
a guard rail for databases and state buckets. But it lives **in the code**:
delete the block (or the file) and the protection goes with it. It protects
against accidents, not against someone determined.

---

## End of Session 5: checkpoint

    terraform destroy          # yes: everything in state
    terraform state list       # prints nothing
    rm -rf .terraform terraform.tfstate* out

Session 6 (`../06-expressions-functions/`) starts from scratch.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `The "for_each" set includes values derived from resource attributes that cannot be determined until apply` | `for_each` keys must be known at plan time. Build them from variables or locals, not from IDs of resources yet to be created |
| `The "count" value depends on resource attributes...` | Same rule for `count` |
| `Instance cannot be destroyed` | A `prevent_destroy` guard. Remove `precious.tf` if this is the lab |
| `for_each` with a list fails | It needs a map or a **set**: wrap the list in `toset()` |
| The plan wants to replace everything after a list edit | You are using `count` on items that have identities: see Step 2 |

## Done when you can, without looking

- [ ] say when to choose `count` and when `for_each`, and why
- [ ] write the address of a `count` instance and of a `for_each` instance
- [ ] explain the index-shift problem
- [ ] say when `depends_on` is needed, and why a reference is better
- [ ] read `-/+` and `+/-` and explain what `create_before_destroy` changes
- [ ] use `ignore_changes`, `replace_triggered_by` and `prevent_destroy`, and say the limit of each

## Stretch ideas

- Add `count = var.enabled ? 1 : 0` to `app_ready` with a new `bool` variable,
  and refer to it as `local_file.app_ready[0]` in an output.
- Add a third site with `tls = true` from the command line, using `-var 'sites={...}'`.
- Change `by_index` to use `for_each = toset(var.servers)` (with `each.key` in
  the filename), add `moved` blocks from `local_file.by_index[0]` to
  `local_file.by_index["alpha"]` and so on, and see what the plan still wants to change.
