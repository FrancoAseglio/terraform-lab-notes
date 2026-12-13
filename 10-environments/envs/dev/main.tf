# Approach 2: one DIRECTORY per environment, each with its own state.
# This file is the whole difference between dev and the other environment.

terraform {
  required_version = ">= 1.10"

  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 4.7"
    }
  }

  # In a real setup each environment has its own backend key (Session 9), e.g.:
  # backend "s3" { key = "envs/dev/terraform.tfstate" }
}

provider "docker" {}

module "stack" {
  source = "../../modules/stack"

  name_prefix        = "tflab-dev"
  app_port           = 3300
  mongo_express_port = 8381
}

output "app_url" {
  value = module.stack.app_url
}

output "mongo_express_url" {
  value = module.stack.mongo_express_url
}
