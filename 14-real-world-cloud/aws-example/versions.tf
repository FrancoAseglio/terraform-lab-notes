# =============================================================================
# aws-example/  -  real AWS code to READ, format, validate, test and scan.
# =============================================================================
# Nothing here is ever applied. `terraform init`, `validate` and `test` (with
# a mock provider) work without an AWS account or credentials.
# =============================================================================

terraform {
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # In a real project: remote state in S3 with native locking (Session 9).
  # backend "s3" {
  #   bucket       = "acme-terraform-state"
  #   key          = "network/prod/terraform.tfstate"
  #   region       = "eu-south-1"
  #   use_lockfile = true
  #   encrypt      = true
  # }
}

provider "aws" {
  region = var.region

  # Tags added to every resource this provider creates.
  default_tags {
    tags = {
      project     = var.project
      environment = var.environment
      managed_by  = "terraform"
    }
  }
}
