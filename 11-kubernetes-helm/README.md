# Session 11: Kubernetes and Helm providers on kind

**Work from this directory:** `cd 11-kubernetes-helm`

**Goal:** deploy the app to a local Kubernetes cluster with Terraform:     
an ingress controller from a **Helm chart**, plus MongoDB, the app and an Ingress as **Kubernetes resources**.     
On the way: why the cluster itself is created separately, a `local-exec` provisioner     
(and why it is a last resort), and what happens when someone uses `kubectl` on something Terraform manages.

**Starting state:** no kind cluster named `tflab`. Port 8088 free.     
**Ending state:** everything destroyed, cluster deleted, your previous kubectl context selected again.

Read `cluster.yml`, `versions.tf`, `variables.tf`, `main.tf` and `traefik-values.yml`.     
If you did the Kubernetes labs, compare `main.tf` with the YAML manifests there: same objects, different language.

## Golden rule

Before any `apply` or `destroy`, know **which cluster** Terraform will talk to.     
Here that is fixed by `config_context = var.kube_context` in `versions.tf`, never by "whatever kubectl's current context happens to be".

    kubectl config current-context

## Prerequisites

    terraform version          # 1.10 or later
    docker version             # Docker must be running
    kind version
    kubectl version --client
    lsof -i :8088              # prints nothing

Helm the CLI is **not** required: the Helm provider has its own.     
It is handy for looking around (`helm list`), though.

---

## Starting checks

    kind get clusters                       # no tflab
    kubectl config current-context          # note it down: you will switch back at the end

### Bootstrap (leftovers from an earlier run)

    kind delete cluster --name tflab
    rm -rf .terraform terraform.tfstate*

---

## Step 1: The cluster, outside Terraform

**Do**

    kind create cluster --name tflab --config cluster.yml
    kubectl config current-context
    kubectl get nodes
    terraform init

**Expect**

- `kind-tflab` becomes the current context. Two nodes,
  `tflab-control-plane` and `tflab-worker`, become `Ready` within a minute.
- `init` installs three providers: `hashicorp/kubernetes`, `hashicorp/helm`
  and `kreuzwerker/docker`.

**Why**

The `kubernetes` and `helm` providers need a cluster to **connect to** when they are configured.      
If the same configuration also **created** the cluster, the provider configuration would depend on a resource that does not exist yet at plan time.      
That works badly: plans fail on the first run, and destroying gets messy. The established practice is two layers:

1. **Cluster** configuration: creates the cluster (EKS, AKS, GKE... or here, kind).
2. **Workloads** configuration: configures providers from layer 1's outputs, and deploys.

Here layer 1 is a `kind` command. In the cloud it would be its own Terraform configuration, connected through remote state (Session 9).

---

## Step 2: Plan and apply

**Do**

    terraform plan
    terraform apply              # yes: 10 added (about a minute)
    kubectl -n tflab get deploy,pods,svc,ingress,pvc
    helm list -A
    curl -s -X POST localhost:8088/items -H 'Content-Type: application/json' -d '{"name":"from-kubernetes"}'; echo
    curl -s localhost:8088/items; echo

**Expect**

- `Plan: 10 to add`: the image, `kind_load`, the Helm release, and seven
  Kubernetes objects.
- During apply, `terraform_data.kind_load (local-exec): Executing: ... kind load docker-image tflab-app:<hash> ...`
  and `not yet present on node ..., loading...`.
- Deployments `items` 2/2 and `mongo` 1/1. Services `items` (80) and `mongo`
  (27017). Ingress `items` with class `traefik`. PVC `mongo-data` `Bound`.
- `helm list` shows `traefik` in namespace `traefik`, chart `traefik-42.4.3`, `deployed`.
- The `POST` and `GET` work through `localhost:8088` → Traefik → Service → Pods.

**Why**

- `helm_release` installs a chart like `helm upgrade --install` would, but the
  release is now in Terraform's state and plan. The chart version is pinned
  like a module version.
- `kubernetes_*_v1` resources are the Kubernetes objects you know, written in
  HCL. The `_v1` suffix matches the Kubernetes API version.
- **`local-exec`** runs a command on your machine. There is no resource for "load
  an image into kind", so this is the exception that needs one. Provisioners are
  a **last resort**: Terraform cannot see or plan what the command does, and
  cannot undo it. `triggers_replace` runs it again only when the image changes.
- The image tag is a hash of the source (`tflab-app:<hash>`), so every change
  is a new tag, and a new tag is a visible change in the Deployment.

---

## Step 3: Someone uses `kubectl`

**Do**

    kubectl -n tflab scale deploy items --replicas=4
    kubectl -n tflab label deploy items owner=ops
    terraform plan

**Expect**

- `# kubernetes_deployment_v1.app will be updated in-place`, with
  `~ replicas = "4" -> "2"` and `- "owner" = "ops" -> null`.
- `Plan: 0 to add, 1 to change, 0 to destroy.`

**Why**

Terraform does not know about kubectl. It sees drift and plans to put things back.     
If two tools manage the same field, they keep overwriting each other.     
Decide who owns what. A typical example: a HorizontalPodAutoscaler owns `replicas`, so the Deployment gets `lifecycle { ignore_changes = [spec[0].replicas] }`.

Do not apply yet. Step 4's apply fixes this drift along the way.

---

## Step 4: A new version of the app, as a rolling update

**Do**

Add a comment line to the end of `../app/server.js` (for example `// v2`). Then:

    terraform plan
    terraform apply              # yes
    kubectl -n tflab rollout history deploy items
    kubectl -n tflab get deploy items -o jsonpath='{.spec.replicas} {.spec.template.spec.containers[0].image}{"\n"}'
    curl -s localhost:8088/items; echo

**Expect**

- `docker_image.app` and `terraform_data.kind_load` **must be replaced**,
  but the Deployment is **updated in-place**:
  `~ image = "tflab-app:<old>" -> "tflab-app:<new>"`.
- `Plan: 2 to add, 1 to change, 2 to destroy.`
- `rollout history` shows two revisions. The Deployment has `2` replicas
  (the Step 3 drift was fixed too) and the new image.
- The item from Step 2 is still there: Mongo and its volume were not touched.

**Why**

"Updated in-place" for a Deployment means Kubernetes does a **rolling update**: new Pods start, old ones stop, and the app stays up.      
Terraform changes the desired state, and Kubernetes' own controllers do the rollout.

Undo the edit afterwards (`git checkout -- ../app/server.js`).

---

## Step 5: Upgrade the Helm release

**Do**

    terraform plan -var traefik_replicas=2
    terraform apply -var traefik_replicas=2      # yes
    helm history traefik -n traefik
    kubectl -n traefik get deploy traefik

**Expect**

- `# helm_release.traefik will be updated in-place`, showing a diff of the
  values: `"replicas": 2`.
- `helm history` shows revision `1` `superseded` (Install complete) and
  revision `2` `deployed` (Upgrade complete).
- Traefik runs `2/2`.

**Why**

A `helm_release` change is a `helm upgrade`, and Helm keeps its own history too.      
Values can come from files **and** from Terraform expressions (`yamlencode(...)`),      
which is how you pass things like a database host from other resources into a chart.

---

## End of Session 11: checkpoint

    terraform destroy -var traefik_replicas=2    # yes: 10 destroyed
    kubectl get ns
    kind delete cluster --name tflab
    kubectl config use-context <the context you noted at the start>
    rm -rf .terraform terraform.tfstate*

After `destroy`, the `tflab` namespace is gone, but the **`traefik` namespace is still there**.      
Helm's `create_namespace` creates it but never deletes it.      
If you need a clean teardown, manage the namespace as a `kubernetes_namespace_v1` resource yourself.

`kind create` switched kubectl to `kind-tflab`, and `kind delete` leaves no current context. That is why you switch back by hand.

Session 12 (`../12-testing-validation/`) needs no cluster and no Docker.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `context "kind-tflab" does not exist` | The cluster is not created, or has another name: `kind get clusters` |
| `kind create` fails on port 8088 | `lsof -i :8088`. Change `hostPort` in `cluster.yml` and `local.host_port` in `main.tf` |
| Pods `ErrImageNeverPull` | The image is not on the node. `terraform apply -replace=terraform_data.kind_load` |
| `local-exec` fails: `kind: command not found` | `kind` must be on the PATH of the shell running Terraform |
| `curl localhost:8088` gives `404 page not found` | Traefik is up but the Ingress or Service is not ready: `kubectl -n tflab describe ingress items` |
| Helm: `could not download chart` | No internet, or the chart version does not exist: check `https://traefik.github.io/charts` |
| `items` Pods not Ready | Mongo is still starting. `kubectl -n tflab logs deploy/items` |

## Done when you can, without looking

- [ ] explain why the cluster and its workloads belong in separate configurations
- [ ] pin a provider to a kubeconfig context
- [ ] install and upgrade a chart with `helm_release`, and pass values from Terraform
- [ ] say when a provisioner is acceptable, and what Terraform cannot do with one
- [ ] read a Deployment update in a plan and say what Kubernetes will do
- [ ] decide who owns a field when kubectl, an autoscaler and Terraform all touch it

## Stretch ideas

- Add `lifecycle { ignore_changes = [spec[0].replicas] }` to the app Deployment,
  scale it with kubectl, and confirm the plan stays clean.
- Add a `kubernetes_config_map_v1` with app settings and use it through `env_from`.
- Install Mongo Express with a second `helm_release`, or as a Deployment, and
  route `/admin` to it with a second Ingress path.
