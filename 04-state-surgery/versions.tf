terraform {
  required_version = ">= 1.10"

  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 4.7"
    }
  }
}

# No settings: the provider talks to the local Docker daemon
# (DOCKER_HOST if set, otherwise unix:///var/run/docker.sock).
provider "docker" {}
