# Lab 03: what is in the state, drift, refresh-only, and state locking.
#
# Providers:
#   - random: a server name
#   - time:   a fixed timestamp (time_static) and a deliberate wait (time_sleep)
#   - local:  two files on your disk

terraform {
  required_version = ">= 1.10"

  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
    time = {
      source  = "hashicorp/time"
      version = "~> 0.12"
    }
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5"
    }
  }
}

variable "sleep" {
  description = "How long time_sleep.slow takes to create. Step 4 uses it to hold the state lock."
  type        = string
  default     = "1s"
}

resource "random_pet" "server" {
  length = 2
}

# Records the moment it was created, and never changes after that.
resource "time_static" "created" {}

resource "local_file" "inventory" {
  filename = "${path.module}/out/inventory.txt"
  content  = <<-EOT
    server:  ${random_pet.server.id}
    created: ${time_static.created.rfc3339}
  EOT
}

resource "local_file" "notes" {
  filename = "${path.module}/out/notes.txt"
  content  = "Notes for ${random_pet.server.id}\n"
}

# Does nothing except wait while it is being created.
resource "time_sleep" "slow" {
  create_duration = var.sleep
}

output "server" {
  value = random_pet.server.id
}
