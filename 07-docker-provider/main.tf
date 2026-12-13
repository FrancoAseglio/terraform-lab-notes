# Lab 07: the Docker lab app (Node.js + MongoDB + Mongo Express), managed by Terraform.
# Compare with 3-compose-lab/docker-compose.yaml in the Docker lab notes.

locals {
  mongo_host = "${var.project}-mongo" # the container name is its DNS name on the network
  mongo_db   = "testdb"

  # Every file in ../app, so a change to any of them triggers a rebuild.
  app_dir   = "${path.module}/../app"
  app_files = fileset(local.app_dir, "**")
  app_hash  = sha1(join("", [for f in local.app_files : filesha1("${local.app_dir}/${f}")]))
}

# --- network and volume -------------------------------------------------------

resource "docker_network" "app" {
  name = "${var.project}-net"
}

resource "docker_volume" "mongo_data" {
  name = "${var.project}-mongo-data"
}

# --- images -------------------------------------------------------------------

# A data source READS something that already exists; it creates nothing.
# This one asks Docker Hub for the current digest of the mongo:7 tag.
data "docker_registry_image" "mongo" {
  name = "mongo:7"
}

resource "docker_image" "mongo" {
  name          = data.docker_registry_image.mongo.name
  pull_triggers = [data.docker_registry_image.mongo.sha256_digest] # re-pull when the tag moves
  keep_locally  = true
}

resource "docker_image" "mongo_express" {
  name         = "mongo-express:1.0"
  keep_locally = true
}

# Built from the Dockerfile in ../app, like `docker build`.
resource "docker_image" "app" {
  name = "${var.project}-app:local"

  build {
    context = local.app_dir
  }

  triggers = {
    source_hash = local.app_hash
  }
}

# --- containers ---------------------------------------------------------------

resource "docker_container" "mongo" {
  name    = local.mongo_host
  image   = docker_image.mongo.image_id
  restart = "unless-stopped"

  networks_advanced {
    name = docker_network.app.id
  }

  volumes {
    volume_name    = docker_volume.mongo_data.name
    container_path = "/data/db"
  }

  # A dynamic block writes 0..n nested blocks from a collection.
  # Here: one `ports` block when expose_mongo is true, none when false.
  dynamic "ports" {
    for_each = var.expose_mongo ? [27017] : []
    content {
      internal = ports.value
      external = ports.value
    }
  }
}

resource "docker_container" "mongo_express" {
  name    = "${var.project}-mongo-express"
  image   = docker_image.mongo_express.image_id
  restart = "unless-stopped"

  env = [
    "ME_CONFIG_MONGODB_SERVER=${local.mongo_host}",
    "ME_CONFIG_MONGODB_PORT=27017",
    "ME_CONFIG_BASICAUTH_USERNAME=${var.mongo_express_user}",
    "ME_CONFIG_BASICAUTH_PASSWORD=${var.mongo_express_password}",
  ]

  networks_advanced {
    name = docker_network.app.id
  }

  ports {
    internal = 8081
    external = var.mongo_express_port
  }

  depends_on = [docker_container.mongo]
}

resource "docker_container" "app" {
  name    = "${var.project}-app"
  image   = docker_image.app.image_id
  restart = "unless-stopped"

  env = [
    "APP_PORT_INTERNAL=3000",
    "MONGO_HOST=${local.mongo_host}",
    "MONGO_PORT=27017",
    "MONGO_DB=${local.mongo_db}",
  ]

  networks_advanced {
    name = docker_network.app.id
  }

  ports {
    internal = 3000
    external = var.app_port
  }

  depends_on = [docker_container.mongo]
}
