# The "network" configuration: owns the shared Docker network.
# Another configuration (../web) reads its outputs from the remote state.

terraform {
  required_version = ">= 1.10"

  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 4.7"
    }
    time = {
      source  = "hashicorp/time"
      version = "~> 0.12"
    }
  }
}

provider "docker" {}

variable "sleep" {
  description = "How long time_sleep.slow takes. Step 4 uses it to hold the lock."
  type        = string
  default     = "1s"
}

resource "docker_network" "shared" {
  name = "tflab-shared-net"
}

resource "time_sleep" "slow" {
  create_duration = var.sleep
}

output "network_name" {
  value = docker_network.shared.name
}
