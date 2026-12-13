# One container, from a pulled or a built image.
#
# Inside a module, resource names describe the role, not the instance:
# "this" is a common name when a module has one main resource.

locals {
  build      = var.build_context != null
  image_name = local.build ? "${var.name}:local" : var.image
  source_hash = local.build ? sha1(join("", [
    for f in fileset(var.build_context, "**") : filesha1("${var.build_context}/${f}")
  ])) : null
}

resource "docker_image" "this" {
  name         = local.image_name
  keep_locally = !local.build # keep pulled images in the cache, remove built ones

  dynamic "build" {
    for_each = local.build ? [1] : []
    content {
      context = var.build_context
    }
  }

  triggers = local.build ? { source_hash = local.source_hash } : {}
}

resource "docker_container" "this" {
  name    = var.name
  image   = docker_image.this.image_id
  restart = "unless-stopped"
  env     = [for k, v in var.env : "${k}=${v}"]

  networks_advanced {
    name = var.network_id
  }

  dynamic "ports" {
    for_each = var.external_port == null ? [] : [var.external_port]
    content {
      internal = var.internal_port
      external = ports.value
    }
  }

  dynamic "labels" {
    for_each = var.labels
    content {
      label = labels.key
      value = labels.value
    }
  }
}
