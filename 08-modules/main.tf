# Lab 08: the same app as Session 7, built from modules.
#
#   modules/mongo    - local module: volume + image + container
#   modules/service  - local module: one container, pulled or built (used twice)
#   cloudposse/label - a module from the public Terraform Registry, for naming

# A Registry module: source is <namespace>/<name>/<provider>, and the version is pinned.
# This one creates nothing; it only computes consistent names and labels.
module "label" {
  source  = "cloudposse/label/null"
  version = "0.25.0"

  namespace = "tflab"
  stage     = var.environment
  name      = "items"
}

locals {
  prefix = module.label.id # "tflab-dev-items"

  # Docker label keys are lowercase by convention.
  labels = { for k, v in module.label.tags : lower(k) => v }
}

resource "docker_network" "app" {
  name = "${local.prefix}-net"
}

module "mongo" {
  source = "./modules/mongo" # a local module: a path, no version

  name       = "${local.prefix}-mongo"
  network_id = docker_network.app.id
  labels     = local.labels
}

module "app" {
  source = "./modules/service"

  name          = "${local.prefix}-app"
  build_context = "${path.root}/../app"
  network_id    = docker_network.app.id
  internal_port = 3000
  external_port = var.app_port
  labels        = local.labels

  env = {
    APP_PORT_INTERNAL = "3000"
    MONGO_HOST        = module.mongo.host # one module's output is another's input
    MONGO_PORT        = tostring(module.mongo.port)
    MONGO_DB          = module.mongo.database
  }
}

module "mongo_express" {
  source = "./modules/service" # the same module, a second time

  name          = "${local.prefix}-mongo-express"
  image         = "mongo-express:1.0"
  network_id    = docker_network.app.id
  internal_port = 8081
  external_port = var.mongo_express_port
  labels        = local.labels

  env = {
    ME_CONFIG_MONGODB_SERVER     = module.mongo.host
    ME_CONFIG_MONGODB_PORT       = tostring(module.mongo.port)
    ME_CONFIG_BASICAUTH_USERNAME = "admin"
    ME_CONFIG_BASICAUTH_PASSWORD = var.mongo_express_password
  }
}
