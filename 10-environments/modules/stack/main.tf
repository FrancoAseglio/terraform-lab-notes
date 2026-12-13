# The whole app for ONE environment: network, MongoDB with its volume, the app,
# and optionally Mongo Express. Called once per environment.

terraform {
  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = ">= 4.0"
    }
  }
}

variable "name_prefix" {
  description = "Prefix for every Docker object, e.g. tflab-dev."
  type        = string
}

variable "app_port" {
  type = number
}

variable "mongo_express_port" {
  description = "Host port for Mongo Express; null = do not run it."
  type        = number
  default     = null
}

variable "mongo_express_password" {
  description = "Local demo password for Mongo Express (user admin). Do not reuse it anywhere real."
  type        = string
  sensitive   = true
  default     = "change-me-local-only"
}

variable "mongo_image" {
  type    = string
  default = "mongo:7"
}

locals {
  app_dir  = "${path.module}/../../../app"
  app_hash = sha1(join("", [for f in fileset(local.app_dir, "**") : filesha1("${local.app_dir}/${f}")]))
}

resource "docker_network" "this" {
  name = "${var.name_prefix}-net"
}

resource "docker_volume" "mongo" {
  name = "${var.name_prefix}-mongo-data"
}

resource "docker_image" "mongo" {
  name         = var.mongo_image
  keep_locally = true
}

resource "docker_container" "mongo" {
  name    = "${var.name_prefix}-mongo"
  image   = docker_image.mongo.image_id
  restart = "unless-stopped"

  networks_advanced {
    name = docker_network.this.id
  }

  volumes {
    volume_name    = docker_volume.mongo.name
    container_path = "/data/db"
  }
}

resource "docker_image" "app" {
  name = "${var.name_prefix}-app:local"

  build {
    context = local.app_dir
  }

  triggers = {
    source_hash = local.app_hash
  }
}

resource "docker_container" "app" {
  name    = "${var.name_prefix}-app"
  image   = docker_image.app.image_id
  restart = "unless-stopped"

  env = [
    "APP_PORT_INTERNAL=3000",
    "MONGO_HOST=${docker_container.mongo.name}",
    "MONGO_PORT=27017",
    "MONGO_DB=testdb",
  ]

  networks_advanced {
    name = docker_network.this.id
  }

  ports {
    internal = 3000
    external = var.app_port
  }
}

resource "docker_image" "mongo_express" {
  count        = var.mongo_express_port == null ? 0 : 1
  name         = "mongo-express:1.0"
  keep_locally = true
}

resource "docker_container" "mongo_express" {
  count   = var.mongo_express_port == null ? 0 : 1
  name    = "${var.name_prefix}-mongo-express"
  image   = docker_image.mongo_express[0].image_id
  restart = "unless-stopped"

  env = [
    "ME_CONFIG_MONGODB_SERVER=${docker_container.mongo.name}",
    "ME_CONFIG_MONGODB_PORT=27017",
    "ME_CONFIG_BASICAUTH_USERNAME=admin",
    "ME_CONFIG_BASICAUTH_PASSWORD=${var.mongo_express_password}",
  ]

  networks_advanced {
    name = docker_network.this.id
  }

  ports {
    internal = 8081
    external = var.mongo_express_port
  }
}

output "app_url" {
  value = "http://localhost:${var.app_port}"
}

output "mongo_express_url" {
  value = var.mongo_express_port == null ? null : "http://localhost:${var.mongo_express_port}"
}
