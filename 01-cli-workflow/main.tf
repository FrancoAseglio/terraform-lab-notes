# Lab 01: the core workflow (init, plan, apply, destroy)
#
# Two providers that need no cloud and no Docker:
#   - random: generates values (here, a random "pet" name like "brave-otter")
#   - local:  manages files on your own disk
#
# Read this file top to bottom before running `terraform init`.

# The terraform block: which Terraform version and which providers
# this configuration needs. `init` reads it to download the plugins.
terraform {
  required_version = ">= 1.10"

  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6" # any 3.x from 3.6 up, never 4.0
    }
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5"
    }
  }
}

# A resource block: <type> <local name>.
# Its address is random_pet.name. Terraform uses that address in plans and state.
resource "random_pet" "name" {
  length = 3 # Step 4 changes this to 3
}

# This resource *references* the one above, so Terraform knows to
# create the pet first. You never write the order yourself.
resource "local_file" "hello" {
  filename = "${path.module}/hello.txt"
  content  = "Hello from ${random_pet.name.id}!\n"
}

# Outputs: values printed after apply and readable with `terraform output`.
output "pet_name" {
  value = random_pet.name.id
}

output "file_path" {
  value = local_file.hello.filename
}
