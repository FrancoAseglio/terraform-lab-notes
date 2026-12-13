# Session 7: The Docker provider: the app, managed by Terraform

**Work from this directory:** `cd 07-docker-provider`

**Goal:** run the app from the Docker labs (Node.js + MongoDB + Mongo Express) as Terraform resources:     
a network, a volume, three images (one built from source) and three containers.     
On the way: provider configuration, a data source, a rebuild trigger, `dynamic` blocks, and what drift looks like on real infrastructure.

**Starting state:** nothing from this lab. Nothing listening on ports 3000,
8081 or 27017 (stop the Docker labs first).     
**Ending state:** everything destroyed. The `mongo:7` and `mongo-express:1.0`
images may stay in your local cache.

Read `versions.tf`, `variables.tf`, `main.tf` and `outputs.tf`.     
If you did the Docker labs, open `3-compose-lab/docker-compose.yaml` from those notes next to `main.tf` and match each Compose service to its resources.

The app's source is in `../app` (shared by every lab that needs it).

## Golden rule

Before any `apply` or `destroy`, **read the plan**, and in this session look for `must be replaced` on anything that holds data.     
A replaced container is cheap. A deleted volume is not.

## Prerequisites

    terraform version          # 1.10 or later
    docker version             # Docker must be running
    lsof -i :3000 -i :8081 -i :27017      # prints nothing

`init` downloads the `kreuzwerker/docker` provider.     
The first `apply` pulls `mongo:7` and `mongo-express:1.0` and builds the app image, so expect a minute or two.

---

## Starting checks

    docker ps -a --filter name=tflab        # nothing
    docker volume ls --filter name=tflab    # nothing

### Bootstrap (leftovers from an earlier run)

    terraform destroy -auto-approve
    docker rm -f tflab-app tflab-mongo tflab-mongo-express
    docker volume rm tflab-mongo-data
    docker network rm tflab-net
    rm -rf .terraform terraform.tfstate*

---

## Step 1: Providers and the data source

**Do**

    terraform init
    cat .terraform.lock.hcl
    terraform plan

**Expect**

- `init` installs `kreuzwerker/docker` `v4.x`. This is a **partner** provider,
  so its source is `kreuzwerker/...`, not `hashicorp/...`.
- The plan starts with `data.docker_registry_image.mongo: Reading...` and
  `Read complete ... [id=sha256:...]`, **before** any resource is planned.
- `Plan: 8 to add, 0 to change, 0 to destroy.`: 1 network, 1 volume,
  3 images, 3 containers. The data source is not counted.

**Why**

- `required_providers` says **which** provider and **which versions**
  (`~> 4.7` means 4.7 or later, below 5.0). The empty `provider "docker" {}`
  block **configures** it: here it uses your local Docker. Pointing it at
  another host would be one line (`host = "ssh://..."`), and the rest of the
  code would not change.
- A **data source** (`data "..." "..."`) only **reads**. It creates nothing and
  runs during plan, so its values can be used in the plan. Here it fetches the
  digest that `mongo:7` points to today. `pull_triggers` makes Terraform pull
  again when the tag moves to a new image.

---

## Step 2: Apply, and use the app

**Do**

    terraform apply              # yes: 8 added
    terraform output
    docker ps --filter name=tflab --format '{{.Names}}\t{{.Status}}\t{{.Ports}}'
    curl -s -X POST localhost:3000/items -H 'Content-Type: application/json' -d '{"name":"from-terraform"}'; echo
    curl -s localhost:3000/items; echo
    docker logs tflab-app

Open `terraform output -raw mongo_express_url` in a browser (user `admin`, password `change-me-local-only`) and find the item in `testdb` > `items`.

**Expect**

- Three containers `Up`. `tflab-app` publishes `3000`, `tflab-mongo-express`
  publishes `8081`, and `tflab-mongo` shows `27017/tcp` with **no** host port.
- The `POST` returns the new item with an `_id`, and `GET /items` lists it.
- `docker logs` shows `Connected to MongoDB at mongodb://tflab-mongo:27017/testdb`.
- Mongo Express can take a few seconds before it answers.

**Why**

The order was never written down.     
Terraform worked it out from **references**: containers use `docker_network.app.id` and image IDs, so those came first.    
`depends_on` adds the one ordering it cannot see: start Mongo before the apps that connect to it.

The containers find each other **by name** (`tflab-mongo`) on the shared network, the same as with Compose.

**Try**

    terraform plan               # No changes
    terraform state show docker_container.app | head -30

---

## Step 3: Change the code, rebuild the image

**Do**

Add a comment line to the end of `../app/server.js` (for example
`// rebuilt by terraform`). Then:

    terraform plan
    terraform apply              # yes
    curl -s localhost:3000/items; echo

**Expect**

- `# docker_image.app must be replaced`, because
  `~ "source_hash" = "..." -> "..."` and `# forces replacement`.
- `# docker_container.app must be replaced`: its `image` becomes `(known after apply)`.
- `Plan: 2 to add, 0 to change, 2 to destroy.`
- The item is still there: Mongo was not touched.

**Why**

Terraform has no idea that an image's source changed. It sees only the attributes in code.      
`local.app_hash` (a hash of every file in `../app`) puts the source **into** an attribute (`triggers`),     
so a change in the source becomes a change Terraform can see.      
Replacing the image then replaces the container that uses it.

Undo the edit afterwards (`git checkout -- ../app/server.js`, or delete the line). The next plan will rebuild once more.

---

## Step 4: `dynamic` blocks, and what survives a replacement

**Do**

    terraform plan -var expose_mongo=true
    terraform apply -var expose_mongo=true      # yes
    docker ps --filter name=tflab-mongo --format '{{.Names}} {{.Ports}}'
    curl -s localhost:3000/items; echo

**Expect**

- `# docker_container.mongo must be replaced`: a new `ports` block with
  `external = 27017`, every line marked `# forces replacement`.
- After apply, `tflab-mongo` publishes `0.0.0.0:27017->27017/tcp`.
- **The item is still there**, even though the Mongo container was destroyed
  and created again.

**Why**

`dynamic "ports"` writes **one nested block per element** of `for_each`:
`[27017]` gives one block, and `[]` gives none. It is how you make nested blocks
optional or repeat them from a variable.

The data survived because it lives in `docker_volume.mongo_data`, a **separate resource** that the plan did not touch.      
Keep data and the things that use it apart, so replacing the consumer is safe.

---

## Step 5: Drift on real infrastructure

**Do**

    docker stop tflab-app
    terraform plan -var expose_mongo=true
    docker rm -f tflab-app
    terraform plan -var expose_mongo=true
    terraform apply -var expose_mongo=true      # yes

**Expect**

- Stopped: `# docker_container.app must be replaced`, with
  `~ must_run = false -> true`. The provider reads a stopped container back
  without its port mapping, so the ports show as `# forces replacement` too.
- Deleted: `# docker_container.app will be created`, `1 to add`.
- After apply, the app is back and still finds its data.

**Why**

Someone stopping or deleting a container by hand is the everyday version of drift.    
The next `plan` reports it and the next `apply` puts things back.     
That is the value of declaring the end result, not the steps.     
How the provider reads an object back decides what the plan looks like:     
a stopped container appears as "must be replaced", not as "needs a start".

---

## End of Session 7: checkpoint

    terraform destroy -var expose_mongo=true     # yes: 8 destroyed
    docker ps -a --filter name=tflab             # nothing
    docker volume ls --filter name=tflab         # nothing: the data is gone
    rm -rf .terraform terraform.tfstate*

`destroy` deleted the **volume**, and the item with it.     
To protect it, you could add `lifecycle { prevent_destroy = true }` to the volume (Session 5), or keep data in a separate configuration (Session 10).

Session 8 (`../08-modules/`) builds on this code.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Cannot connect to the Docker daemon` / `Error pinging Docker server` | Start Docker Desktop. With another runtime (Colima, OrbStack, Podman), set `DOCKER_HOST` to its socket |
| `port is already allocated` | The Docker labs or another process is using it: `lsof -i :3000`. Stop it, or use `-var app_port=3001` |
| `container name ... is already in use` | Leftovers from an earlier run: see Bootstrap |
| App exits with `MongoDB connection error` | Mongo was not ready yet. `terraform apply` again: `restart = "unless-stopped"` also retries |
| Mongo Express shows nothing on `:8081` | It starts after Mongo. Wait a few seconds, check `docker logs tflab-mongo-express` |
| Image build fails | Run `docker build ../app` by hand to see the full error |
| `toomanyrequests` from Docker Hub | Anonymous pull limit. `docker login`, or wait |

## Done when you can, without looking

- [ ] tell `required_providers` apart from the `provider` block
- [ ] explain what a data source does and when it runs
- [ ] build an image from source and rebuild it when the source changes
- [ ] use a `dynamic` block to make a nested block optional
- [ ] explain why the data survived the Mongo replacement, and why `destroy` lost it
- [ ] predict what a plan shows when a container is stopped or deleted by hand

## Stretch ideas

- Add a `healthcheck` block to the Mongo container
  (`test = ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]`).
- Make the app's `ports` dynamic too, from a `map(number)` variable.
- Add `prevent_destroy` to the volume and try `terraform destroy`. Then
  remove it the safe way: change the code first, then destroy.
