# Approach 1: ONE configuration, one state per WORKSPACE.
# The values for each environment are looked up from terraform.workspace.

terraform {
  required_version = ">= 1.10"

  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 4.7"
    }
  }
}

provider "docker" {}

locals {
  settings = {
    dev = {
      app_port           = 3100
      mongo_express_port = 8181
    }
    prod = {
      app_port           = 3200
      mongo_express_port = null # no admin UI in prod
    }
  }

  env = terraform.workspace
}

# Refuse to run in a workspace that has no settings (including "default").
resource "terraform_data" "workspace_guard" {
  lifecycle {
    precondition {
      condition     = contains(keys(local.settings), local.env)
      error_message = "Workspace \"${local.env}\" has no settings. Use: terraform workspace select dev (or prod)."
    }
  }
}

module "stack" {
  source = "../modules/stack"

  name_prefix        = "tflab-ws-${local.env}"
  app_port           = try(local.settings[local.env].app_port, 0)
  mongo_express_port = try(local.settings[local.env].mongo_express_port, null)
}

output "workspace" {
  value = local.env
}

output "app_url" {
  value = module.stack.app_url
}
