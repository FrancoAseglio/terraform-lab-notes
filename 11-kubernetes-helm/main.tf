# Lab 11: the app on Kubernetes (kind), with Traefik installed by Helm.
#
#   docker_image.app            build the app image on your machine
#   terraform_data.kind_load    copy it into the kind nodes (local-exec)
#   helm_release.traefik        the ingress controller, from a Helm chart
#   kubernetes_*                namespace, MongoDB, the app, an Ingress

locals {
  host_port = 8088 # must match hostPort in cluster.yml

  app_dir   = "${path.module}/../app"
  app_hash  = sha1(join("", [for f in fileset(local.app_dir, "**") : filesha1("${local.app_dir}/${f}")]))
  app_image = "tflab-app:${substr(local.app_hash, 0, 12)}" # a new tag for every source change

  app_labels   = { app = "items" }
  mongo_labels = { app = "mongo" }
}

# --- the app image ------------------------------------------------------------

resource "docker_image" "app" {
  name = local.app_image

  build {
    context = local.app_dir
  }
}

# kind nodes cannot see images on your machine. `kind load` copies one in.
# There is no provider resource for that, so a provisioner runs the command.
resource "terraform_data" "kind_load" {
  triggers_replace = docker_image.app.image_id

  provisioner "local-exec" {
    command = "kind load docker-image ${local.app_image} --name ${var.kind_cluster}"
  }
}

# --- ingress controller, from a Helm chart ---------------------------------

resource "helm_release" "traefik" {
  name             = "traefik"
  repository       = "https://traefik.github.io/charts"
  chart            = "traefik"
  version          = var.traefik_chart_version
  namespace        = "traefik"
  create_namespace = true

  # Values from a file, plus values computed in Terraform. Later entries win.
  values = [
    file("${path.module}/traefik-values.yml"),
    yamlencode({ deployment = { replicas = var.traefik_replicas } }),
  ]
}

# --- namespace ----------------------------------------------------------------

resource "kubernetes_namespace_v1" "app" {
  metadata {
    name = var.namespace
  }
}

# --- MongoDB --------------------------------------------------------------------

resource "kubernetes_persistent_volume_claim_v1" "mongo" {
  metadata {
    name      = "mongo-data"
    namespace = kubernetes_namespace_v1.app.metadata[0].name
  }

  spec {
    access_modes = ["ReadWriteOnce"]
    resources {
      requests = { storage = "1Gi" }
    }
  }

  # kind's default StorageClass binds only when a Pod uses the claim.
  wait_until_bound = false
}

resource "kubernetes_deployment_v1" "mongo" {
  metadata {
    name      = "mongo"
    namespace = kubernetes_namespace_v1.app.metadata[0].name
    labels    = local.mongo_labels
  }

  spec {
    replicas = 1
    selector {
      match_labels = local.mongo_labels
    }

    template {
      metadata {
        labels = local.mongo_labels
      }

      spec {
        container {
          name  = "mongo"
          image = "mongo:7"
          port {
            container_port = 27017
          }
          volume_mount {
            name       = "data"
            mount_path = "/data/db"
          }
        }

        volume {
          name = "data"
          persistent_volume_claim {
            claim_name = kubernetes_persistent_volume_claim_v1.mongo.metadata[0].name
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "mongo" {
  metadata {
    name      = "mongo" # the app connects to "mongo" by DNS
    namespace = kubernetes_namespace_v1.app.metadata[0].name
  }

  spec {
    selector = local.mongo_labels
    port {
      port = 27017
    }
  }
}

# --- the app --------------------------------------------------------------------

resource "kubernetes_deployment_v1" "app" {
  metadata {
    name      = "items"
    namespace = kubernetes_namespace_v1.app.metadata[0].name
    labels    = local.app_labels
  }

  spec {
    replicas = var.app_replicas
    selector {
      match_labels = local.app_labels
    }

    template {
      metadata {
        labels = local.app_labels
      }

      spec {
        container {
          name              = "app"
          image             = local.app_image
          image_pull_policy = "Never" # use the image loaded by kind_load, never pull

          env {
            name  = "MONGO_HOST"
            value = kubernetes_service_v1.mongo.metadata[0].name
          }
          env {
            name  = "MONGO_PORT"
            value = "27017"
          }
          env {
            name  = "MONGO_DB"
            value = "testdb"
          }

          port {
            container_port = 3000
          }

          readiness_probe {
            http_get {
              path = "/items"
              port = 3000
            }
            period_seconds = 3
          }
        }
      }
    }
  }

  depends_on = [terraform_data.kind_load, kubernetes_deployment_v1.mongo]
}

resource "kubernetes_service_v1" "app" {
  metadata {
    name      = "items"
    namespace = kubernetes_namespace_v1.app.metadata[0].name
  }

  spec {
    selector = local.app_labels
    port {
      port        = 80
      target_port = 3000
    }
  }
}

resource "kubernetes_ingress_v1" "app" {
  metadata {
    name      = "items"
    namespace = kubernetes_namespace_v1.app.metadata[0].name
  }

  spec {
    ingress_class_name = "traefik"

    rule {
      http {
        path {
          path      = "/"
          path_type = "Prefix"
          backend {
            service {
              name = kubernetes_service_v1.app.metadata[0].name
              port {
                number = 80
              }
            }
          }
        }
      }
    }
  }

  # The IngressClass "traefik" is created by the chart.
  depends_on = [helm_release.traefik]
}
