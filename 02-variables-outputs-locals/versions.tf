# Terraform reads EVERY .tf file in the directory and merges them.
# Splitting into versions.tf / variables.tf / main.tf / outputs.tf is only a
# convention, so people know where to look.
terraform {
  required_version = ">= 1.10"

  required_providers {
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5"
    }
  }
}
