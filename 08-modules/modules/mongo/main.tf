# MongoDB with its data on a named volume. Not published on the host:
# only containers on the same network can reach it.

resource "docker_volume" "data" {
  name = "${var.name}-data"

  dynamic "labels" {
    for_each = var.labels
    content {
      label = labels.key
      value = labels.value
    }
  }
}

resource "docker_image" "mongo" {
  name         = var.image
  keep_locally = true
}

resource "docker_container" "mongo" {
  name    = var.name
  image   = docker_image.mongo.image_id
  restart = "unless-stopped"

  networks_advanced {
    name = var.network_id
  }

  volumes {
    volume_name    = docker_volume.data.name
    container_path = "/data/db"
  }

  dynamic "labels" {
    for_each = var.labels
    content {
      label = labels.key
      value = labels.value
    }
  }
}
