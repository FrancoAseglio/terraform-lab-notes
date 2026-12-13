# A module declares the providers it needs, but does NOT configure them:
# the provider configuration comes from the root module that calls it.
terraform {
  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = ">= 4.0"
    }
  }
}
